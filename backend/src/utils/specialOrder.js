// "Đặt hàng theo yêu cầu": a phone the shop does not sell is ordered in for one customer.
// The shop quotes a price, the customer pays a deposit (a share of the phone price) by bank
// transfer, the shop orders the phone from its supplier, and the customer pays the rest on delivery.
// Rules agreed with the shop owner on 15/12/2026.

const DEFAULT_DEPOSIT_PERCENT = 30;
// Supplier prices move, so a quote is valid for 3 days; an unpaid quote is then cancelled.
const QUOTE_VALID_DAYS = 3;
// Open requests one customer may have at a time (stops one account from flooding the shop).
const MAX_OPEN_PER_CUSTOMER = 5;

// "YC" + yymmdd + daily sequence, written in the bank transfer content like "TP..." order numbers.
// It never contains "TP", so an order-number search cannot match it.
const SPECIAL_ORDER_CODE_PATTERN = /YC\d{10,12}(?!\d)/i;
const extractSpecialOrderCode = (...texts) => {
  const match = SPECIAL_ORDER_CODE_PATTERN.exec(texts.filter(Boolean).join(' '));
  return match ? match[0].toUpperCase() : '';
};

const SPECIAL_ORDER_STATUSES = ['requested', 'quoted', 'deposited', 'ordered', 'shipping', 'completed', 'cancelled'];
const SPECIAL_ORDER_STATUS_LABELS = {
  requested: 'Chờ báo giá',
  quoted: 'Chờ đặt cọc',
  deposited: 'Đã nhận cọc',
  ordered: 'Đang nhập hàng',
  shipping: 'Đang giao hàng',
  completed: 'Hoàn tất',
  cancelled: 'Đã hủy',
};
const OPEN_STATUSES = ['requested', 'quoted', 'deposited', 'ordered', 'shipping'];

// none: nothing paid; paid: deposit received; refund_required: money to send back to the customer;
// refunded: sent back; forfeited: kept by the shop (customer withdrew after the phone was ordered).
const DEPOSIT_STATUSES = ['none', 'paid', 'refund_required', 'refunded', 'forfeited'];
const DEPOSIT_STATUS_LABELS = {
  none: 'Chưa cọc',
  paid: 'Đã cọc',
  refund_required: 'Chờ hoàn cọc',
  refunded: 'Đã hoàn cọc',
  forfeited: 'Không hoàn cọc',
};

// Steps the admin moves forward by hand; quoting and cancelling have their own actions.
const NEXT_ADMIN_STATUSES = {
  deposited: ['ordered'],
  ordered: ['shipping'],
  shipping: ['completed'],
};

// Before the shop has ordered the phone from its supplier a cancellation returns the whole deposit.
// After that the customer who withdraws loses it; the shop's own failure still returns it.
const REFUND_ALWAYS_STATUSES = ['requested', 'quoted', 'deposited'];
const CUSTOMER_CANCEL_STATUSES = ['requested', 'quoted', 'deposited', 'ordered'];

// Rounded up to the next 1.000đ so the transfer amount is a clean number.
const depositFor = (price, percent = DEFAULT_DEPOSIT_PERCENT) => (
  Math.ceil((Number(price) * Number(percent)) / 100 / 1000) * 1000
);

const depositPercentFrom = (value) => {
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 && number <= 100 ? number : DEFAULT_DEPOSIT_PERCENT;
};

// What happens to the money already paid when a request is cancelled.
// by: 'customer' | 'admin' | 'system'; adminOutcome ('refund' | 'forfeit') is the admin's choice once
// the phone has been ordered. Only the deposit can be kept; anything paid beyond it goes back.
const cancelOutcome = (request, by, adminOutcome) => {
  const paid = Number(request.paidAmount) || 0;
  if (!paid) return { depositStatus: 'none', refundAmount: 0, keptAmount: 0 };
  const refundAll = REFUND_ALWAYS_STATUSES.includes(request.status) || (by === 'admin' && adminOutcome !== 'forfeit');
  const keptAmount = refundAll ? 0 : Math.min(paid, Number(request.quote?.depositAmount) || 0);
  const refundAmount = paid - keptAmount;
  return { depositStatus: refundAmount > 0 ? 'refund_required' : 'forfeited', refundAmount, keptAmount };
};

// Left to pay on delivery: phone price and shipping, less everything already transferred.
const remainingFor = (request) => Math.max(
  0,
  (Number(request.quote?.price) || 0) + (Number(request.quote?.shippingFee) || 0) - (Number(request.paidAmount) || 0),
);

module.exports = {
  CUSTOMER_CANCEL_STATUSES,
  DEFAULT_DEPOSIT_PERCENT,
  DEPOSIT_STATUSES,
  DEPOSIT_STATUS_LABELS,
  MAX_OPEN_PER_CUSTOMER,
  NEXT_ADMIN_STATUSES,
  OPEN_STATUSES,
  QUOTE_VALID_DAYS,
  REFUND_ALWAYS_STATUSES,
  SPECIAL_ORDER_CODE_PATTERN,
  SPECIAL_ORDER_STATUSES,
  SPECIAL_ORDER_STATUS_LABELS,
  cancelOutcome,
  depositFor,
  depositPercentFrom,
  extractSpecialOrderCode,
  remainingFor,
};
