// The phone models a text names, and which phone on sale a name means.
//
// The shop writes RAM, capacity and "5G" into its product names ("Samsung Galaxy S26 Ultra 5G 12GB 256GB"), customers
// say "S26 Ultra". On 25/12/2026 the chatbot told customers it had not found 34 of the 75 phones on sale, because the
// full name was compared with the short one, and because only a fixed list of model lines was read as a model at all
// (no Fold8, iPhone Air, POCO, Reno or HONOR 400). Models are now read from the names of the phones on sale.
const { normalizeVi } = require('../utils/vietnamese');

const SIZE = /\b\d+\s*(?:gb|tb)\b/gi;
const NETWORK = /\b[45]g\b/g;
// "Samsung Galaxy S26 Ultra 5G 12GB 256GB" → "samsung galaxy s26 ultra 5g".
const sizeless = (name) => normalizeVi(name).replace(SIZE, ' ').replace(/\bvn ?\/ ?a\b/g, ' ').replace(/\+/g, ' plus ')
  .replace(/[^a-z0-9]+/g, ' ').trim().replace(/\s+/g, ' ');
const hasNetwork = (name) => /\b5g\b/.test(sizeless(name));

// Letters and digits apart, so "Fold 8" is "Fold8" and "17e" is not "17".
const tokensOf = (name) => sizeless(name).replace(NETWORK, ' ')
  .replace(/([a-z])(?=\d)/g, '$1 ').replace(/(\d)(?=[a-z])/g, '$1 ').split(' ').filter(Boolean);

// Words that only name the maker: a customer may leave them out, or add them when the shop does not write them.
const MAKERS = new Set(['samsung', 'galaxy', 'z', 'apple', 'google', 'xiaomi', 'oppo', 'vivo', 'honor', 'realme', 'tecno', 'nubia',
  'nokia', 'sony', 'motorola', 'asus', 'oneplus', 'huawei', 'infinix']);
const MAKER_OF_LINE = { galaxy: 'samsung', iphone: 'apple', pixel: 'google', redmi: 'xiaomi', poco: 'xiaomi', find: 'oppo', reno: 'oppo' };
const makerOf = (tokens) => {
  const word = tokens.find((token) => MAKER_OF_LINE[token] || (MAKERS.has(token) && token !== 'z'));
  return MAKER_OF_LINE[word] || word;
};
// Words that make another model of the same line: "iPhone 17" is neither the 17 Pro nor the 17e, "Redmi 17" not the
// Redmi Note 17. A single letter ("17T", "X9s") does too, except the Z of the Galaxy Z.
const LINE_WORDS = new Set(['pro', 'max', 'ultra', 'plus', 'mini', 'fe', 'lite', 'neo', 'edge', 'note', 'air', 'gt', 'fold', 'flip',
  'duo', 'play', 'go', 'se', 'redmi', 'poco', 'find', 'reno', 'magic', 'curve']);
// "Note 17 Pro" is the Redmi Note 17 Pro: beside "Note" the word "Redmi" tells nothing more.
const modelTokens = (name) => {
  const tokens = tokensOf(name);
  return tokens.includes('note') ? tokens.filter((token) => token !== 'redmi') : tokens;
};
const marksModel = (token) => LINE_WORDS.has(token) || (token.length === 1 && /[a-y]/.test(token));

// The product's name has a model word the customer did not say, so it is another model.
const otherModel = (askedName, product) => {
  const asked = new Set(modelTokens(askedName));
  return modelTokens(product.name).some((token) => marksModel(token) && !asked.has(token));
};
// The product is the model named: every word said is in its name, and nothing in its name marks another model.
const sameModel = (askedName, product) => {
  const asked = modelTokens(askedName);
  const own = modelTokens(product.name);
  const [askedMaker, ownMaker] = [makerOf(tokensOf(askedName)), makerOf(tokensOf(product.name))];
  if (!asked.length || (askedMaker && ownMaker && askedMaker !== ownMaker)) return false;
  return asked.every((token) => own.includes(token) || MAKERS.has(token))
    && own.every((token) => asked.includes(token) || !(marksModel(token) || /\d/.test(token)));
};

