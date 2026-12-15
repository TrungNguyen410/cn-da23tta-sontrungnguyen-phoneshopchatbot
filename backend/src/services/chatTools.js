const accessoryRepository = require('../repositories/accessoryRepository');
const brandRepository = require('../repositories/brandRepository');
const categoryRepository = require('../repositories/categoryRepository');
const knowledgeArticleRepository = require('../repositories/knowledgeArticleRepository');
const productRepository = require('../repositories/productRepository');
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
const { NEEDS, rankByNeed } = require('../utils/needs');
const { buildRegex } = require('../utils/query');
const { normalizeVi } = require('../utils/vietnamese');
const { variantLabel } = require('../utils/productVariants');
const { RETURN_STATUS_LABELS, returnDeadlines } = require('../utils/returnPolicy');
const returnRequestRepository = require('../repositories/returnRequestRepository');

// How the order reaches the customer: delivery, or pickup at the store with the hold deadline.
const fulfillmentInfo = (order) => (order.fulfillmentMethod === 'pickup'
  ? {
    fulfillment: 'Nhận tại cửa hàng',
    pickupStore: order.pickupStore?.address || '',
    pickupDeadline: order.pickupDeadline || null,
  }
  : { fulfillment: 'Giao tận nơi' });

const MAX_RESULTS = 5;
// Same budget as GET /api/orders/lookup so the chatbot cannot be used to guess orders faster.
const ORDER_LOOKUP_WINDOW_MS = 15 * 60 * 1000;
const ORDER_LOOKUP_MAX = 10;
const ORDER_STATUS_LABELS = {
  pending: 'Chờ xác nhận',
  confirmed: 'Đã xác nhận',
  shipping: 'Đang giao hàng',
  ready_for_pickup: 'Chờ nhận tại cửa hàng',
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
        minPrice: { type: 'number', description: 'Giá thấp nhất, số tiền đầy đủ bằng đồng, ví dụ 20000000 cho 20 triệu' },
        maxPrice: { type: 'number', description: 'Giá cao nhất, số tiền đầy đủ bằng đồng, ví dụ 25000000 cho 25 triệu' },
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
    description: 'Lấy thông số chi tiết, giá, tồn kho của một điện thoại theo tên hoặc mã sản phẩm.',
    parameters: {
      type: 'object',
      properties: {
        productId: { type: 'string' },
        name: { type: 'string' },
      },
    },
  },
  {
    name: 'compare_products',
    description: 'So sánh thông số 2-3 điện thoại theo tên. Dùng khi khách muốn so sánh máy.',
    parameters: {
      type: 'object',
      properties: {
        names: { type: 'array', items: { type: 'string' }, description: 'Tên các máy cần so sánh' },
      },
      required: ['names'],
    },
  },
  {
    name: 'search_accessories',
    description: 'Tìm phụ kiện (ốp lưng, sạc, tai nghe, cáp, sạc dự phòng) đang bán.',
    parameters: {
      type: 'object',
      properties: {
        keyword: { type: 'string' },
        minPrice: { type: 'number', description: 'Giá thấp nhất, số tiền đầy đủ bằng đồng' },
        maxPrice: { type: 'number', description: 'Giá cao nhất, số tiền đầy đủ bằng đồng' },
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
        subtotal: { type: 'number' },
      },
    },
  },
  {
    name: 'search_store_policies',
    description: 'Tra cứu chính sách cửa hàng: bảo hành, đổi trả, giao hàng, thanh toán, trả góp, địa chỉ, hotline, giờ mở cửa.',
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
  priceFrom: Array.isArray(product.variants) && product.variants.length > 1,
  variants: (product.variants || []).map((variant) => ({
    label: variantLabel(variant),
    price: variant.price,
    oldPrice: variant.oldPrice || 0,
    inStock: variant.stock > 0,
  })),
  url: `/products/${product.id}`,
});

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
    { status: 'active', ...keywordFilter(query, ['name']) },
    { sort: { sold: -1 }, limit },
  );
  const exact = await search(name);
  if (exact.length) return exact;

  const brandWords = new Set((await brandRepository.findAll({})).map((brand) => plain(brand.name)));
  const withoutBrand = String(name || '').split(/\s+/).filter((word) => !brandWords.has(plain(word))).join(' ');
  return withoutBrand && withoutBrand !== String(name).trim() ? search(withoutBrand) : [];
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

