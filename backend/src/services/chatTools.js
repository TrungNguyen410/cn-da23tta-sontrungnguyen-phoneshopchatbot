const accessoryRepository = require('../repositories/accessoryRepository');
const brandRepository = require('../repositories/brandRepository');
const categoryRepository = require('../repositories/categoryRepository');
const knowledgeArticleRepository = require('../repositories/knowledgeArticleRepository');
const productRepository = require('../repositories/productRepository');
const reviewRepository = require('../repositories/reviewRepository');
const settingRepository = require('../repositories/settingRepository');
const voucherRepository = require('../repositories/voucherRepository');
const { DAY_MS, vietnamDayStart } = require('../utils/vietnamTime');
const { consumeRateLimit } = require('../repositories/rateLimitRepository');
const orderService = require('./orderService');
const shippingService = require('./shippingService');
const userRepository = require('../repositories/userRepository');
const { savedAddressesOf } = require('../utils/shippingAddress');
const voucherService = require('./voucherService');
const { normalizePriceArgs } = require('../utils/budget');
const { NEEDS, NEED_LABELS, cheapestForNeed, mahIn, rankByNeed } = require('../utils/needs');
const { buildRegex } = require('../utils/query');
const { normalizeVi } = require('../utils/vietnamese');
const { depositPercentFrom } = require('../utils/specialOrder');
const { variantLabel } = require('../utils/productVariants');
const { withoutModel, modelIn, versionOf, storageOf, joinUnits, ramGb, fitsVersion } = require('./chatPhone');
const { makerOfModel, nameWithVersion, otherModel, pickPhone, sameModel, versionToAdd } = require('./chatModels');
const { RETURN_STATUS_LABELS, returnDeadlines } = require('../utils/returnPolicy');
const returnRequestRepository = require('../repositories/returnRequestRepository');

const MAX_RESULTS = 5;
// All six foldables on sale fit in one answer (the chat shows at most six cards).
const MAX_TRAIT_RESULTS = 6;
// Same budget as GET /api/orders/lookup so the chatbot cannot be used to guess orders faster.
const ORDER_LOOKUP_WINDOW_MS = 15 * 60 * 1000;
const ORDER_LOOKUP_MAX = 10;
const ORDER_STATUS_LABELS = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  shipping: 'Đang giao hàng',
  delivered: 'Đã giao hàng',
  completed: 'Hoàn tất',
  cancelled: 'Đã hủy',
};
const PAYMENT_STATUS_LABELS = {
  pending: 'Chưa thanh toán',
  paid: 'Đã thanh toán',
  failed: 'Thanh toán thất bại',
  refund_required: 'Chờ hoàn tiền',
  refunded: 'Đã hoàn tiền',
};
const MY_ORDERS_LIMIT = 5;

// Gemini function declarations (OpenAPI schema subset).
const declarations = [
  {
    name: 'search_products',
    description: 'Tìm điện thoại đang bán tại cửa hàng theo từ khóa, hãng, khoảng giá. Dùng khi khách hỏi tư vấn chọn máy.',
    parameters: {
      type: 'object',
      properties: {
        keyword: { type: 'string', description: 'Từ khóa: tên máy, chip, nhu cầu như "chơi game", "camera", "pin trâu"' },
        brand: { type: 'string', description: 'Tên hãng, ví dụ Apple, Samsung, Xiaomi' },
        excludedBrands: { type: 'array', items: { type: 'string' }, description: 'Các hãng khách không muốn mua' },
        minPrice: { type: 'number', description: 'Giá thấp nhất, số tiền đầy đủ bằng đồng, ví dụ 20000000 cho 20 triệu' },
        maxPrice: { type: 'number', description: 'Giá cao nhất, số tiền đầy đủ bằng đồng, ví dụ 25000000 cho 25 triệu' },
        minRam: { type: 'number', description: 'RAM tối thiểu tính bằng GB khi khách nêu RAM, ví dụ 16 cho "RAM 16GB"' },
        storage: { type: 'string', description: 'Dung lượng khách hỏi, ví dụ "512GB", "1TB": giá, ngân sách và tồn kho tính theo phiên bản này' },
        color: { type: 'string', description: 'Màu khách hỏi, ví dụ "đen", "titan sa mạc"' },
        need: {
          type: 'string',
          enum: NEEDS,
          description: 'Nhu cầu chính: battery (pin trâu), camera (chụp ảnh), gaming (chơi game), big_screen (màn hình lớn), compact (nhỏ gọn)',
        },
        sortBy: { type: 'string', enum: ['price_asc', 'price_desc', 'best_selling', 'rating'] },
      },
    },
  },
  {
    name: 'get_product_details',
    description: 'Lấy toàn bộ thông tin trên trang của một điện thoại: thông số (chip, màn hình, camera trước/sau, SIM/eSIM, NFC, mạng, hệ điều hành...), tình trạng máy, bảo hành, giá, tồn kho, đánh giá của khách.',
    parameters: {
      type: 'object',
      properties: {
        productId: { type: 'string' },
        name: { type: 'string', description: 'Tên máy, giữ phiên bản và chữ 5G khách nêu: "iPhone 16 Pro Max 512GB", "realme GT 7 Pro 12GB/256GB"' },
      },
    },
  },
  {
    name: 'compare_products',
    description: 'So sánh thông số 2-3 điện thoại theo tên. Dùng khi khách muốn so sánh máy.',
    parameters: {
      type: 'object',
      properties: {
        names: { type: 'array', items: { type: 'string' }, description: 'Tên các máy cần so sánh, giữ RAM, dung lượng, màu khách nêu ("realme GT 7 Pro 12GB/256GB")' },
      },
      required: ['names'],
    },
  },
  {
    name: 'search_accessories',
    description: 'Tìm phụ kiện (ốp lưng, sạc, tai nghe, cáp, sạc dự phòng, đồng hồ thông minh như Apple Watch) đang bán, kèm thông số (pin, chống nước, công suất, màu, tương thích...), bảo hành, giá, tồn kho.',
    parameters: {
      type: 'object',
      properties: {
        keyword: { type: 'string', description: 'Loại phụ kiện kèm hãng, tên hoặc dung lượng khách nêu: "đồng hồ Garmin", "AirPods Pro 3", "sạc dự phòng 20000mAh"' },
        minPrice: { type: 'number', description: 'Giá thấp nhất, số tiền đầy đủ bằng đồng' },
        maxPrice: { type: 'number', description: 'Giá cao nhất, số tiền đầy đủ bằng đồng' },
        sortBy: { type: 'string', enum: ['price_asc', 'price_desc', 'best_selling'] },
      },
    },
  },
  {
    name: 'lookup_order',
    description: 'Tra cứu trạng thái đơn hàng. Bắt buộc có mã đơn (bắt đầu bằng TP) và số điện thoại người nhận.',
    parameters: {
      type: 'object',
      properties: {
        orderNumber: { type: 'string' },
        phone: { type: 'string' },
      },
      required: ['orderNumber', 'phone'],
    },
  },
  {
    name: 'get_my_orders',
    description: 'Xem các đơn hàng gần đây của chính khách đang đăng nhập, không cần mã đơn hay số điện thoại. '
      + 'Dùng khi khách đã đăng nhập hỏi "đơn của tôi", "đơn hàng gần nhất", hoặc đưa mã đơn mà không có số điện thoại.',
    parameters: {
      type: 'object',
      properties: {
        orderNumber: { type: 'string', description: 'Mã đơn cụ thể (bắt đầu bằng TP), nếu khách nêu' },
        status: { type: 'string', enum: Object.keys(ORDER_STATUS_LABELS), description: 'Lọc theo trạng thái' },
      },
    },
  },
  {
    name: 'quote_shipping',
    description: 'Tính phí giao hàng và thời gian giao dự kiến tới một địa chỉ (phường/xã + tỉnh/thành, theo đơn vị hành chính sau 01/07/2025). '
      + 'Nếu khách đã đăng nhập và không nêu địa chỉ thì dùng địa chỉ mặc định đã lưu. Dùng khi khách hỏi phí ship về một nơi cụ thể.',
    parameters: {
      type: 'object',
      properties: {
        ward: { type: 'string', description: 'Phường/xã/đặc khu, ví dụ "Phường Bến Thành"' },
        province: { type: 'string', description: 'Tỉnh/thành phố, ví dụ "TP. Hồ Chí Minh"' },
        subtotal: { type: 'number', description: 'Tạm tính đơn hàng bằng đồng, nếu khách nêu (đơn lớn được miễn phí giao hàng)' },
      },
    },
  },
  {
    name: 'list_promotions',
    description: 'Liệt kê các mã giảm giá/khuyến mãi đang còn hiệu lực, hoặc kiểm tra một mã cụ thể với giá trị đơn hàng.',
    parameters: {
      type: 'object',
      properties: {
        code: { type: 'string' },
        subtotal: { type: 'number', description: 'Giá trị đơn hàng bằng đồng (hỏi mã cho một máy thì là giá máy đó). Truyền không kèm code để biết mã nào giảm nhiều nhất' },
      },
    },
  },
  {
    name: 'get_store_overview',
    description: 'Tổng quan cửa hàng: các hãng đang bán, số mẫu điện thoại và phụ kiện, khoảng giá, loại phụ kiện, đánh giá của khách về cửa hàng.',
    parameters: { type: 'object', properties: {} },
  },
  {
    name: 'search_store_policies',
    description: 'Tra cứu thông tin cửa hàng: bảo hành, đổi trả, giao hàng, thanh toán, trả góp, thu cũ đổi mới, hàng chính hãng/nguyên seal, cách đặt hàng, '
      + 'theo dõi và hủy đơn, tài khoản, quyền riêng tư, xóa dữ liệu, địa chỉ, hotline, giờ mở cửa.',
    parameters: {
      type: 'object',
      properties: {
        query: { type: 'string' },
      },
      required: ['query'],
    },
  },
];

