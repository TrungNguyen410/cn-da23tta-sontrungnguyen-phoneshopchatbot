// Return/exchange rules, mirroring backend/src/utils/returnPolicy.js (shop policy: exchange a
// defective phone within 30 days of delivery; return within 7 days for a 10% fee).
const DAY_MS = 24 * 60 * 60 * 1000;
export const RETURN_DAYS = 7;
export const EXCHANGE_DAYS = 30;
export const RETURN_FEE_PERCENT = 10;
export const EXCHANGE_REASONS = ['defect', 'wrong_item'];
export const OPEN_RETURN_STATUSES = ['requested', 'approved', 'received'];

export const RETURN_TYPES = [
  { value: 'exchange', label: 'Đổi máy mới', hint: `Máy lỗi do nhà sản xuất hoặc giao nhầm, trong ${EXCHANGE_DAYS} ngày, không mất phí` },
  { value: 'return', label: 'Trả hàng hoàn tiền', hint: `Trong ${RETURN_DAYS} ngày, còn nguyên hộp và phụ kiện, phí ${RETURN_FEE_PERCENT}% giá trị sản phẩm trả` },
];

export const RETURN_REASONS = [
  { value: 'defect', label: 'Máy lỗi do nhà sản xuất' },
  { value: 'wrong_item', label: 'Giao nhầm sản phẩm / phiên bản' },
  { value: 'changed_mind', label: 'Không còn nhu cầu / không hợp' },
  { value: 'other', label: 'Lý do khác' },
];

export const RETURN_STATUS = {
  requested: { label: 'Chờ duyệt', tone: 'warning' },
  approved: { label: 'Đã duyệt, chờ nhận máy', tone: 'info' },
  rejected: { label: 'Từ chối', tone: 'danger' },
  received: { label: 'Đã nhận máy', tone: 'info' },
  refunded: { label: 'Đã hoàn tiền', tone: 'success' },
  exchanged: { label: 'Đã đổi máy mới', tone: 'success' },
  cancelled: { label: 'Đã huỷ', tone: 'muted' },
};

export const returnStatusLabel = (status) => RETURN_STATUS[status]?.label || status;
export const returnTypeLabel = (type) => RETURN_TYPES.find((item) => item.value === type)?.label || type;
export const returnReasonLabel = (reason) => RETURN_REASONS.find((item) => item.value === reason)?.label || reason;

export const nextReturnStatuses = (request) => {
  switch (request.status) {
    case 'requested': return ['approved', 'rejected'];
    case 'approved': return ['received', 'rejected'];
    case 'received': return [request.type === 'exchange' ? 'exchanged' : 'refunded'];
    default: return [];
  }
};

export const returnDeadlines = (order) => {
  const value = order?.deliveredAt || (['delivered', 'completed'].includes(order?.status) ? order?.updatedAt : null);
  if (!value) return null;
  const delivered = new Date(value);
  return {
    deliveredAt: delivered,
    returnUntil: new Date(delivered.getTime() + RETURN_DAYS * DAY_MS),
    exchangeUntil: new Date(delivered.getTime() + EXCHANGE_DAYS * DAY_MS),
  };
};

export const returnFee = (type, itemsValue) => (type === 'return' ? Math.round((itemsValue * RETURN_FEE_PERCENT) / 100) : 0);

// Shown on the order card: the order is delivered and still inside the 30-day window.
export const mayRequestReturn = (order, now = new Date()) => {
  if (!['delivered', 'completed'].includes(order?.status)) return false;
  const deadlines = returnDeadlines(order);
  return Boolean(deadlines && now <= deadlines.exchangeUntil);
};