const handlers = {
  async search_products(args = {}) {
    const budget = normalizePriceArgs(args);
    const need = NEEDS.includes(args.need) ? args.need : null;
    const criteria = { ...budget, ...(args.brand ? { brand: args.brand } : {}), ...(need ? { need } : {}) };
    const brandIds = await findBrandIds(args.brand);
    if (brandIds && !brandIds.length) {
      return { products: [], criteria, note: `Cửa hàng chưa kinh doanh hãng ${args.brand}`, cards: [] };
    }
    // Last check before answering: whatever the query returned, only products matching the budget and brand are kept.
    const matches = (product) => inBudget(product.price, budget) && (!brandIds || brandIds.includes(product.brandId));

    const base = {
      status: 'active',
      ...priceFilter(budget),
      ...(brandIds ? { brandId: { $in: brandIds } } : {}),
    };
    const sort = SORTS[args.sortBy] || { sold: -1 };
    // With a need every matching phone is ranked by its specs; without a brand every match is read so
    // the list can show several brands. Otherwise the best sellers come first.
    const limit = need || !brandIds ? 0 : MAX_RESULTS;
    let products = (await productRepository.findAll(
      { ...base, ...keywordFilter(args.keyword, ['name', 'chip', 'description', 'camera', 'battery', 'ram', 'storage']) },
      { sort, limit },
    )).filter(matches);
    let note = '';
    let outOfBudget = false;
    // "16 pro max gia bao" matches nothing as a whole: retry with fewer trailing words, so the
    // model name at the start of the question still finds the phone ("16 pro max").
    const keywordWords = String(args.keyword || '').trim().split(/\s+/).filter((word) => word.length > 1);
    for (let size = keywordWords.length - 1; !products.length && size >= 1; size -= 1) {
      const prefix = keywordWords.slice(0, size);
      // A single word must look like a model name (contain a digit), or anything would match.
      if (size === 1 && !/\d/.test(prefix[0])) break;
      products = (await productRepository.findAll(
        { ...base, ...keywordFilter(prefix.join(' '), ['name']) },
        { sort, limit },
      )).filter(matches);
    }
    if (!products.length && args.keyword) {
      products = (await productRepository.findAll(base, { sort, limit })).filter(matches);
      if (products.length) note = 'Không có máy khớp từ khóa, đây là các máy phù hợp tiêu chí giá/hãng.';
    }
    // Nothing in the budget: offer the phones priced closest to the asked range, never simply the cheapest ones.
    if (!products.length && (budget.minPrice || budget.maxPrice)) {
      const { price, ...withoutPrice } = base;
      const candidates = await productRepository.findAll(withoutPrice, { sort: { sold: -1 } });
      products = candidates
        .map((product, index) => ({ product, index, distance: budgetDistance(product.price, budget) }))
        .sort((a, b) => a.distance - b.distance || a.index - b.index)
        .slice(0, 3)
        .map(({ product }) => product);
      if (products.length) {
        outOfBudget = true;
        note = 'Không có máy trong tầm giá khách yêu cầu. Đây là các máy có giá gần nhất — hãy nói rõ với khách là ngoài ngân sách.';
      }
    }
    if (need && !outOfBudget) products = rankByNeed(products, need).slice(0, MAX_RESULTS);
    // Price or rating order stays exact; only a best-seller list is spread across brands.
    else if (!brandIds && !outOfBudget && !['price_asc', 'price_desc', 'rating'].includes(args.sortBy)) {
      products = spreadBrands(products, MAX_RESULTS);
    } else products = products.slice(0, MAX_RESULTS);
    const names = await brandNameMap();
    return {
      products: products.map((product) => productSummary(product, names)),
      criteria,
      ...(note ? { note } : {}),
      ...(outOfBudget ? { outOfBudget } : {}),
      cards: products.map((product) => toProductCard(product)),
    };
  },

  async get_product_details(args = {}) {
    const product = args.productId
      ? await productRepository.findById(args.productId)
      : (await findProductsByName(args.name))[0];
    if (!product || product.status !== 'active') return { found: false };
    const names = await brandNameMap();
    return {
      found: true,
      product: {
        ...productSummary(product, names),
        description: String(product.description || '').slice(0, 600),
        specifications: product.specifications || {},
      },
      cards: [toProductCard(product)],
    };
  },

  async compare_products(args = {}) {
    const names = Array.isArray(args.names) ? args.names.slice(0, 3) : [];
    const brandNames = await brandNameMap();
    const found = [];
    const missing = [];
    for (const name of names) {
      const [product] = await findProductsByName(name);
      if (product && !found.some((item) => item.id === product.id)) found.push(product);
      else if (!product) missing.push(name);
    }
    return {
      products: found.map((product) => productSummary(product, brandNames)),
      missing,
      cards: found.map((product) => toProductCard(product)),
    };
  },

  async search_accessories(args = {}) {
    const budget = normalizePriceArgs(args);
    const textFilter = keywordFilter(args.keyword, ['name', 'description']);
    const categoryIds = await matchingCategoryIds(args.keyword);
    // A keyword naming an accessory type searches that category only; otherwise name and description.
    const alternatives = categoryIds.length
      ? [{ categoryId: { $in: categoryIds } }]
      : [...(Object.keys(textFilter).length ? [textFilter] : [])];
    const accessories = (await accessoryRepository.findAll(
      {
        status: 'active',
        ...priceFilter(budget),
        ...(alternatives.length ? { $or: alternatives } : {}),
      },
      { sort: { sold: -1 }, limit: MAX_RESULTS },
    )).filter((item) => inBudget(item.price, budget));
    return {
      criteria: budget,
      accessories: accessories.map((item) => ({
        id: item.id,
        name: item.name,
        price: item.price,
        inStock: item.stock > 0,
        url: `/accessories/${item.id}`,
      })),
      cards: accessories.map((item) => toProductCard(item, 'accessory')),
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
          ...fulfillmentInfo(order),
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
        ...fulfillmentInfo(order),
        ...(order.invoice?.requested ? {
          companyInvoice: order.invoice.status === 'issued'
            ? `Đã xuất hóa đơn số ${order.invoice.number}, gửi tới ${order.invoice.email}`
            : 'Đã yêu cầu, cửa hàng xuất hóa đơn sau khi đơn được thanh toán',
        } : {}),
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
        return { valid: true, voucher: publicVoucher(voucher) };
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
      { sort: { createdAt: -1 }, limit: 10 },
    );
    return {
      vouchers: vouchers
        .filter((voucher) => !voucher.quantity || voucher.used < voucher.quantity)
        .map(publicVoucher),
    };
  },

  async search_store_policies(args = {}) {
    const [articles, settings] = await Promise.all([
      knowledgeArticleRepository.search(args.query, { limit: 3 }),
      settingRepository.findAll({ group: 'general' }),
    ]);
    return {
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

module.exports = { declarations, execute, handlers, ORDER_STATUS_LABELS };
