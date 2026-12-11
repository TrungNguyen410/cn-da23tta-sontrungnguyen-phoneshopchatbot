const AppError = require('../utils/AppError');
const accessoryRepository = require('../repositories/accessoryRepository');
const orderRepository = require('../repositories/orderRepository');
const productRepository = require('../repositories/productRepository');
const returnRequestRepository = require('../repositories/returnRequestRepository');
const notificationService = require('./notificationService');
const withTransaction = require('../utils/withTransaction');
const {
  EXCHANGE_DAYS,
  EXCHANGE_REASONS,
  OPEN_STATUSES,
  RETURN_DAYS,
  RETURN_STATUS_LABELS,
  nextReturnStatuses,
  returnDeadlines,
  returnFee,
} = require('../utils/returnPolicy');

const clean = (value, max) => String(value ?? '').trim().slice(0, max);
const lineType = (item) => (item.type === 'accessory' || item.accessoryId ? 'accessory' : 'product');
const catalogRepository = (type) => (type === 'accessory' ? accessoryRepository : productRepository);
const formatDate = (date) => date.toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' });

// Quantity of each order line already covered by requests that were not rejected or cancelled.
const takenQuantities = (requests) => {
  const taken = new Map();
  requests
    .filter((request) => !['rejected', 'cancelled'].includes(request.status))
    .forEach((request) => request.items.forEach((item) => {
      taken.set(item.itemIndex, (taken.get(item.itemIndex) || 0) + item.quantity);
    }));
  return taken;
};

class ReturnService {
  async ownOrder(orderId, user) {
    const order = await orderRepository.findById(orderId);
    if (!order || order.userId !== user.id) throw new AppError('Không tìm thấy đơn hàng', 404);
    return order;
  }

  // What the customer may still ask for on one of their orders (used by the account page).
  async eligibility(orderId, user, now = new Date()) {
    const order = await this.ownOrder(orderId, user);
    return this.eligibilityOf(order, await returnRequestRepository.listForOrder(order.id), now);
  }

  eligibilityOf(order, requests, now = new Date()) {
    const deadlines = ['delivered', 'completed'].includes(order.status) ? returnDeadlines(order) : null;
    const open = requests.find((request) => OPEN_STATUSES.includes(request.status)) || null;
    const taken = takenQuantities(requests);
    const items = (order.items || []).map((item, itemIndex) => ({
      itemIndex,
      name: item.name,
      variantLabel: item.variantLabel || '',
      price: item.price,
      image: item.image || '',
      remaining: Math.max(0, item.quantity - (taken.get(itemIndex) || 0)),
    }));
    const hasItems = items.some((item) => item.remaining > 0);
    return {
      canReturn: Boolean(deadlines && !open && hasItems && now <= deadlines.returnUntil),
      canExchange: Boolean(deadlines && !open && hasItems && now <= deadlines.exchangeUntil),
      returnUntil: deadlines?.returnUntil || null,
      exchangeUntil: deadlines?.exchangeUntil || null,
      openRequest: open ? { id: open.id, code: open.code, status: open.status } : null,
      items,
    };
  }

  async create(payload, user, now = new Date()) {
    const order = await this.ownOrder(payload.orderId, user);
    const requests = await returnRequestRepository.listForOrder(order.id);
    const rules = this.eligibilityOf(order, requests, now);
    const type = payload.type === 'exchange' ? 'exchange' : 'return';

    if (!['delivered', 'completed'].includes(order.status) || !rules.exchangeUntil) {
      throw new AppError('Chỉ gửi yêu cầu đổi trả cho đơn hàng đã giao', 400);
    }
    if (rules.openRequest) {
      throw new AppError(`Đơn hàng đang có yêu cầu ${rules.openRequest.code} chưa xử lý xong`, 409);
    }
    if (type === 'return' && !rules.canReturn) {
      throw new AppError(`Đã quá ${RETURN_DAYS} ngày kể từ khi nhận hàng (hạn ${formatDate(rules.returnUntil)}) nên không thể trả hàng`, 400);
    }
    if (type === 'exchange' && !rules.canExchange) {
      throw new AppError(`Đã quá ${EXCHANGE_DAYS} ngày kể từ khi nhận hàng (hạn ${formatDate(rules.exchangeUntil)}) nên không thể đổi máy`, 400);
    }
    if (type === 'exchange' && !EXCHANGE_REASONS.includes(payload.reason)) {
      throw new AppError('Đổi máy mới chỉ áp dụng khi máy lỗi do nhà sản xuất hoặc giao nhầm sản phẩm', 422);
    }

    const requested = new Map();
    for (const line of payload.items || []) {
      const index = Number(line.itemIndex);
      requested.set(index, (requested.get(index) || 0) + Number(line.quantity));
    }
    const items = [];
    for (const [itemIndex, quantity] of requested) {
      const source = order.items?.[itemIndex];
      const available = rules.items[itemIndex]?.remaining || 0;
      if (!source) throw new AppError('Sản phẩm đổi trả không thuộc đơn hàng này', 422);
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > available) {
        throw new AppError(`${source.name}: số lượng đổi trả tối đa là ${available}`, 422);
      }
      items.push({
        itemIndex,
        productId: source.productId || null,
        accessoryId: source.accessoryId || null,
        variantId: source.variantId || null,
        variantLabel: source.variantLabel || '',
        type: lineType(source),
        name: source.name,
        image: source.image || '',
        price: source.price,
        quantity,
      });
    }
    if (!items.length) throw new AppError('Vui lòng chọn sản phẩm cần đổi trả', 422);

