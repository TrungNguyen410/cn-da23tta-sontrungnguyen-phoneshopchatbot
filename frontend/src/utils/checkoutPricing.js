export const calculateVoucherDiscount = (voucher, subtotal, shippingFee) => {
  if (!voucher || Number(subtotal) < Number(voucher.minOrder || 0)) return 0;
  if (voucher.type === 'percent') {
    // Rounded to whole đồng, matching the backend order total.
    return Math.round(Math.min(
      (Number(subtotal) * Number(voucher.value)) / 100,
      Number(voucher.maxDiscount) || Infinity,
    ));
  }
  if (voucher.type === 'fixed') return Math.min(Number(voucher.value), Number(subtotal));
  // Value 0 (FREESHIP) waives the whole shipping fee; a positive value caps it, matching the backend.
  if (voucher.type === 'shipping') {
    const fee = Number(shippingFee) || 0;
    return Number(voucher.value) > 0 ? Math.min(Number(voucher.value), fee) : fee;
  }
  return 0;
};
