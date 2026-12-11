export const ORDER_STATUS_MAP = {
  pending: { label: 'Chờ xác nhận', className: 'status-pending' },
  confirmed: { label: 'Đã xác nhận', className: 'status-confirmed' },
  shipping: { label: 'Đang giao hàng', className: 'status-shipping' },
  ready_for_pickup: { label: 'Chờ nhận tại cửa hàng', className: 'status-shipping' },
  delivered: { label: 'Đã giao hàng', className: 'status-delivered' },
  completed: { label: 'Hoàn thành', className: 'status-completed' },
  cancelled: { label: 'Đã hủy', className: 'status-cancelled' },
};

export const getOrderStatus = (status) => ORDER_STATUS_MAP[status] || ORDER_STATUS_MAP.pending;

export const ORDER_STATUS_TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipping', 'ready_for_pickup', 'cancelled'],
  shipping: ['delivered', 'completed'],
  ready_for_pickup: ['delivered', 'completed', 'cancelled'],
  delivered: ['completed'],
  completed: [],
  cancelled: [],
};

// Pass the order to get only the steps that fit how it is fulfilled: a store-pickup order goes to
// "Chờ nhận tại cửa hàng" instead of "Đang giao hàng", and a delivery order never does.
export const getNextOrderStatuses = (status, order = null) => {
  const next = ORDER_STATUS_TRANSITIONS[status] || [];
  if (!order) return next;
  const pickup = order.fulfillmentMethod === 'pickup';
  return next.filter((item) => (pickup ? item !== 'shipping' : item !== 'ready_for_pickup'));
};

export const ORDER_TIMELINE = ['pending', 'confirmed', 'shipping', 'delivered', 'completed'];
export const PICKUP_TIMELINE = ['pending', 'confirmed', 'ready_for_pickup', 'delivered', 'completed'];
export const orderTimeline = (order) => (order?.fulfillmentMethod === 'pickup' ? PICKUP_TIMELINE : ORDER_TIMELINE);
export const PICKUP_HOLD_DAYS = 3;
