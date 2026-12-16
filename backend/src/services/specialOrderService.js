const AppError = require('../utils/AppError');
const paymentTransactionRepository = require('../repositories/paymentTransactionRepository');
const settingRepository = require('../repositories/settingRepository');
const specialOrderRepository = require('../repositories/specialOrderRepository');
const notificationService = require('./notificationService');
const shippingService = require('./shippingService');
const withTransaction = require('../utils/withTransaction');
const { normalizeVietnamesePhone } = require('../utils/phone');
const { DAY_MS, vietnamDatePart } = require('../utils/vietnamTime');
const {
  CUSTOMER_CANCEL_STATUSES,
  DEPOSIT_STATUS_LABELS,
  MAX_OPEN_PER_CUSTOMER,
  NEXT_ADMIN_STATUSES,
  OPEN_STATUSES,
  QUOTE_VALID_DAYS,
  SPECIAL_ORDER_STATUS_LABELS,
  cancelOutcome,
  depositFor,
  depositPercentFrom,
  remainingFor,
} = require('../utils/specialOrder');

const DEPOSIT_PERCENT_KEY = 'specialOrderDepositPercent';
const clean = (value, max) => String(value ?? '').trim().slice(0, max);
const money = (value) => `${Number(value || 0).toLocaleString('vi-VN')}đ`;
const appendNote = (current, extra) => [current, extra].filter(Boolean).join('\n').slice(-2000);

// The request as the customer and the admin page see it, with the amounts worked out.
const present = (request) => (request ? {
  ...request,
  statusLabel: SPECIAL_ORDER_STATUS_LABELS[request.status] || request.status,
  depositStatusLabel: DEPOSIT_STATUS_LABELS[request.depositStatus] || request.depositStatus,
  // Still to transfer before the deposit is covered (shown with the QR code while quoted).
  depositDue: request.status === 'quoted' && request.quote
    ? Math.max(0, request.quote.depositAmount - (request.paidAmount || 0))
    : 0,
  remainingAmount: request.quote ? remainingFor(request) : 0,
} : null);

class SpecialOrderService {
  async depositPercent() {
    const [row] = await settingRepository.findAll({ key: DEPOSIT_PERCENT_KEY });
    return depositPercentFrom(row?.value);
  }

  async findOrFail(id, session) {
    const request = await specialOrderRepository.findById(id, session ? { session } : {});
    if (!request) throw new AppError('Không tìm thấy yêu cầu đặt hàng', 404);
    return request;
  }

  async ownRequest(id, user) {
    const request = await specialOrderRepository.findById(id);
    if (!request || request.userId !== user.id) throw new AppError('Không tìm thấy yêu cầu đặt hàng', 404);
    return request;
  }

  async notify(request, event) {
    await notificationService.specialOrderChanged(present(request), event);
  }

  // ----- Customer -----

  async create(payload, user, now = new Date()) {
    // Same rule as orders: the shop's own accounts do not buy.
    if (user.role === 'admin') throw new AppError('Tài khoản quản trị không thể đặt hàng. Vui lòng dùng tài khoản khách hàng.', 403);
    if ((await specialOrderRepository.countOpenForUser(user.id)) >= MAX_OPEN_PER_CUSTOMER) {
      throw new AppError(`Bạn đang có ${MAX_OPEN_PER_CUSTOMER} yêu cầu đặt hàng chưa xong. Vui lòng chờ cửa hàng xử lý trước khi gửi thêm.`, 429);
    }
    const customer = payload.customer || {};
    const phone = normalizeVietnamesePhone(customer.phone);
    if (!phone) throw new AppError('Số điện thoại nhận hàng không hợp lệ', 422);
    const datePart = vietnamDatePart(now);
    const sequence = await specialOrderRepository.nextSequence(datePart);
    const request = await specialOrderRepository.create({
      code: `YC${datePart}${String(sequence).padStart(4, '0')}`,
      userId: user.id,
      productName: clean(payload.productName, 150),
      variantNote: clean(payload.variantNote, 150),
      budget: Math.max(0, Math.round(Number(payload.budget) || 0)),
      note: clean(payload.note, 500),
      customer: {
        fullName: clean(customer.fullName, 120),
        email: clean(customer.email, 150).toLowerCase(),
        phone,
        address: clean(customer.address, 255),
        province: clean(customer.province, 100),
        ward: clean(customer.ward, 100),
      },
      source: payload.source === 'chatbot' ? 'chatbot' : 'web',
      status: 'requested',
      history: [{ status: 'requested', at: now }],
    });
    return present(request);
  }

