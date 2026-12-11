const notificationRepository = require('../repositories/notificationRepository');
const userRepository = require('../repositories/userRepository');
const emailService = require('./emailService');
const AppError = require('../utils/AppError');

const LIST_LIMIT = 30;
const ORDERS_LINK = '/account?tab=orders';
const RETURNS_LINK = '/account?tab=returns';
const formatMoney = (value) => `${Number(value || 0).toLocaleString('vi-VN')}đ`;

// What the customer is told when their order moves to a status.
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

// What the customer is told when the shop handles their return/exchange request.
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

class NotificationService {
  // Creates the in-site notice and emails it when possible. Never throws: a failed
  // notification must not undo the order change that triggered it.
  async notify({ userId, email, type, title, message, link = '', orderId = null }) {
    if (!userId && !email) return null;
    let notification = null;
    try {
      if (userId) {
        notification = await notificationRepository.create({ userId, type, title, message, link, orderId });
      }
      const recipient = email || (userId ? (await userRepository.findById(userId))?.email : '');
      await emailService.send({ to: recipient, subject: title, text: message, link });
    } catch (error) {
      console.error('Could not deliver notification:', error.message);
    }
    return notification;
  }

  orderEmail(order) {
    return String(order?.customer?.email || '').trim();
  }

  async invoiceIssued(order) {
    if (!order?.userId || !order.invoice) return null;
    return this.notify({
      userId: order.userId,
      email: this.orderEmail(order),
      type: 'order',
      title: `Đã xuất hóa đơn cho đơn ${order.orderNumber}`,
      message: `Hóa đơn số ${order.invoice.number} cho ${order.invoice.companyName} (MST ${order.invoice.taxCode}) đã được gửi tới ${order.invoice.email}.`,
      link: ORDERS_LINK,
      orderId: order.id,
    });
  }

  async orderStatusChanged(order) {
    const build = orderStatusMessages[order?.status];
    if (!order?.userId || !build) return null;
    const { title, message } = build(order);
    return this.notify({
      userId: order.userId,
      email: this.orderEmail(order),
      type: 'order',
      title,
      message,
      link: ORDERS_LINK,
      orderId: order.id,
    });
  }

  async paymentReceived(order) {
    if (!order?.userId) return null;
    return this.notify({
      userId: order.userId,
      email: this.orderEmail(order),
      type: 'payment',
      title: `Đã nhận thanh toán đơn ${order.orderNumber}`,
      message: `PhoneShopAI đã nhận ${formatMoney(order.total)} cho đơn ${order.orderNumber} và xác nhận đơn hàng.`,
      link: ORDERS_LINK,
      orderId: order.id,
    });
  }

  async returnStatusChanged(request) {
    const build = returnStatusMessages[request?.status];
    if (!request?.userId || !build) return null;
    const { title, message } = build(request);
    return this.notify({
      userId: request.userId,
      type: 'return',
      title,
      message,
      link: RETURNS_LINK,
      orderId: request.orderId,
    });
  }

  async listForUser(userId) {
    const [items, unread] = await Promise.all([
      notificationRepository.listForUser(userId, LIST_LIMIT),
      notificationRepository.countUnread(userId),
    ]);
    return { items, unread };
  }

  async markRead(userId, id) {
    const notification = await notificationRepository.markRead(userId, id);
    if (!notification) throw new AppError('Không tìm thấy thông báo', 404);
    return notification;
  }

  async markAllRead(userId) {
    const updated = await notificationRepository.markAllRead(userId);
    return { updated };
  }
}

module.exports = new NotificationService();
