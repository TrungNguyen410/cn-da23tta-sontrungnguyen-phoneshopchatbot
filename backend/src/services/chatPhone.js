const { normalizeVi } = require('../utils/vietnamese');
const { findModels, nameWithVersion } = require('./chatModels');

// "1 TB", "512 GB" → "1tb", "512gb"; "12/256", "12GB/256GB" → "12gb 256gb" (RAM, then storage). On 24/12/2026
// "Điện thoại 1 TB dưới 30 triệu" lost the lone "1" and offered phones whose 1TB costs 35 triệu.
const joinUnits = value => String(value)
  .replace(/\b(\d{1,2})\s*(?:gb)?\s*\/\s*(\d{2,4})\s*(gb|tb)?\b/gi, (all, ram, rom, unit) => (Number(ram) <= 24
    && (unit || [32, 64, 128, 256, 512].includes(Number(rom))) ? `${ram}gb ${rom}${(unit || 'gb').toLowerCase()}` : all))
  .replace(/(\d)\s+(gb|tb)\b/gi, '$1$2');
const clean = value => joinUnits(normalizeVi(value)).replace(/[^a-z0-9]+/g, ' ').trim();
const storageOf = text => text.match(/\b(?:\d{2,4}\s*gb|\d+\s*tb)\b/g)
  ?.find(value => /tb/.test(value) || parseInt(value, 10) >= 32)?.replace(/\s/g, '').toUpperCase();
// "256GB đến 1TB", "từ 512GB tới 1TB": every capacity between the two, both included (on 24/12/2026 only the first
// was listed). prepare() has already read "đến" between two capacities as "tới".
const gbOf = size => parseInt(size, 10) * (/tb/i.test(size) ? 1024 : 1);
const storageRangeOf = text => {
  const found = text.match(/\b(\d+ ?(?:gb|tb)) toi (\d+ ?(?:gb|tb))\b/);
  return found ? [found[1], found[2]].map(size => size.replace(/\s/g, '').toUpperCase()).sort((a, b) => gbOf(a) - gbOf(b)) : undefined;
};
const inStorageRange = (variant, range) => !range || (gbOf(variant.storage) >= gbOf(range[0]) && gbOf(variant.storage) <= gbOf(range[1]));
const COLOR_NAMES = '(?:titan )?(?:xanh duong|xanh la|xanh|den|trang bac|trang|tu nhien|sa mac|hong|vang|bac|xam|cam|tim|do)';
const COLOR = new RegExp(`\\b(mau |ban |titan |^)(${COLOR_NAMES})\\b`, 'g');
// Colours as the customer wrote them, for answers: "tim" → "tím", "titan sa mac" → "titan sa mạc".
const COLOR_WORDS = {
  'xanh duong': 'xanh dương', 'xanh la': 'xanh lá', xanh: 'xanh', den: 'đen', 'trang bac': 'trắng bạc', trang: 'trắng',
  'tu nhien': 'tự nhiên', 'sa mac': 'sa mạc', hong: 'hồng', vang: 'vàng', bac: 'bạc', xam: 'xám', cam: 'cam', tim: 'tím', do: 'đỏ',
};
const colorWords = (color) => {
  const base = String(color || '').replace(/^titan /, '');
  return (base === color ? '' : 'titan ') + (COLOR_WORDS[base] || base);
};
// Without "màu", a colour word before an amount is another word: "đến 20 triệu" (den), not "đen". Before a capacity
// it is a colour: "iPhone 15 hồng 128GB" (on 24/12/2026 the colour was dropped there and every 128GB colour listed).
const AMOUNT_NEXT = /^ ?\d+(?:[.,]\d+)?(?![\d.,]| ?(?:gb|tb)\b)/;
// "đỏ" and "cam" lose their accents to "do" and "cam", which are also everyday words ("do you have",
// "cảm ơn"). At the start of a question they count as a colour only after "màu", "bản" or "titan".
// start: false reads a whole question, where a first word is rarely a colour ("Tìm điện thoại…" is not "tím",
// "Vâng" not "vàng", "Đến 20 triệu" not "đen"): there only a colour after "màu", "bản" or "titan" counts.
const colorOf = (text, { strict = true, start = true } = {}) => [...text.matchAll(COLOR)]
  .find((match) => {
    const [found, prefix, color] = match;
    if (prefix) return true;
    return start && !AMOUNT_NEXT.test(text.slice(match.index + found.length)) && (!strict || !/^(?:do|cam)$/.test(color));
  })?.[2];