  async listMine(user) {
    return (await specialOrderRepository.listForUser(user.id)).map(present);
  }

  async getMine(id, user) {
    return present(await this.ownRequest(id, user));
  }

  // Before the shop has ordered the phone the whole deposit comes back; after that the customer must
  // confirm that the deposit is lost (acceptForfeit). Once the phone is on its way only the shop cancels.
  async cancelMine(id, user, { reason = '', acceptForfeit = false } = {}) {
    const request = await this.ownRequest(id, user);
    if (request.status === 'cancelled') return present(request);
    if (!CUSTOMER_CANCEL_STATUSES.includes(request.status)) {
      throw new AppError('Máy đang được giao nên bạn không thể tự hủy. Vui lòng liên hệ hotline của cửa hàng.', 400);
    }
    const outcome = cancelOutcome(request, 'customer');
    if (outcome.keptAmount > 0 && !acceptForfeit) {
      throw new AppError(
        `Cửa hàng đã đặt máy với nhà cung cấp nên khi hủy bạn sẽ không được hoàn ${money(outcome.keptAmount)} tiền cọc. Vui lòng xác nhận nếu vẫn muốn hủy.`,
        409,
      );
    }
    const updated = await this.cancel(request, {
      by: 'customer',
      reason: clean(reason, 500) || 'Khách hủy yêu cầu',
      outcome,
    });
    return present(updated);
  }

  async setRefundAccount(id, user, account = {}) {
    const request = await this.ownRequest(id, user);
    if (request.depositStatus !== 'refund_required') {
      throw new AppError('Yêu cầu này không có khoản tiền cần hoàn', 400);
    }
    const refundAccount = {
      bankName: clean(account.bankName, 100),
      accountNumber: clean(account.accountNumber, 30).replace(/\s+/g, ''),
      accountName: clean(account.accountName, 100).toUpperCase(),
    };
    if (!refundAccount.bankName || !/^\d{6,20}$/.test(refundAccount.accountNumber) || !refundAccount.accountName) {
      throw new AppError('Vui lòng nhập ngân hàng, số tài khoản (6-20 chữ số) và tên chủ tài khoản', 422);
    }
    const updated = await specialOrderRepository.transition(id, { depositStatus: 'refund_required' }, { refundAccount });
    if (!updated) throw new AppError('Yêu cầu vừa được cập nhật, vui lòng tải lại', 409);
    return present(updated);
  }

  // ----- Admin -----

  async listAdmin(status = '') {
    return (await specialOrderRepository.listAdmin(status)).map(present);
  }

