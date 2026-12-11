// Return/exchange rules, as written in the shop's policy (knowledge base "Chính sách đổi trả"):
// a phone with a manufacturer defect is exchanged for a new one within 30 days of delivery;
// within 7 days the customer may return it (full box and accessories) for a 10% fee.
const DAY_MS = 24 * 60 * 60 * 1000;
const RETURN_DAYS = 7;
const EXCHANGE_DAYS = 30;
const RETURN_FEE_PERCENT = 10;

const RETURN_TYPES = ['return', 'exchange'];
const RETURN_REASONS = ['defect', 'wrong_item', 'changed_mind', 'other'];
// An exchange is only for a faulty or wrong unit.
const EXCHANGE_REASONS = ['defect', 'wrong_item'];
const OPEN_STATUSES = ['requested', 'approved', 'received'];
const RETURN_STATUSES = ['requested', 'approved', 'rejected', 'received', 'refunded', 'exchanged', 'cancelled'];

const RETURN_STATUS_LABELS = {
  requested: 'Chờ duyệt',
  approved: 'Đã duyệt, chờ nhận máy',
  rejected: 'Từ chối',
  received: 'Đã nhận máy',
  refunded: 'Đã hoàn tiền',
  exchanged: 'Đã đổi máy mới',
  cancelled: 'Khách đã huỷ',
};

// The admin moves a request forward one step at a time; the last step depends on its type.
const nextReturnStatuses = (request) => {
  switch (request.status) {
    case 'requested': return ['approved', 'rejected'];
    case 'approved': return ['received', 'rejected'];
    case 'received': return [request.type === 'exchange' ? 'exchanged' : 'refunded'];
    default: return [];
  }
};

const deliveredDate = (order) => {
  const value = order?.deliveredAt || (['delivered', 'completed'].includes(order?.status) ? order?.updatedAt : null);
  return value ? new Date(value) : null;
};

// Last day each option is available for an order; null when it has not been delivered.
const returnDeadlines = (order) => {
  const delivered = deliveredDate(order);
  if (!delivered) return null;
  return {
    deliveredAt: delivered,
    returnUntil: new Date(delivered.getTime() + RETURN_DAYS * DAY_MS),
    exchangeUntil: new Date(delivered.getTime() + EXCHANGE_DAYS * DAY_MS),
  };
};

const returnFee = (type, itemsValue) => (type === 'return' ? Math.round((itemsValue * RETURN_FEE_PERCENT) / 100) : 0);

module.exports = {
  EXCHANGE_DAYS,
  EXCHANGE_REASONS,
  OPEN_STATUSES,
  RETURN_DAYS,
  RETURN_FEE_PERCENT,
  RETURN_REASONS,
  RETURN_STATUS_LABELS,
  RETURN_STATUSES,
  RETURN_TYPES,
  nextReturnStatuses,
  returnDeadlines,
  returnFee,
};
