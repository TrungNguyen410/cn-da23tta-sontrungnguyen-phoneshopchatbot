const { normalizeVi } = require('../utils/vietnamese');

// "1 TB", "512 GB" → "1tb", "512gb"; "12/256", "12GB/256GB" → "12gb 256gb" (RAM, then storage). On 24/12/2026
// "Điện thoại 1 TB dưới 30 triệu" lost the lone "1" and offered phones whose 1TB costs 35 triệu.
const joinUnits = value => String(value)
  .replace(/\b(\d{1,2})\s*(?:gb)?\s*\/\s*(\d{2,4})\s*(gb|tb)?\b/gi, (all, ram, rom, unit) => (Number(ram) <= 24
    && (unit || [32, 64, 128, 256, 512].includes(Number(rom))) ? `${ram}gb ${rom}${(unit || 'gb').toLowerCase()}` : all))
  .replace(/(\d)\s+(gb|tb)\b/gi, '$1$2');
const clean = value => joinUnits(normalizeVi(value)).replace(/[^a-z0-9]+/g, ' ').trim();
const storageOf = text => text.match(/\b(?:\d{2,4}\s*gb|\d+\s*tb)\b/g)
  ?.find(value => /tb/.test(value) || parseInt(value, 10) >= 32)?.replace(/\s/g, '').toUpperCase();
const COLOR_NAMES = '(?:titan )?(?:xanh duong|xanh la|xanh|den|trang bac|trang|tu nhien|sa mac|hong|vang|bac|xam|cam|tim|do)';
const COLOR = new RegExp(`\\b(mau |ban |titan |^)(${COLOR_NAMES})\\b`, 'g');
// "đỏ" and "cam" lose their accents to "do" and "cam", which are also everyday words ("do you have",
// "cảm ơn"). At the start of a question they count as a colour only after "màu", "bản" or "titan".
const colorOf = (text, { strict = true } = {}) => [...text.matchAll(COLOR)]
  .find(([, prefix, color]) => prefix || !strict || !/^(?:do|cam)$/.test(color))?.[2];
// A follow-up that is only a colour: "còn hồng không?", "màu đen thì sao", "lấy trắng nhé".
// "còn hong" alone stays "còn không?" (southern "hông" written without accents).
const FOLLOW_COLOR = new RegExp(`^(?:con |co |lay |chon |the |vay )?(?:mau |ban |titan )?(${COLOR_NAMES})`
  + '(?: (?:thi sao|con khong|con ko|khong|ko|k|nua|a|nhe|nha|duoc khong|thi))*$');
// "còn mấy máy", "số lượng": the customer wants the number in stock, not only "còn hàng".
const COUNT = /\b(may may|bao nhieu may|con may|con bao nhieu|so luong|may cai|may chiec|bao nhieu cai|bao nhieu chiec)\b/;
const ASKS_STOCK = /^con (?:khong|ko|k|hong)$|\bcon (?:khong|ko|k|hong)$/;
const money = n => Number(n).toLocaleString('vi-VN') + 'đ';
const MODEL = /\b(?:(?:iphone|pixel|xiaomi|redmi note|realme gt|honor magic|oppo find x|vivo x)\s*\d{1,3}|(?:(?:samsung )?galaxy |samsung )?[saz]\d{2})(?: (?:pro max|pro|ultra|plus|mini|fe))?\b/;
const prepare = normalized => clean(normalized).replace(/\bsam sung\b/g, 'samsung').replace(/\bprm\b/g, 'pro max')
  .replace(/\b(iphone|pixel|xiaomi)(?=\d)/g, '$1 ');
// "iPhone 16 Pro Max", "S25 Ultra": the model a text names, wherever it stands ("do you have the s25 ultra").
const modelIn = normalized => prepare(normalized).match(MODEL)?.[0]?.replace(/^samsung (?:galaxy )?/, 'galaxy ');
const namesModel = normalized => Boolean(modelIn(normalized));
// Words between a model and its colour: "iPhone 15 128GB hồng", "S25 Ultra bản 512GB đen".
const VERSION_WORDS = /^(?:\s*(?:phien ban|ban|\d{1,4}\s*(?:gb|tb)))+\s*/;
// RAM written with a version: "12GB/256GB", "realme GT 7 Pro 16GB", "RAM 12GB" (no phone has storage under 32GB).
const ramOf = text => text.match(/\bram (\d{1,2}) ?gb\b/)?.[1]
  || [...text.matchAll(/\b(\d{1,2})gb\b/g)].map(match => match[1]).find(value => value >= 3 && value <= 24);
// The version a text names: "iPhone 16 Pro Max 512GB" → { storage: '512GB' }, "S25 Ultra màu đen" → { color: 'den' },
// "realme GT 7 Pro 12GB/256GB" → { ram: '12', storage: '256GB' }.
const versionOf = (text) => {
  const value = prepare(text);
  const model = value.match(MODEL)?.[0];
  const tail = model ? value.slice(value.indexOf(model) + model.length).trim().replace(VERSION_WORDS, '') : '';
  const color = colorOf(value) || (model ? colorOf(tail, { strict: false }) : undefined);
  return { storage: storageOf(value), color, ram: ramOf(value) };
};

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
  let details = last?.toolCalls?.find(call => call.name === 'get_product_details')?.args;
  const phones = last?.products?.filter(card => card.type === 'product') || [];
  // A sold-out colour has no buy button. It is still a valid subject for a follow-up.
  if (!phones.length && details?.productId && details.name) phones.push({ id: details.productId, name: details.name });
  // One phone found by a search for a version ("Xiaomi 15 Ultra 1TB"): a follow-up ("còn màu gì?") is about that
  // version. On 24/12/2026 it listed the 512GB too.
  if (!details && phones.length === 1) {
    const version = searchedVersion(last.toolCalls?.findLast(call => call.name === 'search_products')?.args);
    if (version) details = { productId: phones[0].id, name: phones[0].name, ...version };
  }
  return { phones, details };
}