// The phone meant among those found. The shop may sell a model as several products ("Redmi Note 15 Pro" and "Redmi
// Note 15 Pro 5G"): the version named decides, then "5G" said or left out, then the order given. others are the
// products of that model the name could also mean; none when the customer told them apart.
const pickPhone = (askedName, products, fits = () => true) => {
  const network = hasNetwork(askedName);
  const candidates = products.filter((product) => sameModel(askedName, product))
    .map((product, index) => ({ product, index, score: (fits(product) ? 2 : 0) + (hasNetwork(product.name) === network ? 1 : 0) }))
    .sort((a, b) => b.score - a.score || a.index - b.index);
  const [best] = candidates;
  const toldApart = network || candidates.some(({ product }) => !fits(product));
  return { product: best?.product, others: toldApart ? [] : candidates.slice(1).map(({ product }) => product) };
};

// "OPPO Find N6 16GB 512GB" shown at its 512GB Cam version is "OPPO Find N6 16GB 512GB Cam": sizes already in the name
// are not written twice. Returns the words to add.
const versionToAdd = (name, version) => {
  const sizes = new Set((normalizeVi(name).match(SIZE) || []).map((size) => size.replace(/\s/g, '')));
  const has = (size) => sizes.has(normalizeVi(size).replace(/\s/g, ''));
  return String(version || '')
    .replace(/\b(\d+GB)\/(\d+(?:GB|TB))\b/gi, (all, ram, storage) => (has(ram) && has(storage) ? '' : all))
    .replace(/(?<!\/)\b(?:RAM )?(\d+(?:GB|TB))\b(?!\/)/gi, (all, size) => (has(size) ? '' : all))
    .replace(/\s+/g, ' ').trim();
};
const nameWithVersion = (item) => [item.name, versionToAdd(item.name, item.version)].filter(Boolean).join(' ');

// An amount after a number is money, not a model: "Xiaomi 15 triệu", "Honor 10 đến 15 triệu", "Redmi 2 sim".
const NOT_MONEY = '(?! ?(?:trieu|tr|cu|nghin|ngan|k|dollars?|usd|do la|sim|thang)\\b)(?! (?:den|toi) \\d+(?: \\d+)? ?(?:trieu|tr|cu)\\b)';
const NEXT_TIER = '(?! (?:pro|max|ultra|plus|mini|fe|lite|edge|gt)\\b)';
// Lines customers ask for whether or not the shop sells them ("iPhone 16 Pro Max", "Galaxy S24").
const KNOWN_LINES = new RegExp('\\b(?:(?:iphone|pixel|xiaomi|(?:xiaomi )?redmi note|(?:xiaomi )?redmi|realme gt|honor magic|honor x?|(?:oppo )?find ?[xn]'
  + '|(?:oppo )?reno|(?:xiaomi )?poco [cfmx]|vivo x)\\s*(?![45]g\\b)\\d{1,3}[a-z]?|(?:(?:samsung )?galaxy |samsung )?[saz]\\d{2}'
  + `|(?:(?:samsung )?galaxy |samsung )?(?:z )?(?:fold|flip) ?\\d)${NOT_MONEY}(?: (?:pro max|pro plus|pro|ultra|plus|mini|fe|edge|lite))?\\b`);

