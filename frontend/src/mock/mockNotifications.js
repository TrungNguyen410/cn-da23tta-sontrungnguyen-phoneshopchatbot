// Mock-mode copies of the backend notification texts (backend/src/services/notificationService.js).
const ORDERS_LINK = '/account?tab=orders';
const formatMoney = (value) => `${Number(value || 0).toLocaleString('vi-VN')}đ`;

const orderStatusMessages = {
  confirmed: (order) => ({
    title: `Đơn ${order.orderNumber} đã được xác nhận`,
    message: 'PhoneShopAI đã xác nhận đơn hàng của bạn và đang chuẩn bị hàng.',
  }),
  shipping: (order) => ({
    title: `Đơn ${order.orderNumber} đang được giao`,
    message: order.trackingNumber
      ? `Đơn hàng đang trên đường giao tới bạn, mã vận đơn ${order.trackingNumber}.`
      : 'Đơn hàng đang trên đường giao tới bạn.',
  }),
  ready_for_pickup: (order) => ({
    title: `Đơn ${order.orderNumber} đã sẵn sàng tại cửa hàng`,
    message: `Hàng đã được chuẩn bị xong. Bạn mang theo mã đơn tới ${order.pickupStore?.address || 'cửa hàng'} để nhận${
      order.pickupDeadline ? ` trước ${new Date(order.pickupDeadline).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' })}` : ' trong vòng 3 ngày'
    }.`,
  }),
  delivered: (order) => ({
    title: `Đơn ${order.orderNumber} đã giao thành công`,
    message: 'Cảm ơn bạn đã mua sắm. Nếu sản phẩm có vấn đề, bạn có thể gửi yêu cầu đổi trả trong mục Đơn hàng của tôi.',
  }),
  completed: (order) => ({
    title: `Đơn ${order.orderNumber} đã hoàn thành`,
    message: 'Đơn hàng đã hoàn tất. Hãy để lại đánh giá để giúp những khách hàng khác nhé.',
  }),
  cancelled: (order) => {
    if (order.cancelReason === 'pickup_timeout') {
      return {
        title: `Đơn ${order.orderNumber} đã tự hủy do quá hạn nhận hàng`,
        message: 'Đơn nhận tại cửa hàng đã quá 3 ngày giữ hàng nên được hủy và sản phẩm trả lại kho. Bạn có thể đặt lại bất cứ lúc nào.',
      };
    }
    if (order.cancelReason === 'payment_timeout') {
      return {
        title: `Đơn ${order.orderNumber} đã tự hủy do quá hạn thanh toán`,
        message: 'Cửa hàng chưa nhận đủ tiền chuyển khoản trong thời hạn nên đơn đã hủy và sản phẩm được trả lại kho. Nếu bạn đã chuyển tiền, PhoneShopAI sẽ hoàn lại.',
      };
    }
    return {
      title: `Đơn ${order.orderNumber} đã bị hủy`,
      message: 'Cửa hàng đã hủy đơn hàng của bạn. Vui lòng liên hệ hotline nếu cần hỗ trợ.',
    };
  },
};

export const invoiceNotice = (order) => (order?.userId && order.invoice ? {
  userId: order.userId,
  type: 'order',
  link: ORDERS_LINK,
  orderId: order.id,
  title: `Đã xuất hóa đơn cho đơn ${order.orderNumber}`,
  message: `Hóa đơn số ${order.invoice.number} cho ${order.invoice.companyName} (MST ${order.invoice.taxCode}) đã được gửi tới ${order.invoice.email}.`,
} : null);

export const orderStatusNotice = (order) => {
  const build = orderStatusMessages[order?.status];
  if (!order?.userId || !build) return null;
  return { userId: order.userId, type: 'order', link: ORDERS_LINK, orderId: order.id, ...build(order) };
};

export const paymentNotice = (order) => (order?.userId ? {
  userId: order.userId,
  type: 'payment',
  title: `Đã nhận thanh toán đơn ${order.orderNumber}`,
  message: `PhoneShopAI đã nhận ${formatMoney(order.total)} cho đơn ${order.orderNumber} và xác nhận đơn hàng.`,
  link: ORDERS_LINK,
  orderId: order.id,
} : null);

// Same texts as notificationService.returnStatusChanged.
const returnStatusMessages = {
  approved: (request) => ({
    title: `Yêu cầu ${request.code} đã được duyệt`,
    message: 'Bạn mang máy (đủ hộp, phụ kiện) tới cửa hàng hoặc gửi về PhoneShopAI để chúng tôi kiểm tra.',
  }),
  rejected: (request) => ({
    title: `Yêu cầu ${request.code} chưa được chấp nhận`,
    message: request.adminNote || 'Yêu cầu không đáp ứng điều kiện đổi trả. Vui lòng liên hệ hotline nếu cần hỗ trợ.',
  }),
  received: (request) => ({
    title: `Đã nhận máy của yêu cầu ${request.code}`,
    message: request.type === 'exchange'
      ? 'Cửa hàng đã nhận máy và đang chuẩn bị máy mới để đổi cho bạn.'
      : 'Cửa hàng đã nhận máy và đang làm thủ tục hoàn tiền.',
  }),
  refunded: (request) => ({
    title: `Đã hoàn tiền yêu cầu ${request.code}`,
    message: `PhoneShopAI đã hoàn ${formatMoney(request.refundAmount)} vào tài khoản bạn cung cấp (thường tới trong 3-5 ngày làm việc).`,
  }),
  exchanged: (request) => ({
    title: `Đã đổi máy mới cho yêu cầu ${request.code}`,
    message: 'Máy mới cùng model đã được giao cho bạn. Cảm ơn bạn đã tin tưởng PhoneShopAI.',
  }),
};

export const returnNotice = (request) => {
  const build = returnStatusMessages[request?.status];
  if (!request?.userId || !build) return null;
  return { userId: request.userId, type: 'return', link: '/account?tab=returns', orderId: request.orderId, ...build(request) };
};