// A follow-up that is only a colour: "còn hồng không?", "màu đen thì sao", "lấy trắng nhé".
// "còn hong" alone stays "còn không?" (southern "hông" written without accents).
const FOLLOW_COLOR = new RegExp(`^(?:con |co |lay |chon |the |vay )?(?:mau |ban |titan )?(${COLOR_NAMES})`
  + '(?: (?:thi sao|con khong|con ko|khong|ko|k|nua|a|nhe|nha|duoc khong|thi))*$');
// "còn mấy máy", "số lượng": the customer wants the number in stock, not only "còn hàng".
// "Còn máy nào pin trâu không?" asks for other phones, not a count (on 24/12/2026 it asked which phone was meant).
const COUNT = /\b(may may|bao nhieu may|con may(?! (?:nao|khac|gi)\b)|con bao nhieu|so luong|may cai|may chiec|bao nhieu cai|bao nhieu chiec)\b/;
const ASKS_STOCK = /^con (?:khong|ko|k|hong)$|\bcon (?:khong|ko|k|hong)$/;
const money = n => Number(n).toLocaleString('vi-VN') + 'đ';
// Where the model is and what the shop calls it: see chatModels.
const modelFound = value => findModels(value)[0];
// "256GB đến 1TB" is a range of capacities, not a black 1TB.
// "S26+" and "Note 14 Pro+" are Plus models; "17prm", "17promax" are typed without spaces.
const prepare = normalized => clean(String(normalized).replace(/(\d) ?[-–] ?(?=\d+(?:[.,]\d+)? ?(?:tr|trieu|cu)\b)/gi, '$1 den ').replace(/\b(pro|s\d{2})\+/gi, '$1 plus')).replace(/\bsam sung\b/g, 'samsung')
  .replace(/(\d)(?=(?:prm|pro|promax)\b)/g, '$1 ').replace(/\b(?:prm|promax)\b/g, 'pro max')
  .replace(/\b(iphone|pixel|xiaomi)(?=\d)/g, '$1 ').replace(/\b(\d+(?:gb|tb)) den (?=\d+(?:gb|tb)\b)/g, '$1 toi ');
// "iPhone 16 Pro Max", "S25 Ultra": the model a text names, wherever it stands ("do you have the s25 ultra").
const modelIn = normalized => modelFound(prepare(normalized))?.name;
const modelsIn = normalized => findModels(prepare(normalized));
const namesModel = normalized => Boolean(modelIn(normalized));
// The words of a question without the model it names, for the rest of its search words.
const withoutModel = normalized => {
  const value = prepare(normalized);
  const found = modelFound(value)?.text;
  return found ? value.replace(found, ' ').replace(/\s+/g, ' ').trim() : normalized;
};
// Words between a model and its colour: "iPhone 15 128GB hồng", "S25 Ultra bản 512GB đen".
const VERSION_WORDS = /^(?:\s*(?:phien ban|ban|[45]g|\d{1,4}\s*(?:gb|tb)))+\s*/;
// RAM written with a version: "12GB/256GB", "realme GT 7 Pro 16GB", "RAM 12GB" (no phone has storage under 32GB).
const ramOf = text => text.match(/\bram (\d{1,2}) ?gb\b/)?.[1]
  || [...text.matchAll(/\b(\d{1,2})gb\b/g)].map(match => match[1]).find(value => value >= 3 && value <= 24);