// Return windows of a delivered order and the state of its latest return request.
const returnInfo = (order, request) => {
  const deadlines = ['delivered', 'completed'].includes(order.status) ? returnDeadlines(order) : null;
  return {
    ...(deadlines ? { returnUntil: deadlines.returnUntil, exchangeUntil: deadlines.exchangeUntil } : {}),
    ...(request ? {
      returnRequest: {
        code: request.code,
        type: request.type === 'exchange' ? 'Đổi máy mới' : 'Trả hàng hoàn tiền',
        status: RETURN_STATUS_LABELS[request.status] || request.status,
        refundAmount: request.refundAmount,
      },
    } : {}),
  };
};

const toProductCard = (item, type = 'product') => ({
  id: item.id,
  type,
  name: item.name,
  price: item.price,
  oldPrice: item.oldPrice || 0,
  image: item.image || '',
  url: type === 'accessory' ? `/accessories/${item.id}` : `/products/${item.id}`,
  stock: item.stock || 0,
  // Several versions: the chat card sends the customer to the product page to pick one.
  hasVariants: Array.isArray(item.variants) && item.variants.length > 1,
  variantId: Array.isArray(item.variants) && item.variants.length === 1 ? item.variants[0].id : undefined,
  // "Từ ..." only when the versions the card stands for have different prices.
  priceFrom: item.versionVariants ? Boolean(item.versionPriceFrom)
    : new Set((item.variants || []).map((variant) => variant.price)).size > 1,
  // The version the card is priced at ("1TB", "512GB Titan Sa Mạc"): shown under the name, and read by a follow-up
  // ("so sánh 2 máy đầu", "màu đen còn mấy máy?") so it stays on that version.
  ...(item.version && item.versionParts ? { version: item.versionParts,
    versionLabel: versionToAdd(item.name, item.version) || undefined } : {}),
});

const productSummary = (product, brandNames = {}) => ({
  id: product.id,
  name: product.name,
  brand: brandNames[product.brandId] || '',
  price: product.price,
  oldPrice: product.oldPrice || 0,
  ram: product.ram,
  storage: product.storage,
  chip: product.chip,
  screen: product.screen,
  battery: product.battery,
  camera: product.camera,
  // Stars from approved reviews; null when nobody has reviewed it yet (do not quote a score).
  rating: product.reviewCount > 0 ? product.rating : null,
  reviewCount: product.reviewCount || 0,
  inStock: product.stock > 0,
  stock: product.stock,
  // With several versions `price` is the lowest one ("từ ..."); each version has its own price.
  // A phone narrowed to the version the customer named carries only that version's prices.
  priceFrom: product.versionVariants
    ? product.versionPriceFrom
    : Array.isArray(product.variants) && product.variants.length > 1,
  ...(product.version ? { version: product.version } : {}),
  variants: (product.versionVariants || product.variants || []).map((variant) => ({
    label: variantLabel(variant),
    storage: variant.storage,
    ram: variant.ram,
    color: variant.color,
    price: variant.price,
    oldPrice: variant.oldPrice || 0,
    inStock: variant.stock > 0,
    stock: variant.stock || 0,
  })),
  url: `/products/${product.id}`,
});

const compact = (value) => plain(value).replace(/\s+/g, '');
// The version a customer named, from tool arguments or the words of a name or keyword:
// { storage: '512GB', color: 'den', ram: '12' }. Empty when none was named. A RAM size counts as a version
// only with a model named ("realme GT 7 Pro 16GB"); "điện thoại 8GB" asks for at least that much RAM.
const wantedVersion = (args = {}, text = '', { ram: withRam = true } = {}) => {
  const named = versionOf(text);
  const storage = storageOf(compact(args.storage || '')) || named.storage;
  const color = plain(args.color || '').replace(/^mau\s+/, '') || named.color;
  const ram = withRam ? String(args.ram || '').match(/\d+/)?.[0] || named.ram : undefined;
  return { ...(storage ? { storage } : {}), ...(color ? { color } : {}), ...(ram ? { ram } : {}) };
};
const hasWanted = (wanted = {}) => Boolean(wanted.storage || wanted.color || wanted.ram);
const versionParts = ({ storage, color, ram } = {}) => ({
  ...(storage ? { storage } : {}), ...(color ? { color } : {}), ...(ram ? { ram: String(ram) } : {}),
});
// The words of a version, as written in answers: "12GB/256GB Đen", "512GB Titan Sa Mạc", "RAM 16GB" (a lone "16GB"
// reads as a capacity).
const versionLabel = (wanted, colors) => [
  wanted.ram && wanted.storage ? `${wanted.ram}GB/${wanted.storage}` : wanted.ram ? `RAM ${wanted.ram}GB` : wanted.storage,
  wanted.color && colors,
].filter(Boolean).join(' ');
// A phone narrowed to the version the customer named ("iPhone 16 Pro Max 512GB") and to the versions inside the
// budget: price, stock and storage become those versions', so a budget or a comparison is checked against the
// right price (23/12/2026 the 512GB was offered "từ 30.990.000đ", the price of the 256GB). The price is the
// cheapest version in stock when one is, and the stock counts only those versions: on 24/12/2026 "iPhone 15
// màu hồng dưới 23 triệu" showed the sold-out 128GB's price with the 256GB's stock. null when no version fits.
// A phone without versions has no colour data: it fits no colour asked for (on 24/12/2026 "điện thoại màu hồng" offered
// phones whose colours are not recorded), and otherwise only its storage, RAM and price are checked.
// wanted.minRam keeps the versions with at least that much RAM, checked with the budget on the same version.
const narrowToVersion = (product, wanted = {}, budget = {}) => {
  const byBudget = Boolean(budget.minPrice || budget.maxPrice);
  if (!product || (!hasWanted(wanted) && !wanted.minRam && !byBudget)) return product;
  const variants = product.variants || [];
  if (!variants.length) {
    const storages = compact(product.storage).split('/');
    return !wanted.color && (!wanted.storage || storages.includes(wanted.storage.toLowerCase()))
      && (!wanted.ram || parseInt(product.ram, 10) === Number(wanted.ram))
      && (!wanted.minRam || ramGb(product.ram) >= wanted.minRam)
      && inBudget(product.price, budget) ? product : null;
  }
  const matching = variants.filter((variant) => fitsVersion(variant, wanted, product) && inBudget(variant.price, budget));
  if (!matching.length) return null;
  const available = matching.filter((variant) => variant.stock > 0);
  const priced = available.length ? available : matching;
  const cheapest = priced.reduce((low, variant) => (variant.price < low.price ? variant : low), priced[0]);
  const distinct = (field) => [...new Set(matching.map((variant) => variant[field]).filter(Boolean))].join(' / ');
  // The capacity or RAM every remaining version shares, when the phone has others: "Điện thoại 1TB dưới 36 triệu"
  // shows the Galaxy S25 Ultra 1TB, "RAM 16GB" the realme GT 7 Pro 16GB, and a follow-up keeps that version.
  const shared = (field) => {
    const kept = new Set(matching.map((variant) => variant[field]).filter(Boolean));
    return kept.size === 1 && new Set(variants.map((variant) => variant[field]).filter(Boolean)).size > 1 ? [...kept][0] : undefined;
  };
  const shown = versionParts({
    storage: wanted.storage || (shared('storage') && compact(shared('storage')).toUpperCase()),
    color: wanted.color,
    ram: wanted.ram || shared('ram')?.match(/\d+/)?.[0],
  });
  return {
    ...product,
    price: cheapest.price,
    oldPrice: cheapest.oldPrice > cheapest.price ? cheapest.oldPrice : 0,
    stock: matching.reduce((sum, variant) => sum + (variant.stock || 0), 0),
    storage: distinct('storage') || product.storage,
    ram: distinct('ram') || product.ram,
    ...(hasWanted(shown) ? { version: versionLabel(shown, distinct('color')), versionParts: shown } : {}),
    versionVariants: matching,
    versionPriceFrom: new Set(priced.map((variant) => variant.price)).size > 1,
  };
};
// Versions of a sold-out result that are in stock outside the budget ("iPhone 15 256GB Hồng 24.990.000đ còn
// 1 máy" when the 128GB Hồng under 23 triệu is sold out).
const inStockVersions = (product, wanted) => (product.variants || [])
  .filter((variant) => variant.stock > 0 && fitsVersion(variant, wanted, product))
  .map((variant) => ({ label: variantLabel(variant), price: variant.price, stock: variant.stock }));
