// "Đăng ký tư vấn trả góp": the shop does not sell on instalments itself. Customers leave their
// contact details and the plan they have in mind; staff call back with the finance company's
// actual offer. The estimate only splits the price: interest and fees are quoted by the lender.
const INSTALLMENT_MONTHS = [6, 9, 12, 18, 24];
const DOWN_PAYMENT_PERCENTS = [0, 10, 20, 30, 40, 50];
const INSTALLMENT_STATUSES = ['new', 'contacted', 'closed'];
const INSTALLMENT_STATUS_LABELS = {
  new: 'Chờ liên hệ',
  contacted: 'Đã liên hệ',
  closed: 'Đã đóng',
};

const installmentEstimate = (price, downPaymentPercent, months) => {
  const total = Math.max(0, Number(price) || 0);
  const downPayment = Math.round((total * downPaymentPercent) / 100);
  const remaining = total - downPayment;
  return { downPayment, remaining, monthly: Math.ceil(remaining / months) };
};

module.exports = {
  INSTALLMENT_MONTHS,
  DOWN_PAYMENT_PERCENTS,
  INSTALLMENT_STATUSES,
  INSTALLMENT_STATUS_LABELS,
  installmentEstimate,
};