// The version a text names: "iPhone 16 Pro Max 512GB" → { storage: '512GB' }, "S25 Ultra màu đen" → { color: 'den' },
// "realme GT 7 Pro 12GB/256GB" → { ram: '12', storage: '256GB' }.
// whole: the text is a customer's whole question, not a name or a keyword (see colorOf's start).
const versionOf = (text, { whole = false } = {}) => {
  const value = prepare(text);
  const model = modelFound(value)?.text;
  const tail = model ? value.slice(value.indexOf(model) + model.length).trim().replace(VERSION_WORDS, '') : '';
  const color = colorOf(value, { start: !whole }) || (model ? colorOf(tail, { strict: false }) : undefined);
  return { storage: storageOf(value), color, ram: ramOf(value) };
};
// RAM in GB: "12GB" → 12; "12GB / 16GB" → 16, the most any version has; "Hãng không công bố" → 0.
const ramGb = value => Math.max(0, ...[...String(value || '').matchAll(/(\d+)\s*gb/gi)].map(match => Number(match[1])));
// The one test of a version used wherever versions are picked (search, budget, details, comparison, follow-ups):
// capacity, colour, RAM and a RAM minimum are checked on the same version. On 24/12/2026 "RAM 16GB từ 12 đến 13
// triệu" offered the realme GT 7 Pro, whose 16GB costs more: RAM was checked on every version, price on one.
// product gives the RAM of a phone whose versions do not list their own.
const fitsVersion = (variant, { storage, color, ram, minRam } = {}, product = {}) =>
  (!storage || clean(variant.storage).replace(/\s/g, '') === storage.toLowerCase())
  && (!color || (' ' + clean(variant.color) + ' ').includes(' ' + color + ' '))
  && (!ram || parseInt(variant.ram || product.ram, 10) === Number(ram))
  && (!minRam || ramGb(variant.ram || product.ram) >= minRam);
// The question without the words of the version read from it, so they are neither searched as words nor read as
// something else: "Titan Sa Mạc" lost its "mạc" (also "mắc", expensive) and "iPhone 15 hồng" its colour.
const withoutVersion = (text, { storage, color, ram } = {}) => {
  let value = String(text || '');
  if (storage) value = value.replace(new RegExp(`(?:\\b(?:phien ban|ban|dung luong|bo nho) )?\\b${storage.toLowerCase()}\\b`, 'g'), ' ');
  if (ram) value = value.replace(new RegExp(`\\b(?:ram )?${ram} ?gb(?: ram)?\\b`, 'g'), ' ');
  if (color) value = value.replace(new RegExp(`(?:\\b(?:mau|ban|phien ban) )?(?:\\btitan )?\\b${color}\\b`, 'g'), ' ');
  return value.replace(/\s+/g, ' ').trim();
};
// A card's phone at the version it was shown at: "Xiaomi 15 Ultra 1TB", "iPhone 16 Pro Max 512GB màu titan sa mac",
// "realme GT 7 Pro RAM 16GB" (a lone "16GB" reads as a capacity).
const shownName = phone => [phone.name,
  phone.version?.ram && (phone.version.storage ? `${phone.version.ram}GB` : `RAM ${phone.version.ram}GB`), phone.version?.storage,
  phone.version?.color && `màu ${phone.version.color}`].filter(Boolean).join(' ');

// The version a search was narrowed to ("Điện thoại 1TB dưới 30 triệu" → 1TB), in the form of get_product_details args.
const searchedVersion = args => {
  if (!args) return undefined;
  const named = versionOf([args.keyword, args.storage, args.color && `mau ${args.color}`].filter(Boolean).join(' '));
  const version = {
    ...(named.storage ? { storage: named.storage } : {}),
    ...(named.color ? { color: named.color } : {}),
    ...(named.ram && modelIn(String(args.keyword || '')) ? { ram: named.ram } : {}),
  };
  return Object.keys(version).length ? version : undefined;
};