// Product cards priced at the version a question names ("iPhone 16 Pro Max 512GB" → the 512GB price), whatever
// the tool was called with: on 24/12/2026 Gemini looked the phone up without the version and its card showed the
// 256GB price next to an answer quoting the 512GB. Only a question naming one capacity is applied; with a model
// named only that model's cards change.
const cardsForVersion = (cards = [], results = [], text = '') => {
  const value = joinUnits(normalizeVi(text));
  const wanted = wantedVersion({}, value);
  const capacities = new Set((value.match(/\b\d+(?:gb|tb)\b/g) || []).filter((size) => /tb/.test(size) || parseInt(size, 10) >= 32));
  if (!hasWanted(wanted) || capacities.size > 1) return cards;
  const model = modelIn(value);
  const variantsById = new Map();
  for (const result of results) {
    for (const item of [result?.product, ...(Array.isArray(result?.products) ? result.products : [])]) {
      if (item?.id && Array.isArray(item.variants) && item.variants.length && !variantsById.has(item.id)) variantsById.set(item.id, item);
    }
  }
  return cards.map((card) => {
    const item = variantsById.get(card.id);
    if (card.type !== 'product' || !item || (model && !sameModel(model, card))) return card;
    // The version the tool narrowed the card to stays, under what the question names: "iPhone 15 hồng dưới 23 triệu"
    // keeps its "128GB Hồng" (the only pink version in the budget), not just "Hồng".
    const parts = { ...(card.version || {}), ...versionParts(wanted) };
    const matching = item.variants.filter((variant) => fitsVersion(variant, parts, item));
    if (!matching.length) return card;
    const available = matching.filter((variant) => variant.inStock);
    const priced = available.length ? available : matching;
    const cheapest = priced.reduce((low, variant) => (variant.price < low.price ? variant : low), priced[0]);
    return {
      ...card,
      price: cheapest.price,
      oldPrice: cheapest.oldPrice > cheapest.price ? cheapest.oldPrice : 0,
      stock: matching.reduce((sum, variant) => sum + (variant.stock || 0), 0),
      priceFrom: new Set(priced.map((variant) => variant.price)).size > 1,
      version: versionParts(parts),
      versionLabel: versionLabel(parts, [...new Set(matching.map((variant) => variant.color).filter(Boolean))].join(' / ')),
    };
  });
};
// Other versions of the same phone that fit the budget ("bản 256GB 30.990.000đ nằm trong mức giá").
// One entry per capacity, with its lowest price.
const versionsInBudget = (product, budget) => {
  const byStorage = new Map();
  for (const variant of product.variants || []) {
    if (!inBudget(variant.price, budget)) continue;
    const label = [variant.ram, variant.storage].filter(Boolean).join('/') || variantLabel(variant);
    const seen = byStorage.get(label);
    byStorage.set(label, {
      label,
      price: Math.min(seen?.price ?? Infinity, variant.price),
      inStock: Boolean(seen?.inStock || variant.stock > 0),
    });
  }
  return [...byStorage.values()];
};

const brandNameMap = async () => {
  const brands = await brandRepository.findAll({});
  return Object.fromEntries(brands.map((brand) => [brand.id, brand.name]));
};

const findBrandIds = async (brand) => {
  if (!brand) return null;
  const brands = await brandRepository.findAll({ name: buildRegex(brand) });
  return brands.map((item) => item.id);
};

const SORTS = {
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  best_selling: { sold: -1 },
  rating: { rating: -1 },
};

const keywordFilter = (keyword, fields) => {
  const words = String(keyword || '').trim().split(/\s+/).filter((word) => word.length > 1);
  if (!words.length) return {};
  return {
    $and: words.map((word) => ({ $or: fields.map((field) => ({ [field]: buildRegex(word) })) })),
  };
};

const plain = (value) => normalizeVi(value).trim();

// What customers call an accessory type → the store's category name (accent-stripped).
const ACCESSORY_SYNONYMS = [
  [/sac du phong|power ?bank|pin sac du phong/, 'pin du phong'],
  [/dong ho( thong minh)?|smart ?watch|apple watch/, 'dong ho'],
  [/tai nghe|airpods|earbuds|headphone/, 'tai nghe'],
  [/cu sac|bo sac|sac nhanh|charger/, 'sac'],
];

const accessoryTarget = (keyword) => {
  const target = plain(keyword);
  const synonym = ACCESSORY_SYNONYMS.find(([pattern]) => pattern.test(target));
  return synonym ? synonym[1] : target;
};

// A category matches when its name and the keyword contain each other. When several match
// ("sạc dự phòng" contains both "sạc" and "pin dự phòng" after the synonym step), only the
// longest names are kept, so the most specific category wins.
const matchingCategoryIds = async (keyword) => {
  const target = accessoryTarget(keyword);
  if (!target) return [];
  const categories = (await categoryRepository.findAll({}))
    .map((category) => ({ id: category.id, name: plain(category.name) }))
    .filter(({ name }) => name && (name.includes(target) || target.includes(name)));
  const longest = Math.max(0, ...categories.map(({ name }) => name.length));
  return categories.filter(({ name }) => name.length === longest).map(({ id }) => id);
};

const priceFilter = ({ minPrice, maxPrice }) => {
  const range = {};
  if (minPrice) range.$gte = minPrice;
  if (maxPrice) range.$lte = maxPrice;
  return Object.keys(range).length ? { price: range } : {};
};

const inBudget = (price, { minPrice, maxPrice }) => (!minPrice || price >= minPrice) && (!maxPrice || price <= maxPrice);

// The most RAM a version kept by the budget and the version asked has ("12GB / 16GB" → 16; "Hãng không công bố" → 0).
// Reading only the first number left the 16GB realme GT 7 Pro out of "RAM 16GB" searches; reading every version
// put it in "RAM 16GB từ 12 đến 13 triệu", where only its 12GB fits (24/12/2026).
const maxRamGb = (product) => Math.max(0, ...[product.ram, ...(product.versionVariants || product.variants || [])
  .map((variant) => variant.ram)].map(ramGb));
// "RAM 32GB" / "32gb ram" written in the keyword is a RAM requirement, not words to search for.
const RAM_IN_KEYWORD = /\bram\s*(\d{1,2})\s*gb\b|\b(\d{1,2})\s*gb\s*ram\b/i;
const splitRam = (args) => {
  // Gemini sometimes puts the phone in "name" ("iPhone 16 Pro Max dưới 40 triệu" was searched without it, and the
  // answer said the shop had no iPhone 16 Pro Max under 40 triệu).
  const keyword = String(args.keyword || args.name || '');
  const match = RAM_IN_KEYWORD.exec(keyword);
  const minRam = Math.max(0, Math.floor(Number(args.minRam) || Number(match?.[1] || match?.[2]) || 0));
  return { minRam, keyword: match ? keyword.replace(match[0], ' ').replace(/\s+/g, ' ').trim() : keyword };
};
// Whatever the shop does not have can be ordered in ("Đặt hàng theo yêu cầu"); the chat shows a button
// for it. keyword is the customer's word inside the name, so the chat can put back its accents.
const orderRequestFor = async (productName, keyword = '') => {
  const name = String(productName || '').replace(/\s+/g, ' ').trim().slice(0, 150);
  if (!name) return undefined;
  const [row] = await settingRepository.findAll({ key: 'specialOrderDepositPercent' });
  return {
    productName: name,
    ...(keyword ? { keyword: String(keyword).replace(/\s+/g, ' ').trim() } : {}),
    hint: `Cửa hàng chưa có "${name}". Mời khách bấm nút "Gửi yêu cầu đặt hàng" ngay dưới câu trả lời (cần đăng nhập): `
      + `cửa hàng báo giá kèm phí giao, khách chuyển khoản cọc ${depositPercentFrom(row?.value)}% giá máy rồi cửa hàng nhập máy về. Không tự hứa giá hay ngày có hàng.`,
  };
};
// "Nokia 3310" names a model and is ordered as named; anything else ("gập", "chống nước") becomes
// "Điện thoại gập" in the request form, where the customer can still change it.
// A number that measures something ("6.4 inch", "65 tuổi", "300 dollars") is not a model's.
const looksLikeModel = (text) => /\d/.test(plain(text)
  .replace(/\b\d[\d.,]* ?(?:inch|mah|mp|hz|w|gb|tb|tuoi|nam|dollars?|usd|do la|nguoi|cai|chiec)\b/g, ' '));
const withBrand = (brand, text) => (brand && !normalizeVi(text).includes(normalizeVi(brand)) ? `${brand} ${text}` : text);
const requestedPhone = (brand, keyword) => {
  const text = String(keyword || '').trim();
  if (looksLikeModel(text)) return withBrand(brand, text);
  return ['Điện thoại', brand && !normalizeVi(text).includes(normalizeVi(brand)) ? brand : '', text].filter(Boolean).join(' ');
};

// The order-in button is offered only for a phone the customer identified: a model ("Nokia 3310") or a kind of
// phone ("điện thoại gập"). Words left over from another question ("nên vàng gửi" from "nên mua vàng hay gửi tiết
// kiệm", "thêm" from "có thêm máy nào") are not a phone to order (24/12/2026).
const PHONE_KINDS = /\b(gap|nap gap|man hinh gap|flip|fold|foldable|folding|cuon|man hinh cuon|phim bam|ban phim|nguoi gia|cuc gach|ve tinh|chong soc|sieu ben|rugged)\b/;
const identifiesPhone = (keyword) => looksLikeModel(keyword) || PHONE_KINDS.test(plain(keyword));
// "galaxy s25" in "Galaxy S25 Ultra" → "Galaxy S25": the model as the store writes it, for the answer and the order form.
const modelNameFrom = (model, name) => {
  const words = String(name).split(/\s+/);
  const target = compact(model).replace(/^galaxy/, '');
  for (let size = 1; size <= words.length; size += 1) {
    if (compact(words.slice(0, size).join(' ')).endsWith(target)) return words.slice(0, size).join(' ');
  }
  return model;
};

// Product data has only name, chip, RAM, storage, screen, battery, camera and description.
const SEARCHED_FIELDS = 'tên máy, chip, RAM, bộ nhớ, màn hình, pin, camera, mô tả';

// How far a price sits outside the budget; 0 when inside.
const budgetDistance = (price, { minPrice, maxPrice }) => {
  if (minPrice && price < minPrice) return minPrice - price;
  if (maxPrice && price > maxPrice) return price - maxPrice;
  return 0;
};

// Matches every word of the requested name; if nothing matches, retries without
// brand words the model often prepends ("Samsung Galaxy S25 Ultra" → "Galaxy S25 Ultra").
const findProductsByName = async (name, limit = 1) => {
  const search = (query) => productRepository.findAll(
    // "5G" is written in some product names only; pickPhone reads it.
    { status: 'active', ...keywordFilter(String(query).replace(/\b[45]g\b/gi, ' '), ['name']) },
    { sort: { sold: -1 }, limit },
  );
  const exact = await search(name);
  if (exact.length) return exact;

  const brandWords = new Set((await brandRepository.findAll({})).map((brand) => plain(brand.name)));
  const withoutBrand = String(name || '').split(/\s+/).filter((word) => !brandWords.has(plain(word))).join(' ');
  return withoutBrand && withoutBrand !== String(name).trim() ? search(withoutBrand) : [];
};

