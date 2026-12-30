// Customer needs ("pin trâu", "chụp ảnh đẹp"...) read from accent-stripped text, and how each need ranks phones.

const NEED_WORDS = {
  battery: ['pin trau', 'pin khoe', 'pin lau', 'pin tot', 'pin ben', 'dung lau',
    // The customer's day rather than the phone: "chạy xe cả ngày", "hay quên sạc", "đi công tác nhiều".
    'chay grab', 'chay xe ca ngay', 'chay xe om', 'shipper', 'ca ngay ngoai duong', 'quen sac', 'it sac', 'di cong tac', 'mau het pin', 'nhanh het pin'],
  // Making videos ("youtuber", "quay vlog") is a camera need too.
  camera: ['chup anh', 'chup hinh', 'chup dem', 'camera', 'quay phim', 'selfie', 'quay video', 'ghi hinh', 'vlog', 'youtuber', 'youtube', 'tiktok', 'livestream', 'lam video',
    'song ao', 'check in', 'du lich', 'chup con', 'quay con', 'ban hang online'],
  gaming: ['choi game', 'game', 'hieu nang', 'cau hinh manh', 'manh', 'choi lien quan', 'lien quan mobile', 'pubg', 'free fire', 'genshin', 'toc chien'],
  big_screen: ['man hinh lon', 'man hinh to', 'man lon', 'man to', 'xem phim',
    'mat kem', 'mat yeu', 'lao thi', 'nguoi lon tuoi', 'nguoi gia', 'chu to', 'doc bao'],
  compact: ['nho gon', 'gon nhe', 'cam vua tay', 'mot tay', 'tay nho', 'bo tui'],
};

const NEED_LABELS = {
  battery: 'pin trâu',
  camera: 'chụp ảnh đẹp',
  gaming: 'chơi game',
  big_screen: 'màn hình lớn',
  compact: 'nhỏ gọn',
};

const hasPhrase = (text, phrase) => new RegExp(`(^|[^a-z0-9])${phrase}($|[^a-z0-9])`).test(text);

// The first need found in the order of NEED_WORDS.
const parseNeed = (normalizedText) => {
  const text = String(normalizedText || '');
  const found = Object.entries(NEED_WORDS).find(([, words]) => words.some((word) => hasPhrase(text, word)));
  return found ? found[0] : null;
};

const numberIn = (value) => {
  const match = /\d+(?:\.\d+)?/.exec(String(value || ''));
  return match ? Number(match[0]) : 0;
};

// The capacity in mAh. "Hãng không công bố mAh (xem video tới 33 giờ)" has none: it is ranked after the phones
// whose capacity is known, not read as 33 mAh.
const mahIn = (value) => {
  const match = /(\d[\d.,]*)\s*mah\b/i.exec(String(value || ''));
  return match ? Number(match[1].replace(/[.,]/g, '')) : 0;
};

// Higher score = better fit for the need.
const SCORES = {
  battery: (phone) => mahIn(phone.battery),
  camera: (phone) => numberIn(phone.camera),
  gaming: (phone) => numberIn(phone.ram) * 1e9 + Number(phone.price || 0),
  big_screen: (phone) => numberIn(phone.screen),
  compact: (phone) => -numberIn(phone.screen),
};

const rankByNeed = (phones, need) => {
  const score = SCORES[need];
  if (!score) return [...phones];
  return phones
    .map((phone, index) => ({ phone, index, value: score(phone) }))
    .sort((a, b) => b.value - a.value || a.index - b.index)
    .map(({ phone }) => phone);
};

// "Rẻ, pin trâu": the phones good at the need, cheapest first, then the others by how well they fit. Good means at least
// the middle of the phones considered; on 29/12/2026 the need alone decided and "giá rẻ" got the largest battery at
// 9.480.000đ. Gaming is read from the RAM alone, as its score also counts the price.
const cheapestForNeed = (phones, need) => {
  const level = need === 'gaming' ? (phone) => numberIn(phone.ram) : SCORES[need];
  const ranked = rankByNeed(phones, need);
  const known = level ? ranked.map(level).filter(Boolean).sort((a, b) => a - b) : [];
  if (!known.length) return ranked;
  const middle = known[Math.floor((known.length - 1) / 2)];
  const good = (phone) => Boolean(level(phone)) && level(phone) >= middle;
  return [...ranked.filter(good).sort((a, b) => a.price - b.price), ...ranked.filter((phone) => !good(phone))];
};

const DETAILS = {
  battery: (phone) => phone.battery && `pin ${phone.battery}`,
  camera: (phone) => phone.camera && `camera ${phone.camera}`,
  gaming: (phone) => phone.ram && `RAM ${phone.ram}`,
  big_screen: (phone) => phone.screen && `màn hình ${phone.screen}`,
  compact: (phone) => phone.screen && `màn hình ${phone.screen}`,
};

// The spec line shown first in an answer, e.g. "pin 5340 mAh" for a battery question.
const needDetail = (phone, need) => (DETAILS[need] ? DETAILS[need](phone) || '' : '');

const NEEDS = Object.keys(NEED_WORDS);

module.exports = { cheapestForNeed, mahIn, NEEDS, NEED_LABELS, NEED_WORDS, needDetail, parseNeed, rankByNeed };