// Use only the latest actual cards in this owner's history. An accessory or a missing
// phone supersedes the previous phone, and a policy answer does not.
function recentPhones(history) {
  const last = history.findLast(item => item.role === 'assistant' &&
    (item.products?.length || item.toolCalls?.some(call => call.name === 'get_product_details')));
  const call = last?.toolCalls?.find(call => call.name === 'get_product_details')?.args;
  let details = call;
  const phones = last?.products?.filter(card => card.type === 'product') || [];
  // A sold-out colour has no buy button. It is still a valid subject for a follow-up.
  if (!phones.length && call?.productId && call.name) phones.push({ id: call.productId, name: call.name });
  // One phone: a follow-up ("còn màu gì?", "màu đen còn mấy máy?") is about the version it was shown at. Cards carry
  // it since 24/12/2026, whoever answered (Gemini may look the phone up without the capacity it quotes); older cards
  // found by a search for a version take it from the search.
  if (phones.length === 1 && (!call?.productId || call.productId === phones[0].id)) {
    const shown = phones[0].version
      || (!call && searchedVersion(last.toolCalls?.findLast(item => item.name === 'search_products')?.args));
    if (shown) details = { ...call, productId: phones[0].id, name: phones[0].name, ...shown };
  }
  return { phones, details };
}

// A question about the specifications of a phone: "iPhone 15 pin bao nhiêu mAh?", "Pixel 9 Pro chip gì?", "camera bao
// nhiêu MP?", "màn hình mấy inch?", "RAM bao nhiêu?", "có 5G không?", "thông số iPhone 15". On 24/12/2026 these were
// answered with the versions and their prices. A judgement ("pin có trâu không", "camera đẹp không") or a service
// ("thay pin") is not one. A RAM or a capacity written with its size ("RAM 8GB", "bộ nhớ 256GB") names a version.
const SPECS = [
  ['chip', /\b(chip|chipset|cpu|vi xu ly|bo xu ly)\b/],
  ['ram', /\bram\b(?! ?\d)/],
  ['storage', /\b(bo nho(?: trong)?|rom)\b(?! ?\d)/],
  ['screen', /\b(man hinh|\d*inch|tan so quet|\d*hz)\b/],
  ['frontCamera', /\b(camera (?:truoc|selfie)|cam truoc)\b/],
  ['camera', /\b(camera(?! (?:truoc|selfie))|megapixel|\d*mp|ong kinh)\b/],
  ['battery', /\b(pin|\d*mah)\b/],
  ['connectivity', /\b(ket noi|wifi|wi fi|bluetooth|5g|4g|mang)\b/],
  ['sim', /\b(e ?sim|sim|the nho)\b/],
  ['nfc', /\bnfc\b/],
  ['os', /\b(he dieu hanh|android may|ios may|chay android|chay ios)\b/],
  ['gpu', /\bgpu\b/],
  ['resolution', /\bdo phan giai\b/],
  ['released', /\b(ra mat|doi nam nao)\b/],
];
const ALL_SPECS = /\b(thong so|cau hinh)\b/;
const SPEC_ASK = /\b(bao nhieu|bn|gi|nao|la gi|ra sao|the nao|nhu nao|thong so|cau hinh|may (?:inch|mp|gb|hz|mah|camera|ong kinh))\b|\b(?:khong|ko|k|hong|may)$|\bco (?:nfc|e ?sim|khe the nho)\b/;
const SPEC_JUDGED = /\b(tot|dep|xin|ngon|on|manh|yeu|muot|net|trau|kem|du dung|thay|sua|ep kinh)\b/;
const specAsked = text => {
  if (SPEC_JUDGED.test(text) || (!ALL_SPECS.test(text) && !SPEC_ASK.test(text))) return undefined;
  const asked = ALL_SPECS.test(text) ? SPECS.map(([field]) => field) : SPECS.filter(([, words]) => words.test(text)).map(([field]) => field);
  return asked.length ? asked : undefined;
};
// The rest of a spec question that asks for prices or stock too ("iPhone 15 pin bao nhiêu, giá bao nhiêu?").
const OTHER_FACT = /\b(gia|tien|con hang|het hang|ton kho|mau gi|mau nao|may mau|con mau|phien ban|dung luong(?! pin))\b/;
// "Redmi Note 15 Pro 5G giá bao nhiêu": the 5G written after the model is part of its name, not a question about networks.
const NETWORK_IN_NAME = /^(?: \d{1,4}(?:gb|tb))* 5g\b/;