// Colour words a name may end with ("iPhone 15 Hồng", "iPhone 16 Pro Max Titan Tự Nhiên").
const COLOR_WORDS = new Set(['den', 'trang', 'xanh', 'duong', 'la', 'hong', 'vang', 'bac', 'xam', 'cam', 'tim', 'do',
  'titan', 'tu', 'nhien', 'sa', 'mac', 'black', 'white', 'blue', 'green', 'pink', 'gold', 'silver', 'gray', 'grey']);
// "Galaxy S25 Ultra 512GB", "iPhone 15 128GB màu hồng" → the model's name. Capacity, RAM and colour
// belong to the versions, and a name carrying them matched no product (so the comparison failed).
const baseModelName = (name) => {
  // "bản 512GB của iPhone 16 Pro Max": the words before the model name a version, not a model.
  const words = String(name || '').replace(/(\d+)\s+(gb|tb)\b/gi, '$1$2').split(/\s+/).filter(Boolean)
    .filter((word) => plain(word) !== 'cua');
  while (words.length > 1 && /^(ban|phien|\d+(gb|tb))$/.test(plain(words[0]))) words.shift();
  const cut = words.findIndex((word, index) => index > 0 && /^(mau|ban|phien|ram|color)$/.test(plain(word)));
  const kept = (cut > 0 ? words.slice(0, cut) : words).filter((word) => !/^\d+(gb|tb)(\/\d+(gb|tb))?$/.test(plain(word)));
  while (kept.length > 1 && COLOR_WORDS.has(plain(kept.at(-1)))) kept.pop();
  return kept.join(' ');
};
// The keyword without the version words already read into `wanted` ("iPhone 15 128GB màu hồng" → "iPhone 15").
const stripVersion = (keyword, wanted) => {
  const words = String(keyword || '').replace(/(\d+)\s+(gb|tb)\b/gi, '$1$2').split(/\s+/).filter(Boolean);
  const plainWords = words.map((word) => plain(word));
  const drop = new Set();
  const dropBefore = (index) => {
    if (index > 0 && /^(mau|ban)$/.test(plainWords[index - 1])) drop.add(index - 1);
    if (index > 1 && plainWords[index - 1] === 'ban' && plainWords[index - 2] === 'phien') drop.add(index - 2);
  };
  plainWords.forEach((word, index) => {
    if (wanted.storage && word === wanted.storage.toLowerCase()) { drop.add(index); dropBefore(index); }
  });
  if (wanted.color) {
    const target = wanted.color.split(' ');
    const start = plainWords.findIndex((_, index) => target.every((word, offset) => plainWords[index + offset] === word));
    if (start >= 0) {
      target.forEach((_, offset) => drop.add(start + offset));
      dropBefore(start);
    }
  }
  return words.filter((_, index) => !drop.has(index)).join(' ');
};

// "Điện thoại dưới 20 triệu" without a brand: one phone per brand first, in the given order, then the
// rest, so three Xiaomi best sellers do not hide every other brand.
const spreadBrands = (products, size) => {
  const seen = new Set();
  const first = [];
  const rest = [];
  for (const product of products) {
    (seen.has(product.brandId) ? rest : first).push(product);
    seen.add(product.brandId);
  }
  return [...first, ...rest].slice(0, size);
};

// What a phone search may ask that no product name says, checked on the product data instead of searched as words. On
// 25/12/2026 "máy gập" found none of the six foldables on sale and "pin từ 8000mAh" one phone of ten.
const FOLD_WORDS = /\b(?:man hinh )?(?:nap )?(?:gap|foldable|folding)(?: (?:doi|duoc|mo|ngang|doc))?\b/;
const BATTERY_FLOOR = /\b(?:(?:dung luong )?pin )?(?:tu |tren |hon |toi thieu |it nhat )?(\d{1,2}[.,]?\d{3}) ?mah\b(?: (?:tro len|do len))?(?: pin\b)?/;
// A foldable by its name, or by the inner and the outer screen the shop records ("Chính 8.12 inch - Phụ 6.62 inch").
const isFoldable = (product) => /\b(?:fold|flip)\s?\d/.test(plain(product.name))
  || /\b(?:chinh|trong)\b.*\d.*\b(?:phu|ngoai)\b.*\d/.test(plain(product.screen));
// Features the shop records for some phones only (NFC for 23 of 75 on 25/12/2026): a phone without the field is not
// said to lack it. label is the customer's word, field where it is recorded.
const has = (product, field, pattern) => pattern.test(plain(product.specifications?.[field]));
const FEATURES = [
  { pattern: /\b(?:co )?nfc\b/, label: 'có NFC', words: 'NFC', test: (product) => has(product, 'NFC', /^co\b/) },
  { pattern: /\b(?:co |ho tro )?e ?-?sim\b/, label: 'có eSIM', words: 'eSIM', test: (product) => has(product, 'SIM', /e-?\W?sim/) },
  { pattern: /\b(?:co |khe )?(?:khe )?the nho\b/, label: 'có khe thẻ nhớ', words: 'thẻ nhớ', test: (product) => has(product, 'SIM', /the nho/) },
];
const phoneTrait = (keyword) => {
  const text = plain(keyword);
  const feature = FEATURES.find(({ pattern }) => pattern.test(text));
  if (feature) return { ...feature, partial: true, rest: text.replace(feature.pattern, ' ').trim() };
  if (FOLD_WORDS.test(text)) return { label: 'gập', test: isFoldable, words: 'gập', rest: text.replace(FOLD_WORDS, ' ').trim() };
  const battery = BATTERY_FLOOR.exec(text);
  if (!battery) return null;
  const floor = Number(battery[1].replace(/[.,]/g, ''));
  return {
    label: `pin từ ${floor.toLocaleString('vi-VN')} mAh`,
    need: 'battery',
    words: `pin từ ${floor}mAh`,
    test: (product) => mahIn(product.battery) >= floor,
    rest: text.replace(battery[0], ' ').replace(/\bpin\b/g, ' ').trim(),
  };
};
// null when no phone on sale (of the brand asked) has the trait: the search then says so and offers to order one in.
const soldTrait = async (trait, { brandIds, excluded }) => {
  if (!trait) return null;
  const phones = await productRepository.findAll({ status: 'active' });
  return phones.some((product) => trait.test(product) && (!brandIds || brandIds.includes(product.brandId))
    && !excluded.includes(product.brandId)) ? trait : null;
};

// Approved customer reviews, newest first.
const REVIEW_LIMIT = 3;
const reviewsOf = async (filter) => (await reviewRepository.findAll({ status: 'approved', ...filter }, { sort: { createdAt: -1 }, limit: REVIEW_LIMIT }))
  .map(({ rating, comment }) => ({ rating, comment: String(comment).slice(0, 200) }));
// Specifications as the product page lists them, long values cut so five accessories do not slow the answer.
const shortSpecs = (specifications) => Object.fromEntries(Object.entries(specifications || {})
  .filter(([, value]) => value).map(([field, value]) => [field, String(value).slice(0, 160)]));

// The words of an accessory question besides its type: maker, model, capacity ("đồng hồ Garmin" → garmin, "AirPods Pro
// 3" → airpods pro 3). Until 25/12/2026 only the type was read, so Garmin watches were answered with Apple Watches and
// the AirPods Pro 3 on sale were called unavailable.
const ACCESSORY_TYPE_WORDS = /\b(?:pin sac du phong|sac du phong|pin du phong|power ?bank|dong ho(?: thong minh)?|smart ?watch|tai nghe|earbuds|headphones?|cu sac|bo sac|charger|phu kien)\b/g;
const ACCESSORY_FILLERS = new Set(['bluetooth', 'nhanh', 'loai', 'chinh', 'hang', 'xin', 'tot', 're', 'nhat', 'nao', 'cho', 'cua', 'co', 'khong',
  'nen', 'xai', 'dung', 'thi', 'la', 'voi', 'minh', 'toi', 'em', 'can', 'muon', 'hop', 'duoc',
  'ban', 'mua', 'tim', 'cai', 'chiec', 'dien', 'thoai', 'gia', 'bao', 'nhieu', 'tien', 'kien', 'phu', 'sac', 'pin']);
const accessoryText = (value) => plain(value).replace(/(\d)[.,](?=\d{3}\b|\d{3} ?mah)/g, '$1').replace(/(\d) (?=mah\b|w\b)/g, '$1')
  .replace(/[^a-z0-9]+/g, ' ').trim();
const accessoryWords = (keyword) => accessoryText(keyword).replace(ACCESSORY_TYPE_WORDS, ' ').split(' ')
  .filter((word) => word && !ACCESSORY_FILLERS.has(word));
// Noise cancelling is read from the name and the specifications: on 29/12/2026 "tai nghe chống ồn dưới 2 triệu" missed
// two pairs with ANC because only names were read. Noise removed from the caller's voice (ENC, "chống ồn đàm thoại",
// "micro chống ồn") is another feature, so it is taken out before the text is tested for noise cancelling.
const CALL_NOISE = /\benc\b|\bmic(?:ro)? chong on\b(?! chu)|\b(?:chong|khu|giam|loc) (?:tieng )?on (?:tot )?(?:(?:cho|khi|trong|luc) )?(?:mic(?:ro)?|dam thoai|cuoc goi|nghe goi|goi)\b(?: (?:dien|thoai|video))*/g;
const ACTIVE_NOISE = /\banc\b|\badaptive nc\b|\bnoise cancel\w*|\b(?:chong|khu) (?:tieng )?on\b(?: chu\b(?: dong\b)?)?/g;
const LACKS_NOISE = /\b(?:khong|chua) (?:co |ho tro )?(?:anc|enc|chong on|khu on)\b/g;
const holds = (value, pattern) => value.search(pattern) >= 0;
const NOISE_FEATURES = [
  { label: 'chống ồn khi gọi', in: (value) => holds(value, CALL_NOISE) },
  { label: 'chống ồn chủ động', in: (value) => holds(value.replace(CALL_NOISE, ' '), ACTIVE_NOISE) },
];
const recordsNoise = (item, feature) => [item.name, ...Object.entries(item.specifications || {}).map(([field, value]) => `${field} ${value}`)]
  .some((value) => feature.in(accessoryText(value).replace(LACKS_NOISE, ' ')));