function phoneQuestion(normalized, history) {
  const text = prepare(normalized);
  const { phones, details } = recentPhones(history);
  if (phones.length && /^so sanh (?:hai|2) (?:con|may|mau)(?: dau| tren| nay|$)/.test(text)) {
    return { compare: phones.slice(0, 2).map(phone => phone.name) };
  }
  if (/\b(so sanh|vs|voi|hay|va|duoi|tren|trieu|ngan sach|tu van|doi tra|bao hanh|tra gop|ship|phu kien|op lung|cu sac|tai nghe|cap|sac|chong nuoc|esim|nfc|khong lay|khong thich|khong muon|khong xai|dung lay|dung mua|thi thoi|thi khoi|tru)\b/.test(text)) return null;

  // Avoid treating numbers in a budget, a voucher or a shipping address as a model.
  const model = text.match(MODEL)?.[0];
  const ram = text.match(/\b(4|6|8|12|16|24)\s*gb\b/)?.[1];
  const storage = storageOf(text);
  const count = COUNT.test(text) || undefined;
  // Right after the model name, or after its capacity ("iPhone 15 128GB hồng"), an unaccented
  // colour word is a colour.
  const afterModel = model ? text.slice(text.indexOf(model) + model.length).trim().replace(VERSION_WORDS, '') : '';
  const followColor = !model && text !== 'con hong' ? text.match(FOLLOW_COLOR)?.[1] : undefined;
  const color = colorOf(text) || (model && colorOf(afterModel, { strict: false })) || followColor;
  const ordinal = text.match(/\b(?:con|mau|may|chiec) (?:thu )?(dau tien|dau|nhat|hai|ba|[123])\b/)?.[1];
  const fact = /\b(gia|bao nhieu|bn|mau|con hang|het hang|dung luong|phien ban|ton kho)\b/.test(text)
    || Boolean(count) || ASKS_STOCK.test(text);
  if (!model && !ordinal && !storage && !color && !fact) return null;
  if (!model && !ordinal && !storage && !fact && !followColor && !/^(?:mau |ban |titan )?(?:xanh|den|trang|hong|vang|bac|xam|cam|tim|do)(?: (?:thi sao|con khong))?$/.test(text)) return null;
  if (model && !(fact || storage || color || text === model)) return null;
  if (model) return { name: model.replace(/^samsung (?:galaxy )?/, 'galaxy '), storage, ram, color, exact: true, count };
  if (!phones.length || /\b(iphone|samsung|galaxy|xiaomi|oppo|pixel|redmi|vivo|realme|honor|apple|hang nao|dien thoai|gia re|re nhat|dat nhat)\b/.test(text)) return null;
  if (!ordinal && !storage && !color && !count && !ASKS_STOCK.test(text)
    && !/\b(mau gi|mau nao|may mau|con mau|con hang|het hang|gia sao|gia bao nhieu|gia the nao|dung luong|phien ban)\b/.test(text)) return null;
  const index = ({ hai: 1, 2: 1, ba: 2, 3: 2 })[ordinal] || 0;
  if (!phones[index] || (!ordinal && phones.length > 1)) return { clarify: phones.map(phone => phone.name) };
  const phone = phones[index];
  const previous = details?.productId === phone.id || clean(details?.name) === clean(phone.name) ? details : null;
  return {
    productId: phone.id,
    ram: ram || (!storage ? previous?.ram : undefined),
    storage: storage || (/\b(dung luong|phien ban nao)\b/.test(text) ? undefined : previous?.storage),
    color: color || (!storage && !text.includes('mau') ? previous?.color : undefined),
    count,
  };
}

function describePhone(product, card, query) {
  const { storage, ram, color, count } = query;
  const matchesRam = value => !ram || parseInt(value, 10) === Number(ram);
  const variants = product.variants.filter(v =>
    (!storage || clean(v.storage).replace(/\s/g, '') === storage.toLowerCase())
    && matchesRam(v.ram || product.ram)
    && (!color || (' ' + clean(v.color) + ' ').includes(' ' + color + ' ')));
  const title = '**' + product.name + '**';
  if (!product.variants.length && !color && matchesRam(product.ram) && (!storage || clean(product.storage) === storage.toLowerCase())) {
    return { text: title + ' ' + product.storage + ' giá **' + money(product.price) + '**, '
      + (product.inStock ? 'còn hàng (' + product.stock + ' máy).' : 'tạm hết hàng.'), cards: [card] };
  }
  if (!variants.length) {
    const options = [...new Set(product.variants.filter(v => v.inStock).map(v => v.label))];
    return { text: title + ' chưa có thông tin cho phiên bản bạn hỏi.'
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

module.exports = { phoneQuestion, describePhone, recentPhones, namesModel, modelIn, versionOf, storageOf, joinUnits };
