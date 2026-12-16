const crypto = require('crypto');
const AppError = require('../utils/AppError');
const env = require('../config/env');
const orderRepository = require('../repositories/orderRepository');
const paymentTransactionRepository = require('../repositories/paymentTransactionRepository');
const withTransaction = require('../utils/withTransaction');
const notificationService = require('./notificationService');
const { extractOrderNumber } = require('../utils/orderNumber');
const { extractSpecialOrderCode } = require('../utils/specialOrder');
const specialOrderService = require('./specialOrderService');

const SETTLED_PAYMENT_STATUSES = ['paid', 'refund_required', 'refunded'];

const safeEqual = (left, right) => {
  const a = Buffer.from(String(left));
  const b = Buffer.from(String(right));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

class PaymentService {
  getConfig() {
    const bank = {
      name: String(env.bank.name || '').trim(),
      bin: String(env.bank.bin || '').trim(),
      accountNumber: String(env.bank.accountNumber || '').trim(),
      accountName: String(env.bank.accountName || '').trim(),
    };
    const bankEnabled = Boolean(
      bank.name && bank.bin && bank.accountNumber && bank.accountName,
    );
    return {
      providers: {
        cod: { enabled: true },
        bank: {
          enabled: bankEnabled,
          ...(bankEnabled
            ? {
                autoConfirm: Boolean(env.sepay?.webhookApiKey),
                timeoutMinutes: env.bank.transferTimeoutMinutes,
                display: {
                  bankName: bank.name,
                  bankBin: bank.bin,
                  accountNumber: bank.accountNumber,
                  accountName: bank.accountName,
                },
              }
            : {}),
        },
      },
    };
  }

  async reconcileManualPayment(orderId, payload, actor) {
    const order = await orderRepository.findById(orderId);
    if (!order) throw new AppError('Không tìm thấy đơn hàng', 404);
    if (order.paymentMethod !== 'bank') {
      throw new AppError('Đơn hàng không dùng thanh toán thủ công', 409);
    }
    if (!['pending', 'failed'].includes(order.paymentStatus)) {
      throw new AppError('Thanh toán đã được đối soát', 409);
    }
    if (payload.status === order.paymentStatus) {
      throw new AppError('Thanh toán đã ở trạng thái này', 409);
    }

    const shouldConfirmOrder = payload.status === 'paid' && order.status === 'pending';
    // Money confirmed for a cancelled order must be refunded, the same rule the SePay webhook applies.
    const paidAfterCancel = payload.status === 'paid' && order.status === 'cancelled';
    const note = paidAfterCancel
      ? [payload.note, 'Đơn đã hủy trước khi xác nhận thanh toán, cần hoàn tiền cho khách.'].filter(Boolean).join(' ')
      : payload.note || '';
    const updatedOrder = await orderRepository.updateState(
      orderId,
      {
        paymentMethod: order.paymentMethod,
        paymentStatus: order.paymentStatus,
        status: order.status,
      },
      {
        paymentStatus: paidAfterCancel ? 'refund_required' : payload.status,
        paymentReference: payload.reference || '',
        paymentAudit: {
          confirmedBy: actor.id,
          confirmedAt: new Date(),
          note,
        },
        ...(shouldConfirmOrder ? { status: 'confirmed' } : {}),
      },
    );
    if (!updatedOrder) {
      throw new AppError('Trạng thái thanh toán vừa thay đổi. Vui lòng thử lại.', 409);
    }
    if (updatedOrder.paymentStatus === 'paid') await notificationService.paymentReceived(updatedOrder);
    return updatedOrder;
  }

  assertSepayAuthorized(authorization) {
    const apiKey = String(env.sepay?.webhookApiKey || '').trim();
    if (!apiKey) throw new AppError('SePay chưa được cấu hình', 503);
    const match = /^Apikey\s+(.+)$/i.exec(String(authorization || '').trim());
    if (!match || !safeEqual(match[1].trim(), apiKey)) {
      throw new AppError('Webhook SePay không hợp lệ', 401);
    }
  }

  // Money that reaches a cancelled order (in one or several transfers) has to go back to the customer.
  async recordTransferForCancelledOrder(order, transfer, session) {
    const { amount, reference, providerTransactionId, payload, orderNumber } = transfer;
    const earlier = await paymentTransactionRepository.sumAllTransfers(order.id, session);
    await paymentTransactionRepository.create({
      orderId: order.id,
      provider: 'sepay',
      method: 'bank',
      amount,
      reference,
      status: 'paid',
      providerTransactionId,
      bankCode: String(payload.gateway || ''),
      responseCode: 'CANCELLED_ORDER',
      rawResponse: payload,
      paidAt: new Date(),
    }, session);
    const received = earlier.total + amount;
    // The order is locked for this transaction, so its payment state can be overwritten safely
    // (a cancelled order that was already refunded needs a refund again for new money).
    const updatedOrder = await orderRepository.updateState(
      order.id,
      { status: 'cancelled' },
      {
        paymentStatus: 'refund_required',
        paymentReference: reference,
        paymentAudit: {
          confirmedBy: null,
          confirmedAt: new Date(),
          note: [
            order.paymentAudit?.note,
            `Nhận ${amount.toLocaleString('vi-VN')}đ (${reference}) sau khi đơn đã hủy, cần hoàn ${amount.toLocaleString('vi-VN')}đ này cho khách (tổng các lần chuyển cho đơn: ${received.toLocaleString('vi-VN')}đ, gồm cả khoản đã hoàn nếu có).`,
          ].filter(Boolean).join(' '),
        },
      },
      session,
    );
    if (!updatedOrder) {
      throw new AppError('Trạng thái thanh toán của đơn hàng vừa thay đổi. Vui lòng thử lại.', 409);
    }
    return { matched: true, orderNumber, paymentStatus: updatedOrder.paymentStatus, refundRequired: true };
  }

  extractOrderNumber(...texts) {
    return extractOrderNumber(...texts);
  }

  async processSepayWebhook(payload = {}, authorization = '') {
    this.assertSepayAuthorized(authorization);

    const providerTransactionId = String(payload.id ?? '').trim();
    const amount = Number(payload.transferAmount);
    if (!providerTransactionId || !Number.isFinite(amount) || amount <= 0) {
      throw new AppError('Dữ liệu webhook SePay không hợp lệ', 400);
    }
    if (String(payload.transferType || '').toLowerCase() !== 'in') {
      return { matched: false, reason: 'not_incoming' };
    }

    // Only money that reached the shop's own account settles an order (the SePay account may
    // watch several bank accounts).
    // Banks with virtual accounts report the main account in accountNumber and the VA in subAccount.
    const compact = (value) => String(value ?? '').replace(/\s+/g, '');
    const shopAccount = compact(env.bank.accountNumber);
    const receivingAccounts = [compact(payload.accountNumber), compact(payload.subAccount)].filter(Boolean);
    if (shopAccount && !receivingAccounts.includes(shopAccount)) {
      return { matched: false, reason: 'account_mismatch' };
    }

    const orderNumber = this.extractOrderNumber(payload.code, payload.content, payload.description);
    const reference = `SEPAY-${providerTransactionId}`;
    // A deposit for "Đặt hàng theo yêu cầu" carries the request code (YC...) instead of an order number.
    const specialOrderCode = orderNumber ? '' : extractSpecialOrderCode(payload.code, payload.content, payload.description);
    if (specialOrderCode) {
      return specialOrderService.applyTransfer({ code: specialOrderCode, amount, reference, providerTransactionId, payload });
    }
    if (!orderNumber) return { matched: false, reason: 'order_number_missing' };

    await paymentTransactionRepository.ensureIndexes();
    // Set when this transfer completes the payment; the customer is told after the transaction commits.
    let paidOrder = null;
    try {
      const result = await withTransaction(async (session) => {
        paidOrder = null;
        if (await paymentTransactionRepository.findByReference(reference, session)) {
          return { matched: true, duplicate: true, orderNumber };
        }

        const found = await orderRepository.findByOrderNumber(orderNumber, session);
        if (!found || found.paymentMethod !== 'bank') {
          return { matched: false, reason: 'order_not_found', orderNumber };
        }
        // Serialises concurrent webhooks (and cancellations) for this order, so split transfers
        // arriving together are summed against each other instead of each seeing a stale total.
        const order = await orderRepository.lockForPayment(found.id, session);

        // Any money reaching a cancelled order goes back to the customer, including transfers that
        // arrive after it was already flagged for a refund.
        if (order.status === 'cancelled') {
          return this.recordTransferForCancelledOrder(order, {
            amount, reference, providerTransactionId, payload, orderNumber,
          }, session);
        }

        const alreadySettled = SETTLED_PAYMENT_STATUSES.includes(order.paymentStatus);
        // Customers may split a payment over several transfers (daily bank limits), so earlier
        // short transfers count towards the total.
        const earlier = alreadySettled
          ? { total: 0, count: 0 }
          : await paymentTransactionRepository.sumPartialTransfers(order.id, session);
        const received = earlier.total + amount;
        const fullyPaid = !alreadySettled && received >= order.total;
        let responseCode = 'UNDERPAID';
        if (alreadySettled) responseCode = 'OVERPAID';
        else if (fullyPaid) responseCode = 'MATCHED';
        await paymentTransactionRepository.create({
          orderId: order.id,
          provider: 'sepay',
          method: 'bank',
          amount,
          reference,
          status: fullyPaid ? 'paid' : 'failed',
          providerTransactionId,
          bankCode: String(payload.gateway || ''),
          responseCode,
          rawResponse: payload,
          paidAt: fullyPaid ? new Date() : null,
        }, session);

        if (alreadySettled) {
          // Money for an order that is already settled (e.g. the QR was paid twice) must be refunded,
          // so it is written on the order where admins see the payment audit.
          const extra = `Nhận thêm ${amount.toLocaleString('vi-VN')}đ (${reference}) sau khi đơn đã thanh toán, cần hoàn cho khách.`;
          await orderRepository.updateState(order.id, {}, {
            'paymentAudit.note': [order.paymentAudit?.note, extra].filter(Boolean).join(' '),
          }, session);
          return { matched: true, orderNumber, paymentStatus: order.paymentStatus, duplicate: true, overpaid: true };
        }
        if (!fullyPaid) {
          return { matched: true, orderNumber, paymentStatus: order.paymentStatus, underpaid: true };
        }

        const updatedOrder = await orderRepository.updateState(
          order.id,
          { paymentStatus: { $nin: SETTLED_PAYMENT_STATUSES } },
          {
            paymentStatus: 'paid',
            paymentReference: reference,
            paymentAudit: {
              confirmedBy: null,
              confirmedAt: new Date(),
              note: earlier.count
                ? `Tự động xác nhận qua SePay (${payload.gateway || 'ngân hàng'}), đã nhận đủ qua ${earlier.count + 1} lần chuyển`
                : `Tự động xác nhận qua SePay (${payload.gateway || 'ngân hàng'})`,
            },
            ...(order.status === 'pending' ? { status: 'confirmed' } : {}),
          },
          session,
        );
        if (!updatedOrder) {
          throw new AppError('Trạng thái thanh toán của đơn hàng vừa thay đổi. Vui lòng thử lại.', 409);
        }
        paidOrder = updatedOrder;
        return { matched: true, orderNumber, paymentStatus: updatedOrder.paymentStatus };
      });
      if (paidOrder) await notificationService.paymentReceived(paidOrder);
      return result;
    } catch (error) {
      if (error?.code === 11000) return { matched: true, duplicate: true, orderNumber };
      throw error;
    }
  }
}

module.exports = new PaymentService();