// Sold only as a part of other accessories ("Sạc ... kèm cáp"): the name must start with the type to be one.
const ACCESSORY_NAME_TYPES = /^(?:op(?: lung)?|bao da|cap|kinh cuong luc|cuong luc|mieng dan|dan man hinh)\b/;

const handlers = {
  async search_products(args = {}) {
    const budget = normalizePriceArgs(args);
    const need = NEEDS.includes(args.need) ? args.need : null;
    const split = splitRam(args);
    const { minRam } = split;
    // "iPhone 16 Pro Max 512GB", "màu đen": budget, price and stock are checked on that version.
    const wanted = wantedVersion(args, split.keyword, { ram: Boolean(modelIn(joinUnits(plain(split.keyword)))) });
    const hasVersion = hasWanted(wanted);
    const keyword = hasVersion ? stripVersion(split.keyword, wanted) : split.keyword;
    const excludedBrands = Array.isArray(args.excludedBrands)
      ? args.excludedBrands.filter(name => typeof name === 'string' && name.trim()).slice(0, 12) : [];
    const criteria = {
      ...budget,
      ...(excludedBrands.length ? { excludedBrands } : {}),
      ...(args.brand ? { brand: args.brand } : {}),
      ...(need ? { need } : {}),
      ...(minRam ? { minRam } : {}),
      // The phone and version searched: a question that only changes the budget ("tăng lên 36 triệu") keeps them.
      ...(keyword.trim() ? { keyword: keyword.trim() } : {}),
      ...versionParts(wanted),
    };
    const [brandIds, excluded] = await Promise.all([
      findBrandIds(args.brand),
      Promise.all(excludedBrands.map(findBrandIds)).then(ids => ids.flat()),
    ]);
    if (brandIds && !brandIds.length) {
      return {
        products: [],
        criteria,
        note: `Cửa hàng chưa kinh doanh hãng ${args.brand}`,
        orderRequest: await orderRequestFor(requestedPhone(args.brand, keyword), keyword),
        cards: [],
      };
    }
    // The model can stand in the middle of the words ("you have s25 ultra in black"); "chip A16" names a chip.
    const model = /\bchip\b/.test(plain(keyword)) ? undefined : modelIn(keyword);
    // "Máy gập", "pin từ 8000mAh": read from the product data, since no phone has those words in its name.
    const trait = await soldTrait(phoneTrait(keyword), { brandIds, excluded });
    // "Galaxy S25" is not the S25 Ultra and "iPhone 16" neither the iPhone 16 Pro Max nor the iPhone 15 with its A16
    // chip: with a model named, only phones of that model count, by the rule details and comparisons use. On
    // 24/12/2026 "Samsung Galaxy S25 512GB dưới 30 triệu" answered with the S25 Ultra.
    const ofTrait = (product) => !trait || trait.test(product);
    const ofModel = (product) => ofTrait(product) && (!model || sameModel(model, product));
    // Last check before answering: whatever the query returned, only products matching the budget,
    // brand, model and RAM are kept.
    const inBrandBudget = (product) => inBudget(product.price, budget) && (!brandIds || brandIds.includes(product.brandId));
    const ofBrandInBudget = (product) => inBrandBudget(product) && ofModel(product);
    const matches = (product) => ofBrandInBudget(product) && (!minRam || maxRamGb(product) >= minRam);
    // A phone with enough RAM is priced and counted on its versions with that RAM inside the budget.
    const withRam = (product) => (minRam ? narrowToVersion(product, { ...wanted, minRam }, budget) : product);

    const base = {
      status: 'active',
      // The phone's own price is its cheapest version's, so the database can only rule out phones above the
      // maximum; each version's price is checked below (a 25 triệu phone may have a 35 triệu 1TB).
      ...priceFilter({ maxPrice: budget.maxPrice }),
      ...(brandIds || excluded.length ? { brandId: {
        ...(brandIds ? { $in: brandIds } : {}),
        ...(excluded.length ? { $nin: excluded } : {}),
      } } : {}),
    };
    const sort = SORTS[args.sortBy] || { sold: -1 };
    // With a need or a RAM requirement every matching phone is read and filtered or ranked here; without
    // a brand every match is read so the list can show several brands. Otherwise the best sellers come first.
    const limit = need || trait || minRam || !brandIds || budget.minPrice || hasVersion ? 0 : MAX_RESULTS;
    // Every phone read is narrowed to the version asked for and to its versions inside the budget; phones without
    // such a version drop out. findAny ignores the budget, for phones shown with their price outside it.
    const narrowed = (withBudget) => async (filter, options) => (await productRepository.findAll(filter, options))
      .map((product) => narrowToVersion(product, wanted, withBudget ? budget : {})).filter(Boolean);
    const find = narrowed(true);
    const findAny = narrowed(false);
    const words = trait ? trait.rest : keyword;
    const keywordWords = words.trim().split(/\s+/).filter((word) => word.length > 1);
    // "16 pro max gia bao" matches nothing as a whole: retry with fewer trailing words, so the model
    // name at the start of the question still finds the phone ("16 pro max"), then with the model alone.
    const findByName = async (filter, keep, lookup = find, fromSize = keywordWords.length) => {
      for (let size = Math.min(fromSize, 5); size >= 1; size -= 1) {
        const prefix = keywordWords.slice(0, size);
        // A single word must look like a model name (contain a digit), or anything would match.
        if (size === 1 && !/\d/.test(prefix[0])) break;
        const hits = (await lookup({ ...filter, ...keywordFilter(prefix.join(' '), ['name']) }, { sort, limit })).filter(keep);
        if (hits.length) return hits;
      }
      return model ? (await lookup({ ...filter, ...keywordFilter(model, ['name']) }, { sort, limit })).filter(keep) : [];
    };
    // Phones whose data matches the keyword (and brand and budget) whatever their RAM; the first query
    // that finds any is kept, so a RAM shortfall is not mistaken for a keyword nobody has.
    let keywordHits = (await find(
      { ...base, ...keywordFilter(model && !withoutModel(plain(words)) ? '' : words, ['name', 'chip', 'description', 'camera', 'battery', 'ram', 'storage', 'screen']) },
      { sort, limit },
    )).filter(ofBrandInBudget);
    if (!keywordHits.length && keywordWords.length) keywordHits = await findByName(base, ofBrandInBudget, find, keywordWords.length - 1);
    let products = keywordHits.filter(matches).map(withRam).filter(Boolean);
    // Each fallback below adds what the model must tell the customer.
    const notes = [];
    let outOfBudget = false;
    let keywordMatched = true;
    let ramUnavailable = false;
    let ramOutsideBudget = [];
    let versionUnavailable = false;
    let soldOutsideBudget = false;
    let modelUnavailable = false;
    let modelAsked = '';
    let fitting = [];
    const { price: _price, ...anyPrice } = base;
    const label = nameWithVersion;
    // The phone named is sold, only outside the price asked ("iPhone 16 Pro Max giá 1 triệu",
    // "iPhone 16 Pro Max 512GB dưới 32 triệu"): show it with its real price, and say which of its
    // versions fit. On 23/12/2026 such a search told the customer the shop did not sell it and offered to
    // order it in, and the 512GB was offered at the 256GB price.
    if (!keywordHits.length && keywordWords.length && (budget.minPrice || budget.maxPrice)) {
      keywordHits = await findByName(anyPrice, ofModel, findAny);
      if (keywordHits.length) {
        products = keywordHits.slice(0, MAX_RESULTS);
        outOfBudget = true;
        soldOutsideBudget = true;
        fitting = products.map((product) => ({ name: product.name, versions: versionsInBudget(product, budget) }))
          .filter(({ versions }) => versions.length);
        notes.push(`Cửa hàng có bán ${products.map(label).join(', ')} nhưng giá nằm ngoài mức khách nói. `
          + 'Báo đúng giá đang bán, không nói là cửa hàng chưa có máy này và không mời đặt hàng theo yêu cầu.'
          + (fitting.length ? ` Phiên bản nằm trong mức giá: ${fitting.map(({ name, versions }) => `${name} ${versions
            .map((version) => `${version.label} ${version.price.toLocaleString('vi-VN')}đ`).join(', ')}`).join('; ')}.` : ''));
      }
    }
    // "iPhone 15 1TB": the phone is sold, only not in that version. Its versions are listed instead of
    // calling the phone unavailable or offering to order it in.
    if (!keywordHits.length && keywordWords.length && hasVersion) {
      keywordHits = await findByName(anyPrice, ofModel, (filter, options) => productRepository.findAll(filter, options));
      if (keywordHits.length) {
        products = keywordHits.slice(0, MAX_RESULTS);
        versionUnavailable = true;
        notes.push(`Cửa hàng có bán ${products.map((product) => product.name).join(', ')} nhưng không có phiên bản `
          + `${versionLabel(wanted, wanted.color)}. Nói rõ điều đó và nêu các phiên bản đang bán (variants); `
          + 'không mời đặt hàng theo yêu cầu.');
      }
    }
    // The model named is not sold, another of its line is ("Galaxy S25" → Galaxy S25 Ultra): say so and show that one,
    // at the version asked when it has it; ordering the model named in stays possible.
    if (!keywordHits.length && model) {
      const sameLine = (await productRepository.findAll({ ...anyPrice, ...keywordFilter(model, ['name']) }, { sort }))
        .filter((product) => !ofModel(product));
      if (sameLine.length) {
        products = sameLine.slice(0, MAX_RESULTS).map((product) => narrowToVersion(product, wanted) || product);
        keywordHits = products;
        modelUnavailable = true;
        modelAsked = [modelNameFrom(model, sameLine[0].name), versionLabel({ storage: wanted.storage, ram: wanted.ram })]
          .filter(Boolean).join(' ');
        notes.push(`Cửa hàng không bán ${modelAsked}; mẫu cùng dòng đang bán: ${products.map(label).join(', ')}. `
          + `Nói rõ đây là mẫu khác, không dùng giá hay cấu hình của mẫu khác cho ${modelAsked}, và mời khách đặt hàng theo `
          + 'yêu cầu nếu muốn đúng mẫu đó.');
      }
    }
    // The words asked for ("chống nước", "quay 8K") are in no phone's data: the phones below only fit
    // the other criteria, and the model must not present them as having that feature (15/12/2026 it
    // called the Galaxy S25 Ultra waterproof from such a list).
    // "Máy gập nào đang bán": the trait is what was asked, the other words describe nothing. Until 25/12/2026 every phone
    // of the shop was returned here and called foldable.
    if (!keywordHits.length && words.trim() && trait) {
      keywordHits = (await find(base, { sort, limit })).filter(ofBrandInBudget);
      products = keywordHits.filter(matches).map(withRam).filter(Boolean);
    } else if (!keywordHits.length && words.trim()) {
      keywordMatched = false;
      // Phones of the price and brand asked, whatever their name ("iPhone 17": no model of its line is sold).
      keywordHits = (await find(base, { sort, limit })).filter(inBrandBudget);
      products = keywordHits.filter((product) => !minRam || maxRamGb(product) >= minRam).map(withRam).filter(Boolean);
      notes.push(`Không máy nào có dữ liệu khớp "${keyword}" (dữ liệu chỉ gồm ${SEARCHED_FIELDS}). `
        + `Phải nói rõ với khách là cửa hàng chưa có thông tin hoặc chưa có máy đúng yêu cầu "${keyword}"; `
        + 'không được nói các máy dưới đây có tính năng đó. Các máy dưới đây chỉ để tham khảo theo giá/hãng/nhu cầu.');
    }
    // No phone has that much RAM: offer the matching phones with the most RAM.
    if (!products.length && minRam) {
      const candidates = keywordHits.length
        ? keywordHits
        : (await find(base, { sort })).filter(ofBrandInBudget);
      const maxRam = Math.max(0, ...candidates.map(maxRamGb));
      products = candidates
        .map((product, index) => ({ product, index, ram: maxRamGb(product) }))
        .sort((a, b) => b.ram - a.ram || a.index - b.index)
        .slice(0, MAX_RESULTS)
        .map(({ product }) => product);
      if (products.length) {
        ramUnavailable = true;
        criteria.maxRamAvailable = maxRam;
        notes.push(`Cửa hàng chưa có điện thoại RAM từ ${minRam}GB${brandIds || budget.minPrice || budget.maxPrice ? ' trong tiêu chí khách hỏi' : ''}. `
          + `RAM cao nhất hiện có là ${maxRam}GB — phải nói rõ với khách, rồi giới thiệu các máy dưới đây.`);
        // The RAM is sold, only outside the budget ("RAM 16GB từ 12 đến 13 triệu": the realme GT 7 Pro 16GB costs
        // 11.499.000đ): those versions are named, and no phone is offered to be ordered in.
        if (budget.minPrice || budget.maxPrice) {
          ramOutsideBudget = (await productRepository.findAll(anyPrice, { sort })).filter(ofModel)
            .map((product) => narrowToVersion(product, { ...wanted, minRam })).filter(Boolean)
            .sort((a, b) => budgetDistance(a.price, budget) - budgetDistance(b.price, budget)).slice(0, 3)
            .map((product) => ({ name: product.name, version: product.version || '', price: product.price, inStock: product.stock > 0 }));
          if (ramOutsideBudget.length) {
            notes.push(`Có RAM từ ${minRam}GB nhưng ngoài mức giá khách nói: ${ramOutsideBudget.map((item) => `${item.name}${item.version
              ? ` ${item.version}` : ''} ${item.price.toLocaleString('vi-VN')}đ`).join(', ')}. Không mời đặt hàng theo yêu cầu.`);
          }
        }
      }
    }
    // Nothing in the budget: offer the phones priced closest to the asked range, never simply the cheapest ones.
    if (!products.length && (budget.minPrice || budget.maxPrice)) {
      const candidates = (await findAny(anyPrice, { sort: { sold: -1 } })).filter(ofTrait);
      products = candidates
        .map((product, index) => ({ product, index, distance: budgetDistance(product.price, budget) }))
        .sort((a, b) => a.distance - b.distance || a.index - b.index)
        .slice(0, 3)
        .map(({ product }) => product);
      if (products.length) {
        outOfBudget = true;
        notes.push('Không có máy trong tầm giá khách yêu cầu. Đây là các máy có giá gần nhất — hãy nói rõ với khách là ngoài ngân sách.');
      }
    }
    const total = products.length;
    const room = trait && total <= MAX_TRAIT_RESULTS ? MAX_TRAIT_RESULTS : MAX_RESULTS;
    if (trait && !outOfBudget && total) {
      notes.push(`Có ${total} máy ${trait.label} đúng tiêu chí khách hỏi${total > room ? `, dưới đây là ${room} máy` : ''}. Nói rõ có ${total} máy.`
        + (trait.partial ? ` Đây là các máy được ghi rõ ${trait.label}; máy khác chưa ghi thông tin này, không được nói là không có.` : ''));
    }
    if (trait?.need && !need && !args.sortBy && !outOfBudget) products = rankByNeed(products, trait.need).slice(0, room);
    else if (need && args.sortBy === 'price_asc' && !outOfBudget) {
      products = cheapestForNeed(products, need).slice(0, room);
      notes.push(`Khách muốn giá rẻ và ưu tiên ${NEED_LABELS[need]}: đã chọn các máy đáp ứng tốt nhu cầu này rồi xếp giá từ thấp lên. Giới thiệu theo đúng thứ tự.`);
    } else if (need && !outOfBudget) products = rankByNeed(products, need).slice(0, room);
    // Price, rating or RAM order stays exact; only a best-seller list is spread across brands.
    else if (!brandIds && !outOfBudget && !ramUnavailable && !['price_asc', 'price_desc', 'rating'].includes(args.sortBy)) {
      products = spreadBrands(products, room);
    } else products = products.slice(0, room);
    // A version found sold out (the 128GB Hồng under 23 triệu): its versions in stock, whatever their price.
    const soldOutVersions = products.filter((product) => !(product.stock > 0) && product.versionVariants)
      .map((product) => ({ name: product.name, versions: inStockVersions(product, wanted)
        .map((version) => ({ ...version, inBudget: inBudget(version.price, budget) })) }))
      .filter(({ versions }) => versions.length);
    if (soldOutVersions.length) {
      notes.push(`Phiên bản khách hỏi đã hết hàng; bản còn hàng: ${soldOutVersions.map(({ name, versions }) => `${name} ${versions
        .map((version) => `${version.label} ${version.price.toLocaleString('vi-VN')}đ (${version.stock} máy${version.inBudget ? '' : ', ngoài mức giá khách nói'})`)
        .join(', ')}`).join('; ')}. Không nói máy đang còn hàng trong mức giá khách hỏi.`);
    }
    const names = await brandNameMap();
    let orderRequest;
    if (ramUnavailable && !ramOutsideBudget.length) orderRequest = await orderRequestFor(`Điện thoại ${args.brand ? `${args.brand} ` : ''}RAM ${minRam}GB`);
    else if (modelUnavailable) orderRequest = await orderRequestFor(modelAsked);
    // A model named is ordered as named, in lower case so the chat writes it "iPhone 17 256GB".
    else if (!keywordMatched && model) orderRequest = await orderRequestFor([model, wanted.storage?.toLowerCase()].filter(Boolean).join(' '));
    else if (!keywordMatched && identifiesPhone(keyword)) orderRequest = await orderRequestFor(requestedPhone(args.brand, keyword), keyword);
    return {
      products: products.map((product) => productSummary(product, names)),
      criteria,
      ...(notes.length ? { note: notes.join(' ') } : {}),
      ...(orderRequest ? { orderRequest } : {}),
      ...(trait ? { trait: trait.label, total, ...(trait.partial ? { traitPartial: true } : {}) } : {}),
      ...(keywordMatched ? {} : { keywordMatched }),
      ...(outOfBudget ? { outOfBudget } : {}),
      ...(ramUnavailable ? { ramUnavailable } : {}),
      ...(ramOutsideBudget.length ? { ramOutsideBudget } : {}),
      ...(versionUnavailable ? { versionUnavailable, versionAsked: versionLabel(wanted, wanted.color) } : {}),
      ...(soldOutsideBudget ? { soldOutsideBudget } : {}),
      ...(modelUnavailable ? { modelUnavailable, modelAsked } : {}),
      ...(fitting.length ? { versionsInBudget: fitting } : {}),
      ...(soldOutVersions.length ? { soldOutVersions } : {}),
      cards: products.map((product) => toProductCard(product)),
    };
  },

  async get_product_details(args = {}) {
    // Gemini sometimes sends "iPhone 16 Pro Max 512GB" as the name. Capacity and colour live
    // on the variants, so look up the base model and return its current versions.
    const name = baseModelName(args.name);
    let product;
    let others = [];
    if (args.productId) product = await productRepository.findById(args.productId);
    else if (name) {
      const matches = await findProductsByName(name, 0);
      const version = wantedVersion(args, args.name);
      ({ product, others } = pickPhone(name, matches, (item) => Boolean(narrowToVersion(item, version))));
      // "iPhone 16" when only the iPhone 16 Pro Max is sold: another model, named so the answer can offer it.
      const similar = matches.filter((item) => item.status === 'active').slice(0, 3).map((item) => item.name);
      if (!product && args.exact && matches.length) return { found: false, ...(similar.length ? { similar } : {}) };
      product ||= matches.find((item) => !otherModel(name, item));
      if (!product && similar.length) {
        return {
          found: false,
          similar,
          note: `Cửa hàng không bán ${args.name}; mẫu cùng dòng đang bán: ${similar.join(', ')}. Không dùng giá hay cấu hình của mẫu khác cho ${args.name}.`,
          orderRequest: await orderRequestFor(args.name),
        };
      }
    }
    if (!product || product.status !== 'active') {
      return { found: false, ...(args.name ? { orderRequest: await orderRequestFor(args.name) } : {}) };
    }
    const [names, reviews] = await Promise.all([brandNameMap(), reviewsOf({ productId: product.id })]);
    // The version named in the question ("512GB", "màu đen"): its own price and stock, next to the list
    // of every version.
    const wanted = wantedVersion(args, args.name);
    const asked = narrowToVersion(product, wanted);
    // RAM too: "realme GT 7 Pro 16GB" is carded at the 16GB's price and stock (it showed every version's stock).
    const versionAsked = [wanted.ram && `RAM ${wanted.ram}GB`, wanted.storage, wanted.color].filter(Boolean).join(' ');
    return {
      found: true,
      product: {
        ...productSummary(product, names),
        ...(versionAsked && asked?.version ? { askedVersion: {
          label: asked.version,
          price: asked.price,
          priceFrom: new Set(asked.versionVariants.map((variant) => variant.price)).size > 1,
          stock: asked.stock,
          inStock: asked.stock > 0,
        } } : {}),
        ...(versionAsked && !asked ? { versionUnavailable: versionAsked } : {}),
        description: String(product.description || '').slice(0, 600),
        specifications: product.specifications || {},
        ...(reviews.length ? { reviews } : {}),
      },
      // "Redmi Note 15 Pro" is also sold as a 5G phone, at another price: both are told to the customer.
      ...(others.length ? { alsoSold: others.slice(0, 2).map((item) => {
        const { id, name: itemName, price, priceFrom, inStock, stock } = productSummary(item, names);
        return { id, name: itemName, price, priceFrom, inStock, stock };
      }) } : {}),
      // The card carries the price of the version asked for.
      cards: [toProductCard(asked && versionAsked ? asked : product)],
    };
  },

  async compare_products(args = {}) {
    const names = Array.isArray(args.names) ? args.names.slice(0, 3) : [];
    const brandNames = await brandNameMap();
    const found = [];
    const missing = [];
    const similar = [];
    for (const name of names) {
      const model = baseModelName(name) || name;
      const matches = await findProductsByName(model, 0);
      const wanted = wantedVersion({}, name);
      const product = pickPhone(model, matches, (item) => Boolean(narrowToVersion(item, wanted))).product
        || matches.find((item) => !otherModel(model, item));
      if (!product) {
        missing.push(name);
        similar.push(...matches.slice(0, 2).map((item) => item.name).filter((item) => !similar.includes(item)));
        continue;
      }
      // Each phone is compared at the version named ("iPhone 16 Pro Max 512GB" at the 512GB price), so two
      // versions of one phone ("256GB và 512GB") are compared with each other instead of being one phone.
      const narrowed = narrowToVersion(product, wanted);
      const item = narrowed || product;
      const key = `${product.id}|${item.version || ''}`;
      if (found.some((entry) => entry.key === key)) continue;
      const versionUnavailable = narrowed ? '' : versionLabel(wanted, wanted.color);
      found.push({ key, item, askedAs: String(name), versionUnavailable });
    }
    return {
      // askedAs keeps the customer's words; price, stock and variants are those of the version named.
      products: found.map(({ item, askedAs, versionUnavailable }) => ({
        ...productSummary(item, brandNames),
        askedAs,
        ...(versionUnavailable ? { versionUnavailable } : {}),
      })),
      missing,
      ...(similar.length ? { similar } : {}),
      ...(missing.length ? { orderRequest: await orderRequestFor(missing[0]) } : {}),
      cards: found.filter(({ item }, index) => found.findIndex((entry) => entry.item.id === item.id) === index)
        .map(({ item }) => toProductCard(item)),
    };
  },

  async search_accessories(args = {}) {
    const budget = normalizePriceArgs(args);
    // "Cáp sạc" is a cable: its own type decides, not the "Sạc" category.
    const ownType = ACCESSORY_NAME_TYPES.exec(accessoryText(args.keyword))?.[0];
    const [categoryIds, brandNames] = await Promise.all([matchingCategoryIds(ownType || args.keyword), brandNameMap()]);
    const keyword = accessoryText(args.keyword);
    const feature = NOISE_FEATURES.find((item) => item.in(keyword));
    let words = accessoryWords(feature ? keyword.replace(CALL_NOISE, ' ').replace(ACTIVE_NOISE, ' ') : keyword);
    const nameType = categoryIds.length ? null : ownType;
    const everything = /\bphu kien\b/.test(accessoryText(args.keyword)) && !words.length;
    const sort = { price_asc: { price: 1 }, price_desc: { price: -1 } }[args.sortBy] || { sold: -1 };
    // A keyword naming an accessory type searches that category only; otherwise name and description.
    const sold = (await accessoryRepository.findAll(
      { status: 'active', ...(categoryIds.length && !everything ? { categoryId: { $in: categoryIds } } : {}) },
      { sort },
    )).filter((item) => !nameType || accessoryText(item.name).startsWith(nameType));
    const recorded = feature ? sold.filter((item) => recordsNoise(item, feature)) : [];
    let ofType = recorded.length ? recorded : sold;
    const scoreAll = () => ofType.map((item) => {
      const own = new Set(accessoryText(`${item.name} ${brandNames[item.brandId] || ''} ${categoryIds.length ? '' : item.description || ''}`).split(' '));
      return { item, score: words.filter((word) => own.has(word)).length };
    });
    const allWords = (list) => list.filter(({ score }) => score === words.length).map(({ item }) => item);
    let scored = scoreAll();
    let named = allWords(scored);
    // "WH-CH520 có chống ồn không?": sold, but not recorded as noise cancelling. It is shown and said so, not replaced
    // by another pair.
    if (feature && words.length && recorded.length && !named.length) {
      ofType = sold;
      const all = scoreAll();
      if (allWords(all).length) [scored, named] = [all, allWords(all)];
      else ofType = recorded;
    }
    const featureRecorded = recorded.length > 0 && ofType === recorded;
    // "Củ sạc cho iPhone 17": no charger is called that, the phone is the one to charge. On 29/12/2026 the customer was
    // told there was no such charger. The phone's own brand comes first; which phones an accessory fits is not recorded.
    let forDevice;
    const device = !named.length && ofType.length && (categoryIds.length || nameType) ? modelIn(keyword) : undefined;
    if (device) {
      words = accessoryWords(withoutModel(keyword));
      scored = scoreAll();
      named = allWords(scored);
      if (named.length) {
        forDevice = device;
        const ownBrand = (item) => plain(brandNames[item.brandId]) === makerOfModel(device);
        named = [...named.filter(ownBrand), ...named.filter((item) => !ownBrand(item))];
      }
    }
    const best = Math.max(0, ...scored.map(({ score }) => score));
    // Nothing is called that: the closest names of the type, and the answer says they are something else.
    const closest = categoryIds.length ? scored.filter(({ score }) => score === best).map(({ item }) => item) : [];
    const matched = named.length > 0;
    const accessories = (matched ? named : closest).filter((item) => inBudget(item.price, budget)).slice(0, MAX_RESULTS);
    const outOfBudget = matched && !accessories.length;
    const shown = outOfBudget
      ? [...named].sort((a, b) => budgetDistance(a.price, budget) - budgetDistance(b.price, budget)).slice(0, 3) : accessories;
    const notes = [
      feature && featureRecorded && `Các phụ kiện này có ghi thông tin ${feature.label}. Phụ kiện khác cửa hàng chưa ghi thông tin này, không được nói là không có.`,
      feature && !featureRecorded && `Cửa hàng chưa ghi thông tin ${feature.label} cho các phụ kiện này: nói rõ điều đó, không khẳng định là có hay không có.`,
      forDevice && `"${forDevice}" là máy khách cần dùng, không phải tên phụ kiện. Cửa hàng chưa ghi danh sách máy tương thích: nói rõ điều đó, `
        + 'chỉ nêu cổng và công suất có trong tên hoặc thông số; phụ kiện cùng hãng với máy đứng trước.',
      !matched && (best > 0
        ? `Các phụ kiện này chỉ khớp một phần với "${args.keyword || ''}". Giới thiệu chúng theo tên và giá, nói phần nào chưa có thông tin.`
        : `Cửa hàng không có phụ kiện nào tên "${args.keyword || ''}". Nói rõ điều đó; các phụ kiện trong kết quả (nếu có) chỉ là cùng loại.`),
      outOfBudget && 'Cửa hàng có bán các phụ kiện này nhưng giá nằm ngoài mức khách nói. Báo đúng giá đang bán.',
    ].filter(Boolean);
    return {
      criteria: budget,
      ...(feature ? { feature: feature.label, featureRecorded } : {}),
      ...(forDevice ? { forDevice } : {}),
      accessories: shown.map((item) => ({
        id: item.id,
        name: item.name,
        price: item.price,
        inStock: item.stock > 0,
        stock: item.stock,
        specifications: shortSpecs(item.specifications),
        // The WH-CH520 cancels noise on calls only: said beside "chưa ghi chống ồn chủ động".
        ...(feature && !featureRecorded ? { recordsInstead: NOISE_FEATURES.find((other) => other !== feature && recordsNoise(item, other))?.label } : {}),
        url: `/accessories/${item.id}`,
      })),
      ...(matched ? {} : { matched }),
      ...(outOfBudget ? { outOfBudget } : {}),
      ...(notes.length ? { note: notes.join(' ') } : {}),
      cards: shown.map((item) => toProductCard(item, 'accessory')),
    };
  },

  async lookup_order(args = {}, context = {}) {
    // A logged-in customer asking about an order without a phone number means their own order
    // (14/12/2026 the model called lookup_order with an empty phone): answer from their account.
    if (context.user?.id && !String(args.phone || '').trim()) {
      return handlers.get_my_orders(args.orderNumber ? { orderNumber: args.orderNumber } : {}, context);
    }
    const bucket = await consumeRateLimit({
      key: `order-lookup-chat:${context.clientKey || 'unknown'}`,
      windowMs: ORDER_LOOKUP_WINDOW_MS,
      max: ORDER_LOOKUP_MAX,
    });
    if (!bucket.allowed) {
      return {
        found: false,
        limited: true,
        message: 'Bạn đã tra cứu đơn hàng quá nhiều lần. Vui lòng thử lại sau 15 phút.',
      };
    }
    try {
      const order = await orderService.lookup(String(args.orderNumber || '').trim(), args.phone);
      return {
        found: true,
        order: {
          orderNumber: order.orderNumber,
          status: ORDER_STATUS_LABELS[order.status] || order.status,
          createdAt: order.createdAt,
          total: order.total,
          items: order.items.map((item) => `${item.name} x${item.quantity}`),
          shippingProvider: order.shippingProvider,
          trackingNumber: order.trackingNumber || '',
          estimatedDelivery: order.estimatedDelivery,
        },
      };
    } catch (error) {
      return { found: false, message: error.message };
    }
  },

  // Only ever reads the orders of the account that is chatting (context.user comes from the JWT),
  // so the model cannot ask for someone else's orders.
  async get_my_orders(args = {}, context = {}) {
    const { user } = context;
    if (!user?.id) {
      return {
        loggedIn: false,
        message: 'Khách chưa đăng nhập. Mời khách đăng nhập để xem đơn của mình, hoặc gửi mã đơn kèm số điện thoại người nhận.',
      };
    }
    const orderNumber = String(args.orderNumber || '').trim().toUpperCase();
    const status = ORDER_STATUS_LABELS[args.status] ? args.status : '';
    const orders = (await orderService.myOrders(user.id))
      .filter((order) => (!orderNumber || order.orderNumber === orderNumber) && (!status || order.status === status));
    // Latest return/exchange request per order, so "đơn đổi trả của tôi tới đâu rồi" can be answered.
    const latestReturn = new Map();
    (await returnRequestRepository.listForUser(user.id))
      .forEach((request) => { if (!latestReturn.has(request.orderId)) latestReturn.set(request.orderId, request); });
    return {
      loggedIn: true,
      totalOrders: orders.length,
      orders: orders.slice(0, MY_ORDERS_LIMIT).map((order) => ({
        orderNumber: order.orderNumber,
        status: ORDER_STATUS_LABELS[order.status] || order.status,
        paymentMethod: order.paymentMethod === 'bank' ? 'Chuyển khoản' : 'Thanh toán khi nhận hàng',
        paymentStatus: PAYMENT_STATUS_LABELS[order.paymentStatus] || order.paymentStatus,
        createdAt: order.createdAt,
        total: order.total,
        items: (order.items || []).map((item) => `${item.name} x${item.quantity}`),
        shippingProvider: order.shippingProvider,
        trackingNumber: order.trackingNumber || '',
        estimatedDelivery: order.estimatedDelivery,
        url: '/account?tab=orders',
        ...returnInfo(order, latestReturn.get(order.id)),
      })),
    };
  },

  async quote_shipping(args = {}, context = {}) {
    const clean = (value) => String(value || '').trim().slice(0, 100);
    let ward = clean(args.ward);
    let province = clean(args.province);
    let usedSavedAddress = false;
    if ((!ward || !province) && context.user?.id) {
      const account = await userRepository.findById(context.user.id);
      const saved = savedAddressesOf(account || {}).find((address) => address.isDefault);
      if (saved?.ward && saved?.province) {
        ({ ward, province } = saved);
        usedSavedAddress = true;
      }
    }
    const settings = await shippingService.settings();
    const rules = {
      freeShippingRadiusKm: settings.freeShippingRadiusKm,
      feeOutsideRadius: settings.provinceShippingFee,
      freeShippingThreshold: settings.freeShippingThreshold,
    };
    if (!ward || !province) {
      return { quoted: false, needsAddress: true, rules, message: 'Cần phường/xã và tỉnh/thành của địa chỉ nhận để tính phí.' };
    }
    try {
      const quote = await shippingService.quote({ ward, province }, Number(args.subtotal) || 0);
      return {
        quoted: true,
        address: { ward, province },
        usedSavedAddress,
        fee: quote.fee,
        estimatedDays: quote.days,
        inFreeZone: quote.inZone,
        distanceKm: quote.distanceKm,
        rules,
      };
    } catch (error) {
      return { quoted: false, rules, message: error.message };
    }
  },

  async list_promotions(args = {}) {
    if (args.code) {
      try {
        const voucher = await voucherService.validate(args.code, Number(args.subtotal) || Number.MAX_SAFE_INTEGER);
        const discount = args.subtotal && voucher.type !== 'shipping'
          ? orderService.calculateDiscount(voucher, Number(args.subtotal), 0) : null;
        return { valid: true, voucher: publicVoucher(voucher), discount, ...(discount ? { remaining: Number(args.subtotal) - discount } : {}) };
      } catch (error) {
        return { valid: false, message: error.message };
      }
    }
    // Same Vietnam-calendar-day window that checkout uses (voucherRepository.reserve).
    const dayStart = vietnamDayStart(new Date());
    const vouchers = await voucherRepository.findAll(
      {
        active: true,
        assignedUserId: null,
        startDate: { $lt: new Date(dayStart.getTime() + DAY_MS) },
        endDate: { $gte: dayStart },
      },
      // Codes seeded in the same millisecond came back in a different order from one run to the next.
      { sort: { createdAt: -1, _id: 1 }, limit: 10 },
    );
    const usable = vouchers.filter((voucher) => !voucher.quantity || voucher.used < voucher.quantity);
    const subtotal = Number(args.subtotal) || 0;
    if (!subtotal) return { vouchers: usable.map(publicVoucher) };
    // "Đơn 12 triệu dùng mã nào lợi nhất?": the discounts are worked out as checkout does. On 25/12/2026 Gemini called
    // TECH10 (1.000.000đ) the best code while another, without a cap, gave 1.200.000đ.
    const priced = usable.map((voucher) => {
      const fits = subtotal >= (voucher.minOrder || 0);
      const discount = fits ? orderService.calculateDiscount(voucher, subtotal, 0) : 0;
      return { ...publicVoucher(voucher), usable: fits, ...(voucher.type === 'shipping' ? {} : { discount, ...(discount ? { remaining: subtotal - discount } : {}) }) };
    }).sort((a, b) => (b.discount || 0) - (a.discount || 0));
    return {
      subtotal,
      vouchers: priced,
      ...(priced[0]?.discount ? { best: { code: priced[0].code, discount: priced[0].discount, remaining: priced[0].remaining } } : {}),
      note: 'discount là số tiền giảm đã tính cho đơn này, remaining là số còn phải trả (chưa tính phí giao hàng); best là mã giảm nhiều nhất. Dùng đúng các số này, không tự tính lại.',
    };
  },

  async get_store_overview() {
    const active = { status: 'active' };
    const [phones, accessories, names, categories, reviews] = await Promise.all([
      productRepository.findAll(active), accessoryRepository.findAll(active), brandNameMap(), categoryRepository.findAll({}),
      reviewsOf({ productId: 'general', accessoryId: null }),
    ]);
    const count = (items, nameOf) => Object.entries(items.reduce((all, item) => {
      const name = nameOf(item);
      return name ? { ...all, [name]: (all[name] || 0) + 1 } : all;
    }, {})).sort((a, b) => b[1] - a[1]).map(([name, total]) => ({ name, total }));
    const prices = (items) => (items.length ? { min: Math.min(...items.map(({ price }) => price)), max: Math.max(...items.map(({ price }) => price)) } : null);
    const categoryNames = Object.fromEntries(categories.map((category) => [category.id, category.name]));
    return {
      phones: { total: phones.length, brands: count(phones, (item) => names[item.brandId]), priceRange: prices(phones) },
      accessories: {
        total: accessories.length, types: count(accessories, (item) => categoryNames[item.categoryId]),
        brands: count(accessories, (item) => names[item.brandId]), priceRange: prices(accessories),
      },
      ...(reviews.length ? { storeReviews: reviews } : {}),
    };
  },

  async search_store_policies(args = {}) {
    const [articles, settings] = await Promise.all([
      knowledgeArticleRepository.search(args.query, { limit: 3 }),
      settingRepository.findAll({ group: 'general' }),
    ]);
    return {
      note: 'Chỉ trả lời điều có ghi trong articles. Điều khách hỏi không được ghi (ví dụ quà tặng, dịch vụ khác) '
        + 'thì nói cửa hàng chưa có thông tin và mời gọi hotline; không khẳng định là có hay không có.',
      articles: articles.map((article) => ({ title: article.title, content: article.content })),
      store: Object.fromEntries(settings.map((setting) => [setting.key, setting.value])),
    };
  },
};

function publicVoucher(voucher) {
  return {
    code: voucher.code,
    type: voucher.type,
    value: voucher.value,
    minOrder: voucher.minOrder,
    maxDiscount: voucher.maxDiscount,
    endDate: voucher.endDate,
  };
}

const execute = async (name, args = {}, context = {}) => {
  const handler = handlers[name];
  if (!handler) return { ok: false, result: { error: `Công cụ ${name} không tồn tại` }, cards: [] };
  try {
    const { cards = [], ...result } = await handler(args || {}, context);
    return { ok: true, result, cards };
  } catch (error) {
    return { ok: false, result: { error: error.message }, cards: [] };
  }
};

module.exports = { declarations, execute, handlers, cardsForVersion, phoneTrait, ORDER_STATUS_LABELS };
