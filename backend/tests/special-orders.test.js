const request = require('supertest');
const { app, createUser, login } = require('./helpers');
const env = require('../src/config/env');
const geocodingService = require('../src/services/geocodingService');
const specialOrderService = require('../src/services/specialOrderService');
const Notification = require('../src/models/Notification');
const PaymentTransaction = require('../src/models/PaymentTransaction');
const Setting = require('../src/models/Setting');
const SpecialOrder = require('../src/models/SpecialOrder');
const { cancelOutcome, depositFor, extractSpecialOrderCode } = require('../src/utils/specialOrder');
const { extractOrderNumber } = require('../src/utils/orderNumber');

const API_KEY = 'sepay-test-key';
const DAY_MS = 24 * 60 * 60 * 1000;

const customer = {
  fullName: 'Nguyen Van A',
  email: 'a@example.com',
  phone: '0911111111',
  address: '12 Le Loi',
  province: 'TP. Hồ Chí Minh',
  ward: 'Phường Bến Thành',
};
const requestBody = (overrides = {}) => ({
  productName: 'Nokia 3310 (2026)',
  variantNote: 'Màu xanh',
  budget: 3000000,
  note: 'Cần trong tháng',
  source: 'chatbot',
  customer,
  ...overrides,
});

describe('Đặt hàng theo yêu cầu (special orders)', () => {
  const originalKey = env.sepay.webhookApiKey;
  let customerToken;
  let otherToken;
  let adminToken;

  beforeAll(() => {
    // The customer's ward is unknown on the map, so the normal shipping fee applies (40.000đ under
    // the 10 million threshold); the store's own ward is known.
    geocodingService.setGeocoder((query) => (String(query).startsWith('Phường Sài Gòn') ? { lat: 10.7769, lon: 106.7009 } : null));
  });

  afterAll(() => {
    geocodingService.setGeocoder(null);
    env.sepay.webhookApiKey = originalKey;
  });

  beforeEach(async () => {
    env.sepay.webhookApiKey = API_KEY;
    await createUser({ phone: '0911111111', email: 'customer@test.com', fullName: 'Khach Hang' });
    await createUser({ phone: '0922222222', email: 'other@test.com', fullName: 'Khach Khac' });
    await createUser({ phone: '0900000000', email: 'admin@test.com', role: 'admin', fullName: 'Quan Tri' });
    customerToken = await login('0911111111');
    otherToken = await login('0922222222');
    adminToken = await login('0900000000');
  });

  const asCustomer = (token = customerToken) => ({
    post: (url, body) => request(app).post(url).set('Authorization', `Bearer ${token}`).send(body),
    put: (url, body = {}) => request(app).put(url).set('Authorization', `Bearer ${token}`).send(body),
    get: (url) => request(app).get(url).set('Authorization', `Bearer ${token}`),
  });
  const asAdmin = () => asCustomer(adminToken);
  const create = async (overrides) => (await asCustomer().post('/api/special-orders', requestBody(overrides)).expect(201)).body.data;
  const quote = async (id, body = {}) => (await asAdmin().put(`/api/admin/special-orders/${id}/quote`, {
    price: 8000000, estimatedDays: 7, note: 'Hàng chính hãng', ...body,
  }).expect(200)).body.data;
  let transferId = 1000;
  const transfer = (content, amount, id = (transferId += 1)) => request(app)
    .post('/api/payments/sepay/webhook')
    .set('Authorization', `Apikey ${API_KEY}`)
    .send({ id, gateway: 'Vietcombank', content, transferType: 'in', transferAmount: amount, code: null, description: '' })
    .expect(200);
  const deposited = async (overrides) => {
    const created = await create(overrides);
    const quoted = await quote(created.id);
    await transfer(`${created.code} chuyen coc`, quoted.quote.depositAmount);
    return (await SpecialOrder.findById(created.id)).toJSON();
  };

  describe('rules', () => {
    it('reads request codes apart from order numbers', () => {
      expect(extractSpecialOrderCode('chuyen coc yc2612150001 nguyen van a')).toBe('YC2612150001');
      expect(extractSpecialOrderCode('TP2612150001')).toBe('');
      expect(extractOrderNumber('YC2612150001')).toBe('');
    });

    it('rounds the deposit up to the next 1.000đ', () => {
      expect(depositFor(8000000, 30)).toBe(2400000);
      expect(depositFor(9999500, 30)).toBe(3000000);
    });

    it('keeps only the deposit when the customer withdraws after the phone was ordered', () => {
      const base = { quote: { depositAmount: 2400000 }, paidAmount: 3000000 };
      expect(cancelOutcome({ ...base, status: 'deposited' }, 'customer'))
        .toEqual({ depositStatus: 'refund_required', refundAmount: 3000000, keptAmount: 0 });
      expect(cancelOutcome({ ...base, status: 'ordered' }, 'customer'))
        .toEqual({ depositStatus: 'refund_required', refundAmount: 600000, keptAmount: 2400000 });
      expect(cancelOutcome({ ...base, paidAmount: 2400000, status: 'shipping' }, 'admin', 'forfeit'))
        .toEqual({ depositStatus: 'forfeited', refundAmount: 0, keptAmount: 2400000 });
      expect(cancelOutcome({ ...base, status: 'ordered' }, 'admin', 'refund'))
        .toEqual({ depositStatus: 'refund_required', refundAmount: 3000000, keptAmount: 0 });
      expect(cancelOutcome({ status: 'quoted', paidAmount: 0 }, 'system')).toEqual({ depositStatus: 'none', refundAmount: 0, keptAmount: 0 });
    });
  });

  describe('customer request', () => {
    it('needs a logged-in account and a complete form', async () => {
      await request(app).post('/api/special-orders').send(requestBody()).expect(401);
      const invalid = await asCustomer().post('/api/special-orders', requestBody({ productName: '', customer: { ...customer, phone: '123' } })).expect(422);
      expect(JSON.stringify(invalid.body)).toContain('tên máy');
    });

    it('creates a request with its own code and lists it for its owner only', async () => {
      const created = await create();
      expect(created).toMatchObject({
        productName: 'Nokia 3310 (2026)',
        status: 'requested',
        statusLabel: 'Chờ báo giá',
        depositStatus: 'none',
        source: 'chatbot',
        paidAmount: 0,
      });
      expect(created.code).toMatch(/^YC\d{10}$/);
      const second = await create({ productName: 'Pixel 11 Pro' });
      expect(Number(second.code.slice(-4))).toBe(Number(created.code.slice(-4)) + 1);

      expect((await asCustomer().get('/api/special-orders/mine').expect(200)).body.data).toHaveLength(2);
      expect((await asCustomer(otherToken).get('/api/special-orders/mine').expect(200)).body.data).toHaveLength(0);
      await asCustomer(otherToken).get(`/api/special-orders/${created.id}`).expect(404);
      await asCustomer(otherToken).put(`/api/special-orders/${created.id}/cancel`).expect(404);
    });

    it('limits how many open requests one customer may have', async () => {
      for (let index = 0; index < 5; index += 1) await create({ productName: `May so ${index}` });
      await asCustomer().post('/api/special-orders', requestBody()).expect(429);
    });

    it('is managed by admins only, and admins cannot request a phone for themselves', async () => {
      await asCustomer().get('/api/admin/special-orders').expect(403);
      const response = await asAdmin().post('/api/special-orders', requestBody()).expect(403);
      expect(response.body.message).toContain('Tài khoản quản trị không thể đặt hàng');
    });
  });

  describe('quote and deposit', () => {
    it('quotes the phone, adds shipping by the order rules and asks for a 30% deposit within 3 days', async () => {
      const created = await create();
      const before = Date.now();
      const quoted = await quote(created.id);
      expect(quoted).toMatchObject({
        status: 'quoted',
        quote: { price: 8000000, shippingFee: 40000, depositPercent: 30, depositAmount: 2400000, estimatedDays: 7 },
        depositDue: 2400000,
        remainingAmount: 8040000,
      });
      const expiresIn = new Date(quoted.quote.expiresAt).getTime() - before;
      expect(expiresIn).toBeGreaterThanOrEqual(3 * DAY_MS - 1000);
      expect(expiresIn).toBeLessThanOrEqual(3 * DAY_MS + 5000);
      const notice = await Notification.findOne({ type: 'special_order' });
      expect(notice.title).toContain(created.code);
      expect(notice.message).toContain('2.400.000đ');

      // Over the free-shipping threshold, and with an admin-entered fee.
      expect((await quote(created.id, { price: 12000000 })).quote.shippingFee).toBe(0);
      expect((await quote(created.id, { price: 8000000, shippingFee: 25000 })).quote.shippingFee).toBe(25000);
    });

    it('uses the deposit rate set by the shop', async () => {
      await Setting.create({ key: 'specialOrderDepositPercent', value: 20 });
      const created = await create();
      expect((await quote(created.id)).quote).toMatchObject({ depositPercent: 20, depositAmount: 1600000 });
    });

    it('adds split SePay transfers up to the deposit and ignores a repeated transfer', async () => {
      const created = await create();
      await quote(created.id);
      const first = await transfer(`${created.code} coc lan 1`, 1000000, 501);
      expect(first.body.data).toMatchObject({ matched: true, status: 'quoted', responseCode: 'UNDERPAID' });
      const repeated = await transfer(`${created.code} coc lan 1`, 1000000, 501);
      expect(repeated.body.data).toMatchObject({ duplicate: true });

      const mine = (await asCustomer().get(`/api/special-orders/${created.id}`).expect(200)).body.data;
      expect(mine).toMatchObject({ paidAmount: 1000000, depositDue: 1400000 });

      const second = await transfer(`thanhtoan${created.code}`, 1400000, 502);
      expect(second.body.data).toMatchObject({ status: 'deposited', depositStatus: 'paid', responseCode: 'MATCHED' });
      const saved = await SpecialOrder.findById(created.id);
      expect(saved.paidAmount).toBe(2400000);
      expect(saved.depositReference).toBe('SEPAY-502');
      expect(await PaymentTransaction.countDocuments({ orderId: created.id, targetType: 'special_order' })).toBe(2);
      expect(await Notification.findOne({ title: `Đã nhận cọc yêu cầu ${created.code}` })).not.toBeNull();
    });

    it('reports a code that matches no request', async () => {
      const response = await transfer('YC2612159999 coc', 500000);
      expect(response.body.data).toMatchObject({ matched: false, reason: 'special_order_not_found' });
    });

    it('lets an admin confirm a deposit checked in the bank account', async () => {
      const created = await create();
      await asAdmin().put(`/api/admin/special-orders/${created.id}/deposit`, { reference: 'FT123' }).expect(400);
      await quote(created.id);
      const confirmed = (await asAdmin().put(`/api/admin/special-orders/${created.id}/deposit`, { reference: 'FT123' }).expect(200)).body.data;
      expect(confirmed).toMatchObject({ status: 'deposited', depositStatus: 'paid', paidAmount: 2400000, depositReference: 'FT123' });
    });

    it('counts money sent before the quote towards the deposit', async () => {
      const created = await create();
      expect((await transfer(`${created.code}`, 2500000)).body.data).toMatchObject({ status: 'requested', responseCode: 'EARLY' });
      expect(await quote(created.id)).toMatchObject({ status: 'deposited', depositStatus: 'paid', paidAmount: 2500000 });
    });
  });

  describe('after the deposit', () => {
    it('goes step by step to delivery, collecting the rest on delivery', async () => {
      const paid = await deposited();
      const url = `/api/admin/special-orders/${paid.id}/status`;
      await asAdmin().put(url, { status: 'shipping' }).expect(400);
      await asAdmin().put(url, { status: 'ordered' }).expect(200);
      // Part of the rest paid ahead lowers what is collected on delivery.
      expect((await transfer(`${paid.code} tra them`, 600000)).body.data).toMatchObject({ responseCode: 'PREPAID' });
      const shipping = (await asAdmin().put(url, { status: 'shipping' }).expect(200)).body.data;
      expect(shipping.remainingAmount).toBe(8040000 - 3000000);
      expect((await Notification.findOne({ title: /đang được giao/ })).message).toContain('5.040.000đ');
      await asCustomer().put(`/api/special-orders/${paid.id}/cancel`).expect(400);
      expect((await asAdmin().put(url, { status: 'completed' }).expect(200)).body.data.status).toBe('completed');
      await asAdmin().put(`/api/admin/special-orders/${paid.id}/cancel`, { reason: 'Thu' }).expect(400);
    });

    it('refunds the whole deposit when the customer cancels before the shop orders the phone', async () => {
      const paid = await deposited();
      const cancelled = (await asCustomer().put(`/api/special-orders/${paid.id}/cancel`, { reason: 'Đổi ý' }).expect(200)).body.data;
      expect(cancelled).toMatchObject({ status: 'cancelled', cancelledBy: 'customer', depositStatus: 'refund_required', refundAmount: 2400000 });
    });

    it('asks the customer to accept losing the deposit once the phone is ordered', async () => {
      const paid = await deposited();
      await asAdmin().put(`/api/admin/special-orders/${paid.id}/status`, { status: 'ordered' }).expect(200);
      const warning = await asCustomer().put(`/api/special-orders/${paid.id}/cancel`).expect(409);
      expect(warning.body.message).toContain('không được hoàn 2.400.000đ');
      const cancelled = (await asCustomer().put(`/api/special-orders/${paid.id}/cancel`, { acceptForfeit: true }).expect(200)).body.data;
      expect(cancelled).toMatchObject({ status: 'cancelled', depositStatus: 'forfeited', refundAmount: 0 });
    });

    it('makes the admin say whether the deposit is refunded once the phone is ordered', async () => {
      const paid = await deposited();
      await asAdmin().put(`/api/admin/special-orders/${paid.id}/status`, { status: 'ordered' }).expect(200);
      const url = `/api/admin/special-orders/${paid.id}/cancel`;
      await asAdmin().put(url, { reason: 'Nhà cung cấp hết hàng' }).expect(422);
      const cancelled = (await asAdmin().put(url, { reason: 'Nhà cung cấp hết hàng', depositOutcome: 'refund' }).expect(200)).body.data;
      expect(cancelled).toMatchObject({ cancelledBy: 'admin', depositStatus: 'refund_required', refundAmount: 2400000 });
      expect((await Notification.findOne({ title: `Yêu cầu ${paid.code} đã hủy` })).message).toContain('nhập tài khoản nhận tiền');
    });

    it('takes the refund account from the customer before the admin records the refund', async () => {
      const paid = await deposited();
      await asCustomer().put(`/api/special-orders/${paid.id}/refund-account`, { bankName: 'VCB', accountNumber: '0123456789', accountName: 'A' }).expect(400);
      await asCustomer().put(`/api/special-orders/${paid.id}/cancel`).expect(200);
      const refundedUrl = `/api/admin/special-orders/${paid.id}/refunded`;
      await asAdmin().put(refundedUrl, { reference: 'FT999' }).expect(400);

      await asCustomer().put(`/api/special-orders/${paid.id}/refund-account`, { bankName: 'VCB', accountNumber: '12ab', accountName: 'A' }).expect(422);
      await asCustomer(otherToken).put(`/api/special-orders/${paid.id}/refund-account`, { bankName: 'VCB', accountNumber: '0123456789', accountName: 'B' }).expect(404);
      const withAccount = (await asCustomer().put(`/api/special-orders/${paid.id}/refund-account`, {
        bankName: 'Vietcombank', accountNumber: '0123 456 789', accountName: 'nguyen van a',
      }).expect(200)).body.data;
      expect(withAccount.refundAccount).toEqual({ bankName: 'Vietcombank', accountNumber: '0123456789', accountName: 'NGUYEN VAN A' });

      const refunded = (await asAdmin().put(refundedUrl, { reference: 'FT999' }).expect(200)).body.data;
      expect(refunded).toMatchObject({ depositStatus: 'refunded', refundReference: 'FT999' });
      expect((await Notification.findOne({ title: `Đã hoàn tiền cho yêu cầu ${paid.code}` })).message).toContain('2.400.000đ');
    });

    it('owes back money that reaches a cancelled request', async () => {
      const created = await create();
      await quote(created.id);
      await asCustomer().put(`/api/special-orders/${created.id}/cancel`).expect(200);
      const late = await transfer(`${created.code}`, 2400000);
      expect(late.body.data).toMatchObject({ depositStatus: 'refund_required', responseCode: 'CANCELLED_ORDER' });
      const saved = await SpecialOrder.findById(created.id);
      expect(saved.refundAmount).toBe(2400000);
    });
  });

  describe('quote expiry', () => {
    it('cancels quotes not paid within 3 days and refunds a part already paid', async () => {
      const unpaid = await create();
      const partly = await create({ productName: 'Pixel 11' });
      await quote(unpaid.id);
      await quote(partly.id);
      await transfer(`${partly.code}`, 1000000);
      const kept = await create({ productName: 'Xperia 2' });
      await quote(kept.id);

      expect(await specialOrderService.expireQuotes(new Date(Date.now() + DAY_MS))).toEqual([]);
      await SpecialOrder.updateOne({ _id: kept.id }, { 'quote.expiresAt': new Date(Date.now() + 10 * DAY_MS) });
      const expired = await specialOrderService.expireQuotes(new Date(Date.now() + 4 * DAY_MS));
      expect(expired.sort()).toEqual([unpaid.code, partly.code].sort());

      expect(await SpecialOrder.findById(unpaid.id)).toMatchObject({ status: 'cancelled', cancelledBy: 'system', depositStatus: 'none' });
      expect(await SpecialOrder.findById(partly.id)).toMatchObject({ status: 'cancelled', depositStatus: 'refund_required', refundAmount: 1000000 });
      expect((await SpecialOrder.findById(kept.id)).status).toBe('quoted');
    });
  });

  it('lists requests for the admin, filtered by status', async () => {
    const first = await create();
    await create({ productName: 'Pixel 11' });
    await quote(first.id);
    const quoted = (await asAdmin().get('/api/admin/special-orders?status=quoted').expect(200)).body.data;
    expect(quoted.map((item) => item.id)).toEqual([first.id]);
    expect((await asAdmin().get('/api/admin/special-orders').expect(200)).body.data).toHaveLength(2);
    await asAdmin().get('/api/admin/special-orders?status=bad').expect(422);
  });
});
