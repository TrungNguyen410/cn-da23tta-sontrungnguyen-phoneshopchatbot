const request = require('supertest');
const env = require('../src/config/env');
const Order = require('../src/models/Order');
const PaymentTransaction = require('../src/models/PaymentTransaction');
const Product = require('../src/models/Product');
const Brand = require('../src/models/Brand');
const Category = require('../src/models/Category');
const Voucher = require('../src/models/Voucher');
const orderService = require('../src/services/orderService');
const paymentService = require('../src/services/paymentService');
const voucherRepository = require('../src/repositories/voucherRepository');
const geocodingService = require('../src/services/geocodingService');
const { vietnamDatePart, vietnamDayEnd, vietnamDayStart } = require('../src/utils/vietnamTime');
const { app, createUser, login } = require('./helpers');

const BANK = { name: 'Vietcombank', bin: '970436', accountNumber: '0123456789', accountName: 'PHONESHOPAI' };

const seedProduct = async (id, overrides = {}) => {
  const brand = await Brand.create({ name: `Brand ${id}`, slug: `brand-${id}`, active: true });
  const category = await Category.create({ name: `Cat ${id}`, slug: `cat-${id}`, active: true });
  return Product.create({
    _id: id, name: 'Rule Phone', brandId: brand.id, categoryId: category.id, price: 2000000, stock: 5, status: 'active', ...overrides,
  });
};

const customer = (overrides = {}) => ({
  fullName: 'Nguyễn Minh Khang',
  phone: '0912345678',
  address: '12 Lê Lợi',
  province: 'Cần Thơ',
  ward: 'Phường Ninh Kiều',
  ...overrides,
});

const createBankOrder = (overrides = {}) => Order.create({
  orderNumber: 'TP2611200001',
  subtotal: 10000000,
  total: 10000000,
  paymentMethod: 'bank',
  customer: customer(),
  ...overrides,
});