    const refundAccount = {
      bankName: clean(payload.refundAccount?.bankName, 100),
      accountNumber: clean(payload.refundAccount?.accountNumber, 30),
      accountName: clean(payload.refundAccount?.accountName, 100),
    };
    if (type === 'return' && (!refundAccount.bankName || !/^\d{6,20}$/.test(refundAccount.accountNumber) || !refundAccount.accountName)) {
      throw new AppError('Vui lòng nhập tài khoản ngân hàng nhận tiền hoàn (ngân hàng, số tài khoản 6-20 chữ số, tên chủ tài khoản)', 422);
    }

    const itemsValue = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
    const fee = returnFee(type, itemsValue);
    return returnRequestRepository.create({
      code: `DT${order.orderNumber.slice(2)}-${requests.length + 1}`,
      orderId: order.id,
      orderNumber: order.orderNumber,
      userId: user.id,
      type,
      reason: payload.reason,
      description: clean(payload.description, 1000),
      items,
      itemsValue,
      fee,
      refundAmount: type === 'return' ? itemsValue - fee : 0,
      refundAccount: type === 'return' ? refundAccount : undefined,
      status: 'requested',
      history: [{ status: 'requested', at: now }],
    });
  }

  async listMine(user) {
    return returnRequestRepository.listForUser(user.id);
  }

  // The customer may withdraw a request the shop has not looked at yet.
  async cancelMine(id, user) {
    const request = await returnRequestRepository.findById(id);
    if (!request || request.userId !== user.id) throw new AppError('Không tìm thấy yêu cầu đổi trả', 404);
    if (request.status === 'cancelled') return request;
    if (request.status !== 'requested') {
      throw new AppError('Cửa hàng đã xử lý yêu cầu này nên bạn không thể huỷ. Vui lòng liên hệ hotline.', 400);
    }
    const updated = await returnRequestRepository.transition(id, 'requested', { status: 'cancelled' }, { status: 'cancelled', at: new Date() });
    if (!updated) throw new AppError('Yêu cầu vừa được cửa hàng cập nhật, vui lòng tải lại', 409);
    return updated;
  }

  async listAdmin(status = '') {
    return returnRequestRepository.listAdmin(status);
  }

  async updateStatus(id, { status, adminNote }) {
    const request = await returnRequestRepository.findById(id);
    if (!request) throw new AppError('Không tìm thấy yêu cầu đổi trả', 404);
    if (!nextReturnStatuses(request).includes(status)) {
      throw new AppError(
        `Không thể chuyển yêu cầu từ "${RETURN_STATUS_LABELS[request.status]}" sang "${RETURN_STATUS_LABELS[status] || status}"`,
        400,
      );
    }
    const note = clean(adminNote, 1000);
    if (status === 'rejected' && !note) throw new AppError('Vui lòng ghi lý do từ chối để báo cho khách', 422);

    const update = { status, ...(note ? { adminNote: note } : {}) };
    const entry = { status, note, at: new Date() };
    const updated = await withTransaction(async (session) => {
      // Refund: the order records the money paid back (revenue drops by it).
      if (status === 'refunded') {
        const order = await orderRepository.addRefund(request.orderId, request.refundAmount, session);
        if (!order) throw new AppError('Không tìm thấy đơn hàng của yêu cầu', 404);
      }
      // Exchange: a new unit of the same version leaves the stock.
      if (status === 'exchanged') {
        for (const item of request.items) {
          const itemId = item.type === 'accessory' ? item.accessoryId : item.productId;
          const taken = await catalogRepository(item.type).takeStock(itemId, item.quantity, session, item.variantId || null);
          if (!taken) {
            throw new AppError(`${item.name}${item.variantLabel ? ` (${item.variantLabel})` : ''} đã hết hàng nên chưa thể đổi máy mới`, 400);
          }
        }
      }
      const result = await returnRequestRepository.transition(id, request.status, update, entry, session);
      if (!result) throw new AppError('Yêu cầu vừa được cập nhật bởi người khác, vui lòng tải lại', 409);
      return result;
    });
    await notificationService.returnStatusChanged(updated);
    return updated;
  }
}

module.exports = new ReturnService();