  // Price of the phone from the admin; shipping by the normal order rules unless the admin enters it
  // (an address the map service cannot place). A new quote may replace one the customer has not paid.
  async quote(id, payload = {}, now = new Date()) {
    const request = await this.findOrFail(id);
    if (!['requested', 'quoted'].includes(request.status)) {
      throw new AppError('Chỉ báo giá được yêu cầu đang chờ báo giá hoặc chờ đặt cọc', 400);
    }
    const price = Math.round(Number(payload.price));
    if (!Number.isFinite(price) || price < 1000) throw new AppError('Giá báo không hợp lệ', 422);
    let shippingFee = payload.shippingFee;
    if (shippingFee === undefined || shippingFee === null || shippingFee === '') {
      try {
        shippingFee = (await shippingService.quote(request.customer, price)).fee;
      } catch {
        throw new AppError('Chưa tính được phí giao về địa chỉ của khách. Vui lòng nhập phí giao hàng.', 422);
      }
    }
    shippingFee = Math.max(0, Math.round(Number(shippingFee) || 0));
    const depositPercent = await this.depositPercent();
    const quote = {
      price,
      shippingFee,
      depositPercent,
      depositAmount: depositFor(price, depositPercent),
      estimatedDays: Math.max(0, Math.round(Number(payload.estimatedDays) || 0)),
      note: clean(payload.note, 1000),
      quotedAt: now,
      expiresAt: new Date(now.getTime() + QUOTE_VALID_DAYS * DAY_MS),
    };
    // Money already received (sent before this quote) may cover the deposit at once.
    const covered = request.paidAmount > 0 && request.paidAmount >= quote.depositAmount;
    const update = covered
      ? { status: 'deposited', quote, depositStatus: 'paid', depositPaidAt: now }
      : { status: 'quoted', quote };
    const entry = {
      status: update.status,
      note: request.status === 'quoted' ? 'Cửa hàng cập nhật báo giá' : `Báo giá ${money(price)}, phí giao ${money(shippingFee)}`,
      at: now,
    };
    const updated = await specialOrderRepository.transition(
      id,
      { status: request.status, paidAmount: request.paidAmount },
      update,
      entry,
    );
    if (!updated) throw new AppError('Yêu cầu vừa được cập nhật, vui lòng tải lại', 409);
    await this.notify(updated, covered ? 'deposited' : 'quoted');
    return present(updated);
  }

  // deposited → ordered (shop ordered from its supplier) → shipping (phone arrived, out for delivery)
  // → completed (delivered, the rest collected).
  async advance(id, { status, note = '' } = {}) {
    const request = await this.findOrFail(id);
    if (!(NEXT_ADMIN_STATUSES[request.status] || []).includes(status)) {
      throw new AppError(
        `Không thể chuyển yêu cầu từ "${SPECIAL_ORDER_STATUS_LABELS[request.status]}" sang "${SPECIAL_ORDER_STATUS_LABELS[status] || status}"`,
        400,
      );
    }
    const updated = await specialOrderRepository.transition(
      id,
      { status: request.status },
      { status },
      { status, note: clean(note, 500), at: new Date() },
    );
    if (!updated) throw new AppError('Yêu cầu vừa được cập nhật, vui lòng tải lại', 409);
    await this.notify(updated, status);
    return present(updated);
  }

  // The shop cannot get the phone, or the customer gave up (by phone, or refused it at delivery).
  // Once the phone is ordered the admin says whose fault it is: refund, or keep the deposit.
  async cancelByAdmin(id, { reason, depositOutcome } = {}) {
    const request = await this.findOrFail(id);
    if (!OPEN_STATUSES.includes(request.status)) throw new AppError('Yêu cầu đã kết thúc, không thể hủy', 400);
    const text = clean(reason, 500);
    if (!text) throw new AppError('Vui lòng ghi lý do hủy để báo cho khách', 422);
    const ordered = ['ordered', 'shipping'].includes(request.status);
    if (ordered && request.paidAmount > 0 && !['refund', 'forfeit'].includes(depositOutcome)) {
      throw new AppError('Vui lòng chọn hoàn cọc hoặc không hoàn cọc', 422);
    }
    const updated = await this.cancel(request, {
      by: 'admin',
      reason: text,
      outcome: cancelOutcome(request, 'admin', depositOutcome),
    });
    return present(updated);
  }