function phoneQuestion(normalized, history) {
  const asked = prepare(normalized);
  const models = findModels(asked);
  const found = models[0];
  const network = Boolean(found && NETWORK_IN_NAME.test(asked.slice(found.index + found.text.length)));
  const text = network ? asked.replace(/ 5g\b/, '') : asked;
  const { phones, details } = recentPhones(history);
  if (phones.length && /^so sanh (?:hai|2) (?:con|may|mau)(?: dau| tren| nay|$)/.test(text)) {
    // Each at the version it was suggested at: on 24/12/2026 "So sánh 2 máy đầu" after "điện thoại 1TB dưới 36 triệu"
    // compared the cheapest versions (500.000đ apart instead of 8.500.000đ).
    return { compare: phones.slice(0, 2).map(shownName) };
  }
  // "iPhone 15 pin và camera bao nhiêu?" asks two specifications of one phone; it compares nothing.
  const spec = models.length <= 1 && !/\b(so sanh|vs)\b/.test(text) ? specAsked(text) : undefined;
  if (!spec && /\b(so sanh|vs|voi|hay|va)\b/.test(text)) return null;
  if (/\b(duoi|tren|trieu|ngan sach|tu van|doi tra|bao hanh|tra gop|ship|phu kien|op lung|cu sac|tai nghe|cap|sac|chong nuoc|khong lay|khong thich|khong muon|khong xai|dung lay|dung mua|thi thoi|thi khoi|tru|gap)\b/.test(text)) return null;

  // Avoid treating numbers in a budget, a voucher or a shipping address as a model.
  const model = found?.text;
  const ram = text.match(/\b(4|6|8|12|16|24)\s*gb\b/)?.[1];
  const storageRange = storageRangeOf(text);
  const storage = storageRange ? undefined : storageOf(text);
  const count = COUNT.test(text) || undefined;
  // Right after the model name, or after its capacity ("iPhone 15 128GB hồng"), an unaccented
  // colour word is a colour.
  const afterModel = model ? text.slice(text.indexOf(model) + model.length).trim().replace(VERSION_WORDS, '') : '';
  const followColor = !model && text !== 'con hong' ? text.match(FOLLOW_COLOR)?.[1] : undefined;
  // In a spec question only a colour written as one is read: "độ phân giải" is not "đỏ".
  const color = spec && !/\b(mau|titan)\b/.test(text) ? undefined
    : colorOf(text) || (model && colorOf(afterModel, { strict: false })) || followColor;
  const ordinal = text.match(/\b(?:con|mau|may|chiec) (?:thu )?(dau tien|dau|nhat|hai|ba|[123])\b/)?.[1];
  const fact = /\b(gia|bao nhieu|bn|mau|con hang|het hang|dung luong|phien ban|ton kho)\b/.test(text)
    || Boolean(count) || ASKS_STOCK.test(text);
  // specOnly: the answer is the specifications alone, without the list of versions and prices.
  const asksColor = /\b(?:mau gi|mau nao|may mau|nhung mau|bao nhieu mau|cac mau)\b/.test(text) || undefined;
  const specs = spec ? { spec, specOnly: !OTHER_FACT.test(text) && !count && !ASKS_STOCK.test(text) } : {};
  if (!model && !ordinal && !storage && !color && !fact && !spec) return null;
  if (!model && !ordinal && !storage && !fact && !followColor && !spec && !/^(?:mau |ban |titan )?(?:xanh|den|trang|hong|vang|bac|xam|cam|tim|do)(?: (?:thi sao|con khong))?$/.test(text)) return null;
  if (model && !(fact || storage || storageRange || color || spec || text === model)) return null;
  if (model) return { name: found.name + (network ? ' 5g' : ''), storage, ram, color, exact: true, count, storageRange, asksColor, ...specs };
  if (!phones.length || /\b(iphone|samsung|galaxy|xiaomi|oppo|pixel|redmi|vivo|realme|honor|apple|hang nao|dien thoai|gia re|re nhat|dat nhat)\b/.test(text)) return null;
  // "Pin bao nhiêu?" right after one phone is about that phone; "Có máy nào pin 6000mAh không?" asks for others.
  if (spec && (/\d/.test(text) || /\b(may nao|con nao|co may|may khac|dong nao|loai nao)\b/.test(text))) return null;
  if (!ordinal && !storage && !storageRange && !color && !count && !spec && !ASKS_STOCK.test(text)
    && !/\b(mau gi|mau nao|may mau|con mau|con hang|het hang|gia sao|gia bao nhieu|gia the nao|dung luong|phien ban)\b/.test(text)) return null;
  const index = ({ hai: 1, 2: 1, ba: 2, 3: 2 })[ordinal] || 0;
  if (!phones[index] || (!ordinal && phones.length > 1)) return { clarify: phones.map(phone => phone.name) };
  const phone = phones[index];
  const previous = details?.productId === phone.id || clean(details?.name) === clean(phone.name) ? details : phone.version || null;
  return {
    productId: phone.id,
    ram: ram || (!storage ? previous?.ram : undefined),
    storage: storage || (storageRange || /\b(dung luong|phien ban nao)\b/.test(text) ? undefined : previous?.storage),
    storageRange,
    // Another capacity of the colour being looked at: "Bản 128GB thì sao?" after "iPhone 15 màu hồng" is the pink 128GB
    // (on 24/12/2026 every 128GB colour was listed). A question about colours ("màu nào cũng được", "còn màu gì")
    // drops it.
    color: color || (!text.includes('mau') ? previous?.color : undefined),
    count,
    asksColor,
    ...specs,
  };
}