describe('order and payment rules from the code review', () => {
  const originalBank = { ...env.bank };

  afterEach(() => {
    Object.assign(env.bank, originalBank);
    geocodingService.setGeocoder(null);
  });

  it('marks a cancelled bank order for refund when partial transfers were already received', async () => {
    const order = await createBankOrder({ status: 'pending' });
    await PaymentTransaction.create({
      orderId: order.id, provider: 'sepay', method: 'bank', amount: 4000000, reference: 'SEPAY-1', status: 'failed', responseCode: 'UNDERPAID',
    });

    const cancelled = await orderService.cancelOrder(order.id, { role: 'admin' });

    expect(cancelled.status).toBe('cancelled');
    expect(cancelled.paymentStatus).toBe('refund_required');
    expect(cancelled.paymentAudit.note).toContain('4.000.000đ');
  });

  it('keeps a cancelled bank order without transfers as pending payment', async () => {
    const order = await createBankOrder();
    const cancelled = await orderService.cancelOrder(order.id, { role: 'admin' });
    expect(cancelled.paymentStatus).toBe('pending');
  });

  it('turns an admin "paid" confirmation of a cancelled order into a refund', async () => {
    const order = await createBankOrder({ status: 'cancelled' });
    const updated = await paymentService.reconcileManualPayment(order.id, { status: 'paid', reference: 'FT123' }, { id: 'admin-1' });
    expect(updated.status).toBe('cancelled');
    expect(updated.paymentStatus).toBe('refund_required');
    expect(updated.paymentAudit.note).toContain('cần hoàn tiền');
  });

  it('does not ship an unpaid bank-transfer order', async () => {
    const order = await createBankOrder({ status: 'confirmed' });
    await expect(orderService.updateStatus(order.id, 'shipping')).rejects.toThrow('chưa được thanh toán');

    await Order.updateOne({ _id: order.id }, { paymentStatus: 'paid' });
    const shipped = await orderService.updateStatus(order.id, 'shipping');
    expect(shipped.status).toBe('shipping');
  });

  it('still ships cash-on-delivery orders before payment', async () => {
    const order = await createBankOrder({ status: 'confirmed', paymentMethod: 'cod' });
    expect((await orderService.updateStatus(order.id, 'shipping')).status).toBe('shipping');
  });

  it('rejects bank-transfer checkout when bank transfer is not configured', async () => {
    Object.assign(env.bank, { name: '', bin: '', accountNumber: '', accountName: '' });
    await createUser({ email: 'bank-off@test.com', phone: '0912345678' });
    const token = await login('0912345678');
    const product = await seedProduct('bank-off-phone');

    const response = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ items: [{ productId: product.id, quantity: 1 }], customer: customer(), paymentMethod: 'bank' })
      .expect(422);

    expect(response.body.message).toContain('chưa bật thanh toán chuyển khoản');
    expect((await Product.findById(product.id)).stock).toBe(5);
  });

  it('accepts an order from an account without email', async () => {
    Object.assign(env.bank, BANK);
    await createUser({ email: 'no-email-holder@test.com', phone: '0912345678' });
    const token = await login('0912345678');
    const product = await seedProduct('no-email-phone');

    const response = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ items: [{ productId: product.id, quantity: 1 }], customer: customer() })
      .expect(201);

    expect(response.body.data.customer.email).toBe('');
    // Outside the free-shipping radius (no geocoder in tests): flat fee.
    expect(response.body.data.shippingFee).toBe(40000);
  });

  it('waives the whole shipping fee with FREESHIP and refuses it when shipping is already free', async () => {
    await createUser({ email: 'freeship@test.com', phone: '0912345678' });
    const token = await login('0912345678');
    const product = await seedProduct('freeship-phone');
    await Voucher.create({
      code: 'FREESHIP', type: 'shipping', value: 0, minOrder: 500000, quantity: 10, startDate: '2026-01-01', endDate: '2099-12-31', active: true,
    });
    const order = (body) => request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ items: [{ productId: product.id, quantity: 1 }], customer: customer(), voucherCode: 'FREESHIP', ...body });

    const far = await order().expect(201);
    expect(far.body.data).toMatchObject({ shippingFee: 40000, discount: 40000, total: 2000000 });

    geocodingService.setGeocoder(() => ({ lat: 10.03, lon: 105.78 }));
    const near = await order({ customer: customer({ phone: '0912345678' }) }).expect(422);
    expect(near.body.message).toContain('miễn phí vận chuyển');
    expect((await Voucher.findOne({ code: 'FREESHIP' })).used).toBe(1);
    // A shipping voucher with an amount (e.g. a 20.000đ gift) only takes that much off.
    expect(orderService.calculateDiscount({ type: 'shipping', value: 20000 }, 2000000, 40000)).toBe(20000);
  });

  it('takes orders while the map service is down unless the fee depends on the distance', async () => {
    await createUser({ email: 'map-down@test.com', phone: '0912345678' });
    const token = await login('0912345678');
    const cheap = await seedProduct('map-down-cheap');
    const premium = await seedProduct('map-down-premium', { price: 34990000 });
    geocodingService.setGeocoder(() => { throw new Error('HTTP 429'); });
    const order = (product, place) => request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ items: [{ productId: product.id, quantity: 1 }], customer: customer(place) });
    const home = { province: 'TP. Hồ Chí Minh', ward: 'Phường Sài Gòn' };

    expect((await order(premium, home).expect(201)).body.data).toMatchObject({ shippingFee: 0, total: 34990000 });
    expect((await order(cheap, { province: 'Cần Thơ', ward: 'Phường Ninh Kiều' }).expect(201)).body.data.shippingFee).toBe(40000);
    await order(cheap, home).expect(503);
    expect((await Product.findById(cheap.id)).stock).toBe(4);
  });

  it('validates admin vouchers and ignores system-managed fields', async () => {
    await createUser({ email: 'voucher-admin@test.com', phone: '0900000000', role: 'admin' });
    const token = await login('0900000000');
    const create = (body) => request(app).post('/api/admin/vouchers').set('Authorization', `Bearer ${token}`).send({
      code: 'RULE', type: 'percent', value: 10, startDate: '2026-11-01', endDate: '2026-11-30', ...body,
    });

    await create({ value: 150 }).expect(422);
    await create({ endDate: '2026-10-01' }).expect(422);
    const created = await create({ used: 99, assignedUserId: 'someone' }).expect(201);
    expect(created.body.data).toMatchObject({ used: 0, assignedUserId: null });

    await request(app).put(`/api/admin/vouchers/${created.body.data.id}`).set('Authorization', `Bearer ${token}`)
      .send({ endDate: '2026-10-15' }).expect(422);
    const updated = await request(app).put(`/api/admin/vouchers/${created.body.data.id}`).set('Authorization', `Bearer ${token}`)
      .send({ used: 5, quantity: 3 }).expect(200);
    expect(updated.body.data).toMatchObject({ used: 0, quantity: 3 });
  });

  it('keeps adding up money that arrives after a cancelled order was flagged for refund', async () => {
    const originalKey = env.sepay.webhookApiKey;
    env.sepay.webhookApiKey = 'sepay-test-key';
    try {
      const order = await createBankOrder({ status: 'pending' });
      const transfer = (id, transferAmount) => request(app)
        .post('/api/payments/sepay/webhook')
        .set('Authorization', 'Apikey sepay-test-key')
        .send({ id, transferType: 'in', transferAmount, content: 'TP2611200001' });

      await transfer(701, 5000000).expect(200);
      await orderService.cancelOrder(order.id, { role: 'admin' });
      const late = await transfer(702, 5000000).expect(200);

      expect(late.body.data).toMatchObject({ refundRequired: true });
      const saved = await Order.findById(order.id);
      expect(saved.paymentStatus).toBe('refund_required');
      expect(saved.paymentAudit.note).toContain('cần hoàn 5.000.000đ này');
      expect(saved.paymentAudit.note).toContain('tổng các lần chuyển cho đơn: 10.000.000đ');
      expect(saved.paymentAudit.note).not.toContain('sau khi đơn đã thanh toán');
    } finally {
      env.sepay.webhookApiKey = originalKey;
    }
  });

  it('still returns an existing bank order on retry after bank transfer was switched off', async () => {
    Object.assign(env.bank, BANK);
    await createUser({ email: 'retry@test.com', phone: '0912345678' });
    const token = await login('0912345678');
    const product = await seedProduct('retry-phone');
    const place = () => request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', 'retry-key-1')
      .send({ items: [{ productId: product.id, quantity: 1 }], customer: customer(), paymentMethod: 'bank' });

    const first = await place().expect(201);
    Object.assign(env.bank, { name: '', bin: '', accountNumber: '', accountName: '' });
    const retry = await place().expect(201);
    expect(retry.body.data.id).toBe(first.body.data.id);
  });

  it('limits the quantity of one line by stock only, not by a fixed cap', async () => {
    await createUser({ email: 'bulk@test.com', phone: '0912345678' });
    const token = await login('0912345678');
    const product = await seedProduct('bulk-phone', { stock: 30 });
    const place = (quantity) => request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .send({ items: [{ productId: product.id, quantity }], customer: customer(), paymentMethod: 'cod' });

    const order = await place(25).expect(201);
    expect(order.body.data.items[0].quantity).toBe(25);

    const tooMany = await place(6).expect(400);
    expect(tooMany.body.message).toMatch(/không đủ số lượng tồn kho/);
  });

  it('uses the Vietnam calendar for voucher validity and order numbers', async () => {
    // 31/12/2026 23:30 Vietnam = 16:30 UTC; 01/01/2027 06:30 Vietnam = 31/12/2026 23:30 UTC.
    const lastEvening = new Date('2026-12-31T16:30:00Z');
    const nextMorning = new Date('2026-12-31T23:30:00Z');
    expect(vietnamDatePart(nextMorning)).toBe('270101');
    expect(vietnamDayStart(nextMorning).toISOString()).toBe('2026-12-31T17:00:00.000Z');
    expect(vietnamDayEnd(lastEvening).toISOString()).toBe('2026-12-31T16:59:59.999Z');

    await Voucher.create({ code: 'NEWYEAR', type: 'fixed', value: 100000, quantity: 10, startDate: '2027-01-01', endDate: '2027-01-01', active: true });
    await Voucher.create({ code: 'OLDYEAR', type: 'fixed', value: 100000, quantity: 10, startDate: '2026-12-01', endDate: '2026-12-31', active: true });

    expect(await voucherRepository.reserve('OLDYEAR', 1000000, lastEvening)).not.toBeNull();
    expect(await voucherRepository.reserve('OLDYEAR', 1000000, nextMorning)).toBeNull();
    expect(await voucherRepository.reserve('NEWYEAR', 1000000, lastEvening)).toBeNull();
    expect(await voucherRepository.reserve('NEWYEAR', 1000000, nextMorning)).not.toBeNull();
  });
});