  async cancel(request, { by, reason, outcome }, now = new Date()) {
    const kept = outcome.keptAmount ? ` Cửa hàng giữ ${money(outcome.keptAmount)} tiền cọc.` : '';
    const refund = outcome.refundAmount ? ` Cần hoàn ${money(outcome.refundAmount)} cho khách.` : '';
    const updated = await specialOrderRepository.transition(
      request.id,
      // The amount paid is part of the check, so a transfer that lands meanwhile is never lost.
      { status: request.status, paidAmount: request.paidAmount },
      {
        status: 'cancelled',
        cancelledBy: by,
        cancelReason: reason,
        depositStatus: outcome.depositStatus,
        refundAmount: outcome.refundAmount,
      },
      { status: 'cancelled', note: `${reason.replace(/[.\s]+$/, '')}.${kept}${refund}`, at: now },
    );
    if (!updated) throw new AppError('Yêu cầu vừa được cập nhật, vui lòng tải lại', 409);
    await this.notify(updated, 'cancelled');
    return updated;
  }

  // For transfers SePay did not report (or a shop without SePay): the admin checked the bank account.
  async confirmDeposit(id, { reference, note = '' } = {}, actor = null) {
    const ref = clean(reference, 150);
    if (!ref) throw new AppError('Vui lòng nhập mã giao dịch ngân hàng', 422);
    const updated = await withTransaction(async (session) => {
      const request = await specialOrderRepository.lockForPayment(id, session);
      if (!request) throw new AppError('Không tìm thấy yêu cầu đặt hàng', 404);
      if (request.status !== 'quoted') throw new AppError('Chỉ xác nhận cọc cho yêu cầu đang chờ đặt cọc', 400);
      const paidAmount = Math.max(request.paidAmount || 0, request.quote.depositAmount);
      const result = await specialOrderRepository.transition(
        id,
        { status: 'quoted' },
        {
          status: 'deposited',
          paidAmount,
          depositStatus: 'paid',
          depositPaidAt: new Date(),
          depositReference: ref,
          adminNote: appendNote(request.adminNote, `Xác nhận cọc thủ công (${ref})${actor?.fullName ? ` bởi ${actor.fullName}` : ''}${note ? `: ${clean(note, 300)}` : ''}`),
        },
        { status: 'deposited', note: `Nhận cọc ${money(paidAmount)} (${ref})`, at: new Date() },
        session,
      );
      if (!result) throw new AppError('Yêu cầu vừa được cập nhật, vui lòng tải lại', 409);
      return result;
    });
    await this.notify(updated, 'deposited');
    return present(updated);
  }

  async markRefunded(id, { reference } = {}) {
    const request = await this.findOrFail(id);
    if (request.depositStatus !== 'refund_required') throw new AppError('Yêu cầu này không có khoản tiền cần hoàn', 400);
    if (!request.refundAccount?.accountNumber) {
      throw new AppError('Khách chưa nhập tài khoản nhận tiền hoàn', 400);
    }
    const ref = clean(reference, 150);
    if (!ref) throw new AppError('Vui lòng nhập mã giao dịch chuyển tiền hoàn', 422);
    const updated = await specialOrderRepository.transition(
      id,
      { depositStatus: 'refund_required', refundAmount: request.refundAmount },
      { depositStatus: 'refunded', refundReference: ref, refundedAt: new Date() },
      { status: request.status, note: `Đã hoàn ${money(request.refundAmount)} (${ref})`, at: new Date() },
    );
    if (!updated) throw new AppError('Yêu cầu vừa được cập nhật, vui lòng tải lại', 409);
    await this.notify(updated, 'refunded');
    return present(updated);
  }

  // Quotes not covered within QUOTE_VALID_DAYS are cancelled; a part already paid is refunded.
  async expireQuotes(now = new Date()) {
    const expired = [];
    for (const request of await specialOrderRepository.findExpiredQuotes(now)) {
      const outcome = cancelOutcome(request, 'system');
      try {
        await this.cancel(request, {
          by: 'system',
          reason: `Quá hạn đặt cọc (${QUOTE_VALID_DAYS} ngày kể từ khi báo giá)`,
          outcome,
        }, now);
        expired.push(request.code);
      } catch (error) {
        // Paid or changed meanwhile: it is no longer an expired quote.
        if (error.statusCode !== 409) throw error;
      }
    }
    return expired;
  }