// The specifications asked for, as the shop records them. RAM and capacities come from the versions on sale; a value
// the shop has not recorded is said to be missing, never read as 0. mAh is the battery's capacity, not hours of use.
const SPEC_LABELS = {
  chip: 'Chip', ram: 'RAM', storage: 'Bộ nhớ trong', screen: 'Màn hình', camera: 'Camera sau', battery: 'Pin', connectivity: 'Kết nối',
  frontCamera: 'Camera trước', sim: 'SIM', nfc: 'NFC', os: 'Hệ điều hành', gpu: 'GPU', resolution: 'Độ phân giải', released: 'Ra mắt',
};
function describeSpecs(product, asked) {
  const specifications = product.specifications || {};
  const versions = product.variants || [];
  const sizes = field => [...new Set(versions.map(v => v[field]).filter(Boolean).map(v => (/^\d+$/.test(v) ? v + 'GB' : v)))]
    .sort((a, b) => gbOf(a) - gbOf(b)).join(' / ');
  const values = {
    chip: product.chip || specifications.Chip,
    ram: sizes('ram') || product.ram || specifications.RAM,
    storage: sizes('storage') || product.storage || specifications.Storage,
    screen: product.screen || specifications.Display,
    camera: product.camera || specifications.Camera,
    battery: specifications.Battery || product.battery,
    connectivity: specifications.Connectivity || specifications['Mạng'] || (/\b5G\b/.test(product.name) ? '5G' : undefined),
    frontCamera: specifications['Camera trước'],
    sim: specifications.SIM,
    nfc: specifications.NFC,
    os: specifications['Hệ điều hành'],
    gpu: specifications.GPU,
    resolution: specifications['Độ phân giải'],
    released: specifications['Ra mắt'],
  };
  // A full sheet leaves out what is not recorded; a value asked by name is said to be missing.
  const shown = asked.length > 3 ? asked.filter(field => values[field]) : asked;
  const lines = shown.map(field => '- ' + SPEC_LABELS[field] + ': ' + (values[field] || 'cửa hàng chưa có thông tin'));
  const note = asked.includes('battery') && /\d\s*mah\b/i.test(values.battery || '')
    ? 'Số mAh là dung lượng pin, chưa phải thời gian dùng: thời gian thực tế còn tùy độ sáng màn hình, mạng và ứng dụng bạn dùng.' : '';
  return ['Thông số **' + product.name + '**:', ...lines, note].filter(Boolean).join('\n');
}

// The same model on sale as another product ("Redmi Note 15 Pro" and its 5G phone): named with its price, so a customer
// who left the "5G" out sees both.
const describeOthers = (others = []) => (others.length
  ? 'Cửa hàng còn bán ' + others.map(item => '**' + item.name + '** (' + (item.priceFrom ? 'từ ' : '') + money(item.price)
    + (item.inStock ? '' : ', tạm hết hàng') + ')').join(', ') + '.' : '');

