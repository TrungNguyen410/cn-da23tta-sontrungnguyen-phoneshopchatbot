// Same plan options as backend/src/utils/installment.js. The estimate only splits the price:
// interest and fees are quoted by the finance company when staff call back.
export const INSTALLMENT_MONTHS = [6, 9, 12, 18, 24];
export const DOWN_PAYMENT_PERCENTS = [0, 10, 20, 30, 40, 50];
export const INSTALLMENT_STATUS = {
  new: { label: 'Chờ liên hệ', tone: 'warning' },
  contacted: { label: 'Đã liên hệ', tone: 'info' },
  closed: { label: 'Đã đóng', tone: 'muted' },
};

export const installmentEstimate = (price, downPaymentPercent, months) => {
  const total = Math.max(0, Number(price) || 0);
  const downPayment = Math.round((total * downPaymentPercent) / 100);
  const remaining = total - downPayment;
  return { downPayment, remaining, monthly: Math.ceil(remaining / months) };
};