  // ----- SePay -----

  // Money reaching a request: the deposit while quoted (several transfers add up), the rest paid ahead
  // after that, and anything sent to a cancelled request is owed back.
  async applyTransfer({ code, amount, reference, providerTransactionId, payload = {} }) {
    await paymentTransactionRepository.ensureIndexes();
    let changed = null;
    try {
      const result = await withTransaction(async (session) => {
        changed = null;
        if (await paymentTransactionRepository.findByReference(reference, session)) {
          return { matched: true, duplicate: true, code };
        }
        const found = await specialOrderRepository.findByCode(code, session);
        if (!found) return { matched: false, reason: 'special_order_not_found', code };
        const request = await specialOrderRepository.lockForPayment(found.id, session);
        const now = new Date();
        const paidAmount = (request.paidAmount || 0) + amount;
        const received = `Nhận ${money(amount)} (${reference})`;
        let responseCode;
        let update = { paidAmount };
        let entry = null;
        let event = null;

        if (request.status === 'quoted' && paidAmount >= request.quote.depositAmount) {
          responseCode = 'MATCHED';
          update = { ...update, status: 'deposited', depositStatus: 'paid', depositPaidAt: now, depositReference: reference };
          entry = { status: 'deposited', note: `Đã nhận đủ cọc ${money(paidAmount)} qua SePay`, at: now };
          event = 'deposited';
        } else if (request.status === 'quoted') {
          responseCode = 'UNDERPAID';
          update.adminNote = appendNote(request.adminNote, `${received}, còn thiếu ${money(request.quote.depositAmount - paidAmount)} tiền cọc.`);
        } else if (request.status === 'requested') {
          responseCode = 'EARLY';
          update.adminNote = appendNote(request.adminNote, `${received} trước khi báo giá; số tiền này được tính vào cọc.`);
        } else if (request.status === 'cancelled') {
          responseCode = 'CANCELLED_ORDER';
          const owed = (request.depositStatus === 'refund_required' ? request.refundAmount : 0) + amount;
          update = { ...update, depositStatus: 'refund_required', refundAmount: owed };
          update.adminNote = appendNote(request.adminNote, `${received} sau khi yêu cầu đã hủy, cần hoàn cho khách.`);
          event = 'refund_due';
        } else {
          // Deposit already covered: the customer paid part of the rest ahead.
          const total = (request.quote?.price || 0) + (request.quote?.shippingFee || 0);
          responseCode = paidAmount > total ? 'OVERPAID' : 'PREPAID';
          update.adminNote = appendNote(
            request.adminNote,
            paidAmount > total
              ? `${received}, vượt tổng tiền ${money(paidAmount - total)}, cần hoàn cho khách.`
              : `${received}, trừ vào số tiền khách trả khi nhận hàng.`,
          );
        }

        await paymentTransactionRepository.create({
          orderId: request.id,
          targetType: 'special_order',
          provider: 'sepay',
          method: 'bank',
          amount,
          reference,
          status: responseCode === 'MATCHED' || responseCode === 'PREPAID' ? 'paid' : 'failed',
          providerTransactionId,
          bankCode: String(payload.gateway || ''),
          responseCode,
          rawResponse: payload,
          paidAt: now,
        }, session);
        const updated = await specialOrderRepository.transition(request.id, {}, update, entry, session);
        changed = event ? { request: updated, event } : null;
        return { matched: true, code, status: updated.status, depositStatus: updated.depositStatus, responseCode };
      });
      if (changed) await this.notify(changed.request, changed.event);
      return result;
    } catch (error) {
      if (error?.code === 11000) return { matched: true, duplicate: true, code };
      throw error;
    }
  }
}

module.exports = new SpecialOrderService();
module.exports.present = present;
module.exports.DEPOSIT_PERCENT_KEY = DEPOSIT_PERCENT_KEY;
