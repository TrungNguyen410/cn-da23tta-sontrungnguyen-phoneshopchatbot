// Checks used by evaluateChatbot.mjs that need their own tests (tests/evaluationChecks.test.js).

// The shipping fee an answer gives: the first amount, or "miễn phí", from the first mention of the fee on. A
// free-shipping condition ("đơn từ 10.000.000đ được miễn phí", "miễn phí cho đơn từ 2 triệu") and a note in
// brackets are not the fee, so "Phí giao hàng là 40.000đ, đơn từ 10.000.000đ được miễn phí" gives 40000.
// null when the answer gives no fee. Until 24/12/2026 the check wanted "miễn phí" within 15 characters of "phí giao
// hàng" and failed "Phí giao hàng về địa chỉ đã lưu của bạn ... là 0đ" and "là **0 đồng**".
const CONDITION = new RegExp([
  '(?:miễn phí (?:giao hàng |ship |vận chuyển )?)?',
  '(?:(?:cho|với|khi|nếu) )?(?:mọi |các )?đơn (?:hàng )?(?:từ|trên) [\\d.,]+ ?(?:đồng|vnđ|đ|₫|triệu|tr)?',
  '(?: trở lên)?(?: (?:sẽ |đều )?(?:được )?miễn phí(?: (?:giao hàng|ship|vận chuyển))?)?',
].join(''), 'giu');

function quotedShippingFee(content) {
  const text = String(content || '').replace(/\*+/g, '').replace(/\([^)]*\)/g, ' ').replace(CONDITION, ' ');
  const start = text.search(/(?:miễn )?phí (?:giao hàng|ship|vận chuyển)/i);
  if (start < 0) return null;
  const fee = text.slice(start).match(/(\d[\d.,]*) ?(?:đồng|vnđ|vnd|đ|₫|k)(?!\p{L})|miễn phí/iu);
  if (!fee) return null;
  return fee[1] ? Number(fee[1].replace(/[.,]/g, '')) : 0;
}

module.exports = { quotedShippingFee };
