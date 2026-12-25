// Arithmetic and the date, answered without the language model: a model may get "3879 x 412" or today's date wrong.
const { normalizeVi } = require('./vietnamese');

const UNITS = { trieu: 1e6, tr: 1e6, ty: 1e9, nghin: 1e3, ngan: 1e3, k: 1e3 };
// "1.500.000" → 1500000, "2,5" → 2.5, "1.5" → 1.5.
const numberOf = (text) => Number(/^\d{1,3}(?:\.\d{3})+(?:,\d+)?$/.test(text)
  ? text.replace(/\./g, '').replace(',', '.') : text.replace(',', '.'));

const tokensOf = (text) => {
  const expression = normalizeVi(text)
    .replace(/[?!=]+\s*$/, '')
    .replace(/^\s*(?:tinh|cho (?:minh |em |toi )?hoi|hoi)\s+/, '')
    .replace(/\s*(?:=|(?:la |thi )?(?:bang|ra|duoc))\s*(?:may|bao nhieu|nhieu|gi)?\s*(?:vay|nhi|a|the)?\s*[?!]*\s*$/, '')
    .replace(/\s+(?:la )?bao nhieu\s*$/, '')
    .replace(/(\d)\s*%\s*(?:cua|of)\s*/g, '$1 % * ')
    .replace(/\bcong\b/g, '+').replace(/\btru\b/g, '-').replace(/\bnhan(?: voi)?\b/g, '*').replace(/\bchia(?: cho)?\b/g, '/')
    .replace(/(\d)\s*[x×]\s*(?=[\d(])/g, '$1*').replace(/÷/g, '/')
    .trim();
  const tokens = expression.match(/\d+(?:[.,]\d+)*(?:\s*(?:trieu|tr|ty|nghin|ngan|k)\b)?|[-+*/()%]/g) || [];
  return tokens.join('').replace(/\s/g, '') === expression.replace(/\s/g, '') ? tokens : [];
};

// The value of an expression that is nothing but numbers and + - * / % ( ), or null.
// "5-7 triệu" is a price range and "12/2026" or "24/7" a date or a phrase, unless the customer asks what it equals.
const ASKS_RESULT = /=|\b(?:bang|cong|tru|nhan|chia|tinh)\b/;
const NOT_ARITHMETIC = /^\s*(?:\d+(?:[.,]\d+)*\s*(?:trieu|tr|ty|nghin|ngan|k)?\s*-\s*\d+(?:[.,]\d+)*\s*(?:trieu|tr|ty|nghin|ngan|k)?|\d{1,2}\/(?:\d{1,2}|\d{4})(?:\/\d{2,4})?|0\d{8,10}|\d+(?:-\d+){2,})\s*[?!.]*\s*$/;
const calculate = (text) => {
  const plainText = normalizeVi(text);
  if (!ASKS_RESULT.test(plainText) && NOT_ARITHMETIC.test(plainText)) return null;
  const tokens = tokensOf(text);
  if (tokens.length < 3 || !tokens.some((token) => /[-+*/]/.test(token))) return null;
  let position = 0;
  const factor = () => {
    const token = tokens[position];
    position += 1;
    if (token === '-') return -factor();
    let value;
    if (token === '(') {
      value = sum();
      if (tokens[position] !== ')') return NaN;
      position += 1;
    } else {
      const [, digits, unit] = /^([\d.,]+)\s*([a-z]*)$/.exec(token || '') || [];
      if (!digits) return NaN;
      value = numberOf(digits) * (UNITS[unit] || 1);
    }
    if (tokens[position] === '%') {
      position += 1;
      value /= 100;
    }
    return value;
  };
  const product = () => {
    let value = factor();
    while (tokens[position] === '*' || tokens[position] === '/') {
      const operator = tokens[position];
      position += 1;
      const next = factor();
      value = operator === '*' ? value * next : value / next;
    }
    return value;
  };
  function sum() {
    let value = product();
    while (tokens[position] === '+' || tokens[position] === '-') {
      const operator = tokens[position];
      position += 1;
      const next = product();
      value = operator === '+' ? value + next : value - next;
    }
    return value;
  }
  const result = sum();
  if (position !== tokens.length) return null;
  // Rounded so 0,1 + 0,2 reads 0,3. Dividing by zero has no value.
  return { value: Number.isFinite(result) ? Number(result.toPrecision(12)) : null };
};

const ZONE = { timeZone: 'Asia/Ho_Chi_Minh' };
const vietnamNow = (now = new Date()) => ({
  time: now.toLocaleTimeString('vi-VN', { ...ZONE, hour: '2-digit', minute: '2-digit' }),
  date: now.toLocaleDateString('vi-VN', { ...ZONE, weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }),
});

module.exports = { calculate, vietnamNow };
