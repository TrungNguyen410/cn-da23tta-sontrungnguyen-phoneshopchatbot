// "Đặt hàng theo yêu cầu" rules, mirroring backend/src/utils/specialOrder.js: the shop quotes a phone it
// does not sell, the customer transfers a deposit (a share of the phone price), the shop orders the
// phone from its supplier and the customer pays the rest on delivery.
export const DEFAULT_DEPOSIT_PERCENT = 30;
export const QUOTE_VALID_DAYS = 3;
export const MAX_OPEN_PER_CUSTOMER = 5;
export const SPECIAL_ORDER_PATH = '/dat-hang-theo-yeu-cau';

export const SPECIAL_ORDER_STATUS = {
  requested: { label: 'Chờ báo giá', tone: 'warning' },
  quoted: { label: 'Chờ đặt cọc', tone: 'warning' },
  deposited: { label: 'Đã nhận cọc', tone: 'info' },
  ordered: { label: 'Đang nhập hàng', tone: 'info' },
  shipping: { label: 'Đang giao hàng', tone: 'info' },
  completed: { label: 'Hoàn tất', tone: 'success' },
  cancelled: { label: 'Đã hủy', tone: 'muted' },
};
export const OPEN_SPECIAL_ORDER_STATUSES = ['requested', 'quoted', 'deposited', 'ordered', 'shipping'];

export const DEPOSIT_STATUS = {
  none: 'Chưa cọc',
  paid: 'Đã cọc',
  refund_required: 'Chờ hoàn cọc',
  refunded: 'Đã hoàn cọc',
  forfeited: 'Không hoàn cọc',
};

// Steps the admin moves forward by hand, with the button label for each.
export const NEXT_ADMIN_STATUSES = {
  deposited: ['ordered'],
  ordered: ['shipping'],
  shipping: ['completed'],
};
export const ADVANCE_LABELS = {
  ordered: 'Đã đặt máy với nhà cung cấp',
  shipping: 'Máy đã về, giao cho khách',
  completed: 'Đã giao, thu đủ tiền',
};

// Before the shop orders the phone a cancellation returns the whole deposit; after that the customer
// who withdraws loses it. The customer cannot cancel once the phone is on its way.
const REFUND_ALWAYS_STATUSES = ['requested', 'quoted', 'deposited'];
export const CUSTOMER_CANCEL_STATUSES = ['requested', 'quoted', 'deposited', 'ordered'];

export const specialOrderStatusLabel = (status) => SPECIAL_ORDER_STATUS[status]?.label || status;
export const depositStatusLabel = (status) => DEPOSIT_STATUS[status] || status;

export const depositPercentFrom = (value) => {
  const number = Number(value);
  return Number.isInteger(number) && number >= 1 && number <= 100 ? number : DEFAULT_DEPOSIT_PERCENT;
};

// Rounded up to the next 1.000đ so the transfer amount is a clean number.
export const depositFor = (price, percent = DEFAULT_DEPOSIT_PERCENT) => (
  Math.ceil((Number(price) * Number(percent)) / 100 / 1000) * 1000
);

export const cancelOutcome = (request, by, adminOutcome) => {
  const paid = Number(request.paidAmount) || 0;
  if (!paid) return { depositStatus: 'none', refundAmount: 0, keptAmount: 0 };
  const refundAll = REFUND_ALWAYS_STATUSES.includes(request.status) || (by === 'admin' && adminOutcome !== 'forfeit');
  const keptAmount = refundAll ? 0 : Math.min(paid, Number(request.quote?.depositAmount) || 0);
  const refundAmount = paid - keptAmount;
  return { depositStatus: refundAmount > 0 ? 'refund_required' : 'forfeited', refundAmount, keptAmount };
};

// Left to pay on delivery: phone price and shipping, less everything already transferred.
export const remainingFor = (request) => Math.max(
  0,
  (Number(request.quote?.price) || 0) + (Number(request.quote?.shippingFee) || 0) - (Number(request.paidAmount) || 0),
);

// The request with the amounts the pages show (the backend sends the same fields).
export const presentSpecialOrder = (request) => (request ? {
  ...request,
  statusLabel: specialOrderStatusLabel(request.status),
  depositStatusLabel: depositStatusLabel(request.depositStatus),
  depositDue: request.status === 'quoted' && request.quote
    ? Math.max(0, request.quote.depositAmount - (request.paidAmount || 0))
    : 0,
  remainingAmount: request.quote ? remainingFor(request) : 0,
} : null);

// The customer may withdraw before the phone ships; after the shop ordered it the deposit is lost.
export const customerMayCancel = (request) => CUSTOMER_CANCEL_STATUSES.includes(request?.status);
export const cancelLosesDeposit = (request) => cancelOutcome(request, 'customer').keptAmount > 0;