let catalogue = [];
let learnedFrom = '';
// "Xiaomi Redmi Note 17 Pro 5G 6GB 256GB" → { name: 'xiaomi redmi note 17 pro', pattern matching "Note 17 Pro" too }.
// The maker stays required when little is left without it ("OPPO A6", "HONOR 400", "Xiaomi 15").
const learnedModel = (productName) => {
  const words = sizeless(productName).replace(NETWORK, ' ').split(' ').filter(Boolean);
  if (!words.length || (words.length === 1 && !/\d/.test(words[0]))) return null;
  const lead = [];
  const rest = [...words];
  const standsAlone = (left) => !/^\d/.test(left[0]) && (left.join('').length >= 4 || /^[as]\d{2}$/.test(left[0])) && left.some((word) => /\d/.test(word));
  while (rest.length > 1 && (MAKERS.has(rest[0]) || (rest[0] === 'redmi' && rest[1] === 'note'))
    && (standsAlone(rest.slice(1)) || MAKERS.has(rest[1]))) lead.push(rest.shift());
  const source = rest.map((word, index) => {
    const spaced = index === 0 && /^[a-z]\d/.test(word) ? word : word.replace(/([a-z])(?=\d)/g, '$1 ?');
    return (index === 0 ? '' : /^\d/.test(word) ? ' ?' : ' ') + spaced;
  }).join('');
  return {
    name: words.join(' ').replace(/^samsung (?=galaxy )/, ''),
    pattern: new RegExp(`\\b${lead.map((word) => `(?:${word} )?`).join('')}${source}\\b${NOT_MONEY}${NEXT_TIER}`),
  };
};
// Called with the names of the phones on sale before each question is read, so a phone added in the admin pages is
// recognised at once.
const learnModels = (names = []) => {
  const key = [...names].sort().join('|');
  if (key === learnedFrom) return;
  learnedFrom = key;
  const learned = new Map(names.map(learnedModel).filter(Boolean).map((model) => [model.name, model]));
  catalogue = [...learned.values()];
};

// Every model named in a prepared text, in order: { index, text, name }. text is what the customer wrote, name how the
// shop writes the model when it sells it.
const findModels = (value) => {
  const found = [];
  let from = 0;
  while (from < value.length) {
    const rest = value.slice(from);
    let best = null;
    const consider = (match, name) => {
      if (match && (!best || match.index < best.index || (match.index === best.index && match[0].length > best.text.length))) {
        best = { index: match.index, text: match[0], name };
      }
    };
    for (const { name, pattern } of catalogue) consider(rest.match(pattern), name);
    const known = rest.match(KNOWN_LINES);
    consider(known, known?.[0].replace(/^samsung (?:galaxy )?/, 'galaxy '));
    if (!best) break;
    found.push({ ...best, index: from + best.index });
    from += best.index + best.text.length;
  }
  return found;
};

// "iPhone 17 với 17e khác gì?": the second model named by its number alone gets the line of the first. The number must
// end the question or be followed by a comparing word, so an amount ("17 triệu") or a quantity ("2 ốp lưng") stays as is.
const BARE_MODEL = new RegExp('((?:iphone|pixel|xiaomi|(?:redmi )?note|redmi|reno|honor|fold|flip)\\s+)(\\d{1,3}[a-z]?(?:\\s+(?:pro max|pro plus|pro|plus|ultra|mini|max|fe|lite|256gb|512gb|128gb|1tb))*'
  + '(?:\\s+(?:với|voi|và|va|vs|hay|hoặc|hoac|so với|so voi)\\s+|\\s*,\\s*))(?=\\d{1,3}[a-z]?(?:\\s+(?:pro max|pro plus|pro|plus|ultra|mini|max|fe|lite))?'
  + '(?:\\s*(?:$|[?.!,])|\\s+(?:với|voi|và|va|vs|hay|thì|thi|khác|khac|chênh|chenh|nên|nen|hơn|hon|giá|gia|có gì|co gi|cái nào|cai nao|con nào|con nao|máy nào|may nao)(?![\\p{L}\\d])))', 'iu');
const expandModels = (text) => {
  let value = String(text || '').normalize('NFC');
  // Each pass names one more model ("iPhone 17, 17e và 17 Pro").
  for (let pass = 0; pass < 3; pass += 1) value = value.replace(BARE_MODEL, (all, line, rest) => `${line}${rest}${line}`);
  return value;
};
// The maker of a phone from its name: "iPhone 17" → "apple".
const makerOfModel = (name) => makerOf(tokensOf(name));

module.exports = { expandModels, findModels, learnModels, makerOfModel, nameWithVersion, otherModel, pickPhone, sameModel, versionToAdd };
