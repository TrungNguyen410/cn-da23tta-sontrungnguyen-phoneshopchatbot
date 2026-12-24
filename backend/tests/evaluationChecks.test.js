const { quotedShippingFee } = require('../scripts/evaluationChecks.cjs');

describe('quotedShippingFee (chatbot evaluation)', () => {
  it('reads a free fee written as 0đ, 0 đồng or miễn phí', () => {
    // The answers of 23/12 and 24/12/2026 to "Ship về địa chỉ của mình mất bao nhiêu tiền?", failed by the old check.
    expect(quotedShippingFee('Phí giao hàng về địa chỉ đã lưu của bạn (Phường Sài Gòn, TP. Hồ Chí Minh) là 0đ (miễn phí trong bán kính 5km hoặc đơn hàng từ 10.000.000đ). Thời gian dự kiến là 1 ngày bạn nhé!')).toBe(0);
    expect(quotedShippingFee('Phí giao hàng về địa chỉ đã lưu của bạn tại Phường Sài Gòn, TP. Hồ Chí Minh là **0 đồng** (miễn phí trong khu vực hoặc đơn hàng đủ điều kiện) và dự kiến nhận trong 1 ngày bạn nhé!')).toBe(0);
    expect(quotedShippingFee('Phí ship về địa chỉ của bạn: 0 VNĐ.')).toBe(0);
    expect(quotedShippingFee('Bạn được miễn phí giao hàng về địa chỉ đã lưu, nhận trong 1 ngày.')).toBe(0);
  });

  it('reads the fee charged even when the answer also gives the free-shipping condition', () => {
    expect(quotedShippingFee('Phí giao hàng ra Hà Nội là 40.000đ, đơn hàng từ 10.000.000đ được miễn phí ship.')).toBe(40000);
    expect(quotedShippingFee('Đơn từ 10.000.000đ được miễn phí giao hàng. Phí giao hàng về địa chỉ của bạn là 40.000đ.')).toBe(40000);
    expect(quotedShippingFee('Phí giao hàng: miễn phí cho đơn từ 10.000.000đ, còn lại 40.000đ.')).toBe(40000);
    // 23/12/2026, lượt 102: a wrong fee with a wrong condition in brackets.
    expect(quotedShippingFee('Phí giao hàng đơn hàng 12 triệu ra Hà Nội là 30.000đ (miễn phí ship cho đơn từ 2 triệu đồng). Thời gian giao hàng dự kiến từ 2 - 3 ngày làm việc bạn nhé!')).toBe(30000);
    // "5km" is a distance, not 5k.
    expect(quotedShippingFee('Phí giao hàng ngoài bán kính 5km là 40k.')).toBe(40);
  });

  it('gives null when no fee is given', () => {
    expect(quotedShippingFee('Mình chưa tính được phí giao hàng, bạn cho mình xin phường/xã nhé.')).toBeNull();
    expect(quotedShippingFee('Bạn cho mình xin địa chỉ nhé.')).toBeNull();
  });
});