function describePhone(product, card, query) {
  const { storage, ram, color, count, storageRange, asksColor } = query;
  const matchesRam = value => !ram || parseInt(value, 10) === Number(ram);
  const variants = product.variants.filter(v => fitsVersion(v, { storage, ram, color }, product) && inStorageRange(v, storageRange));
  const title = '**' + product.name + '**';
  if (!product.variants.length) {
    const fits = matchesRam(product.ram) && (!storage || clean(product.storage).replace(/\s/g, '') === storage.toLowerCase())
      && inStorageRange(product, storageRange);
    const sold = '**' + nameWithVersion({ name: product.name, version: product.storage }) + '** giá **' + money(product.price) + '**, '
      + (product.inStock ? 'còn hàng (' + product.stock + ' máy).' : 'tạm hết hàng.');
    // Sold in one version whose colours are not recorded: the version or the colour asked is answered with what is known.
    const asked = [ram && 'RAM ' + ram + 'GB', storage || storageRange?.join(' đến ')].filter(Boolean).join(' ');
    const lead = !fits ? 'Cửa hàng chưa có bản ' + asked + '. Bản đang bán: '
      : color || asksColor ? 'Cửa hàng chưa có thông tin về màu của máy này. ' : '';
    return { text: lead + sold, cards: [card] };
  }
  if (!variants.length) {
    const options = [...new Set(product.variants.filter(v => v.inStock).map(v => v.label))];
    // "iPhone 16 Pro Max chưa có bản 256GB màu Titan Sa Mạc": the version asked, in the shop's own colour name.
    const shade = color && (product.variants.find(v => fitsVersion(v, { color }, product))?.color || colorWords(color));
    const asked = product.variants.length
      ? [ram && 'RAM ' + ram + 'GB', storage || storageRange?.join(' đến '), shade && 'màu ' + shade].filter(Boolean).join(' ') : '';
    return { text: title + (asked ? ' chưa có bản ' + asked + '.' : ' chưa có thông tin cho phiên bản bạn hỏi.')
      + (options.length ? ' Các bản còn hàng gồm ' + options.join(', ') + '.' : ''), cards: [] };
  }
  // A colour or a count asked for: one line per version with its own stock, so "còn 3 máy" is never
  // read as the total of several colours.
  const perVersion = Boolean(color || count);
  const stockText = v => (!v.inStock ? 'hết hàng' : perVersion && v.stock ? 'còn ' + v.stock + ' máy' : 'còn hàng');
  const groups = new Map();
  for (const variant of variants) {
    const key = [variant.ram, variant.storage, money(variant.price), stockText(variant)].filter(Boolean).join(' · ');
    const groupKey = perVersion ? key + '|' + variant.color : key;
    if (!groups.has(groupKey)) groups.set(groupKey, { key, colors: [] });
    if (variant.color) groups.get(groupKey).colors.push(variant.color);
  }
  const lines = [...groups.values()].map(({ key, colors }) => '- ' + key + (colors.length ? ' · ' + colors.join(', ') : ''));
  const available = variants.filter(v => v.inStock);
  const price = Math.min(...(available.length ? available : variants).map(v => v.price));
  // The version asked for is sold out: name the versions in stock, those of the same colour first.
  const inStock = product.variants.filter(v => v.inStock)
    .sort((a, b) => Number(Boolean(color) && !(' ' + clean(a.color) + ' ').includes(' ' + color + ' '))
      - Number(Boolean(color) && !(' ' + clean(b.color) + ' ').includes(' ' + color + ' ')));
  const others = !available.length && inStock.length ? 'Các bản còn hàng: ' + [...new Set(inStock.map(v => v.label))].slice(0, 4).join(', ') + '.' : '';
  return {
    text: [title, ...lines, others].filter(Boolean).join('\n'),
    cards: available.length ? [{ ...card, price, oldPrice: 0 }] : [],
  };
}

module.exports = {
  phoneQuestion, describePhone, describeOthers, modelsIn, describeSpecs, recentPhones, namesModel, modelIn, versionOf, storageOf, joinUnits, ramGb, fitsVersion,
  withoutVersion, withoutModel, shownName, colorWords,
};
