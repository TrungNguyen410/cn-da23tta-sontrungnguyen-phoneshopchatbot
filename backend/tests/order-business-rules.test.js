const request = require('supertest');
const env = require('../src/config/env');
const Order = require('../src/models/Order');
const PaymentTransaction = require('../src/models/PaymentTransaction');
const Product = require('../src/models/Product');
const Brand = require('../src/models/Brand');
const Category = require('../src/models/Category');
const Voucher = require('../src/models/Voucher');
const orderService = require('../src/services/orderService');
const { expireUnpaidBankOrders } = require('../src/jobs/expireUnpaidBankOrders');
const { app, createUser, login } = require('./helpers');

// Business rules added after comparing the shop with the large phone retailers (11/12/2026):
// unpaid bank-transfer orders expire, COD orders are paid on delivery, revenue counts on the
// delivery date and the dashboard shows delivered orders on their own.

const BANK = { name: 'Vietcombank', bin: '970436', accountNumber: '0123456789', accountName: 'PHONESHOPAI' };
const MINUTE = 60 * 1000;

const receiver = {
  fullName: 'Nguyễn Minh Khang',
  email: 'khang@example.com',
  phone: '0912345678',
  address: '12 Lê Lợi',
  province: 'Cần Thơ',
  ward: 'Phường Ninh Kiều',
};

const seedProduct = async (overrides = {}) => {
  const brand = await Brand.create({ name: 'Rule Brand', slug: 'rule-brand', active: true });
  const category = await Category.create({ name: 'Rule Cat', slug: 'rule-cat', active: true });
  return Product.create({
    _id: 'rule-phone',
    name: 'Rule Phone',
    brandId: brand.id,
    categoryId: category.id,
    price: 2000000,
    stock: 5,
    status: 'active',
    ...overrides,
  });
};

const customerToken = async () => {
  await createUser({ email: 'rules-buyer@test.com', phone: '0913131313' });
  return login('rules-buyer@test.com');
};

const adminToken = async () => {
  await createUser({ email: 'rules-admin@test.com', phone: '0900000000', role: 'admin' });
  return login('0900000000');
};

const placeOrder = (token, productId, overrides = {}) => request(app)
  .post('/api/orders')
  .set('Authorization', `Bearer ${token}`)
  .send({ items: [{ productId, quantity: 2 }], customer: receiver, ...overrides });

let orderSeq = 0;
const createOrder = (overrides = {}) => {
  orderSeq += 1;
  return Order.create({
    orderNumber: `TP26121100${String(orderSeq).padStart(2, '0')}`,
    subtotal: 1000000,
    total: 1000000,
    customer: receiver,
    ...overrides,
  });
};

const setStatus = (token, id, status) => request(app)
  .put(`/api/admin/orders/${id}/status`)
  .set('Authorization', `Bearer ${token}`)
  .send({ status });

describe('bank-transfer payment deadline (A1)', () => {
  const originalBank = { ...env.bank };

  beforeEach(() => {
    Object.assign(env.bank, BANK, { transferTimeoutMinutes: 15 });
  });

  afterEach(() => {
    Object.assign(env.bank, originalBank);
  });

  it('gives a bank-transfer order a 15-minute payment deadline and none to COD', async () => {
    const product = await seedProduct();
    const token = await customerToken();

    const bank = await placeOrder(token, product.id, { paymentMethod: 'bank' }).expect(201);
    const cod = await placeOrder(token, product.id, { paymentMethod: 'cod' }).expect(201);

    const created = new Date(bank.body.data.createdAt).getTime();
    const due = new Date(bank.body.data.paymentDueAt).getTime();
    expect(Math.abs(due - created - 15 * MINUTE)).toBeLessThan(5000);
    expect(cod.body.data.paymentDueAt).toBeNull();

    const config = await request(app).get('/api/payments/config').expect(200);
    expect(config.body.data.providers.bank.timeoutMinutes).toBe(15);
  });

  it('cancels an unpaid bank order after the deadline and puts its stock and voucher back', async () => {
    const product = await seedProduct();
    await Voucher.create({
      code: 'RULE50K',
      type: 'fixed',
      value: 50000,
      minOrder: 0,
      quantity: 10,
      used: 0,
      startDate: new Date(Date.now() - 24 * 60 * MINUTE),
      endDate: new Date(Date.now() + 24 * 60 * MINUTE),
      active: true,
    });
    const token = await customerToken();
    const placed = await placeOrder(token, product.id, { paymentMethod: 'bank', voucherCode: 'RULE50K' }).expect(201);
    expect((await Product.findById(product.id)).stock).toBe(3);
    expect((await Voucher.findOne({ code: 'RULE50K' })).used).toBe(1);

    // Not due yet: nothing happens.
    expect(await orderService.expireUnpaidBankOrders(new Date(Date.now() + 14 * MINUTE))).toEqual([]);
    expect((await Order.findById(placed.body.data.id)).status).toBe('pending');

    const expired = await orderService.expireUnpaidBankOrders(new Date(Date.now() + 16 * MINUTE));

    expect(expired).toEqual([placed.body.data.orderNumber]);
    const order = await Order.findById(placed.body.data.id);
    expect(order.status).toBe('cancelled');
    expect(order.cancelReason).toBe('payment_timeout');
    expect(order.paymentStatus).toBe('pending');
    expect((await Product.findById(product.id)).stock).toBe(5);
    expect((await Voucher.findOne({ code: 'RULE50K' })).used).toBe(0);
  });

  it('leaves paid, confirmed, COD and deadline-free orders alone', async () => {
    const past = new Date(Date.now() - MINUTE);
    const paid = await createOrder({ paymentMethod: 'bank', paymentStatus: 'paid', status: 'confirmed', paymentDueAt: past });
    const confirmed = await createOrder({ paymentMethod: 'bank', status: 'confirmed', paymentDueAt: past });
    const cod = await createOrder({ paymentMethod: 'cod', paymentDueAt: past });
    const legacy = await createOrder({ paymentMethod: 'bank' });

    expect(await orderService.expireUnpaidBankOrders(new Date())).toEqual([]);

    for (const order of [paid, confirmed, cod, legacy]) {
      // eslint-disable-next-line no-await-in-loop
      const current = await Order.findById(order.id);
      expect(current.status).toBe(order.status);
      expect(current.cancelReason).toBe('');
    }
  });

  it('flags money already received for refund when an underpaid order expires', async () => {
    const order = await createOrder({ paymentMethod: 'bank', paymentDueAt: new Date(Date.now() - MINUTE) });
    await PaymentTransaction.create({
      orderId: order.id, provider: 'sepay', method: 'bank', amount: 400000, reference: 'SEPAY-77', status: 'failed', responseCode: 'UNDERPAID',
    });

    await orderService.expireUnpaidBankOrders(new Date());

    const current = await Order.findById(order.id);
    expect(current.status).toBe('cancelled');
    expect(current.cancelReason).toBe('payment_timeout');
    expect(current.paymentStatus).toBe('refund_required');
  });

  it('keeps the job running when one sweep fails', async () => {
    const spy = jest.spyOn(orderService, 'expireUnpaidBankOrders').mockRejectedValueOnce(new Error('db down'));
    const logged = jest.spyOn(console, 'error').mockImplementation(() => {});

    await expect(expireUnpaidBankOrders()).resolves.toEqual([]);
    expect(logged).toHaveBeenCalled();

    spy.mockRestore();
    logged.mockRestore();
  });
});

describe('delivery rules (A2, A4)', () => {
  it('marks a COD order paid and records the delivery date when it is delivered', async () => {
    const token = await adminToken();
    const order = await createOrder({ paymentMethod: 'cod', status: 'shipping' });

    const delivered = await setStatus(token, order.id, 'delivered').expect(200);

    expect(delivered.body.data.paymentStatus).toBe('paid');
    expect(delivered.body.data.paymentAudit.note).toMatch(/COD/);
    expect(delivered.body.data.deliveredAt).toBeTruthy();

    const completed = await setStatus(token, order.id, 'completed').expect(200);
    expect(completed.body.data.deliveredAt).toBe(delivered.body.data.deliveredAt);
  });

  it('records the delivery date when a shipping order is completed directly', async () => {
    const token = await adminToken();
    const order = await createOrder({ paymentMethod: 'bank', paymentStatus: 'paid', status: 'shipping' });

    const completed = await setStatus(token, order.id, 'completed').expect(200);

    expect(completed.body.data.deliveredAt).toBeTruthy();
    expect(completed.body.data.paymentStatus).toBe('paid');
  });

  it('counts revenue on the delivery date, falling back to the order date', async () => {
    const token = await adminToken();
    await Order.create([
      // Ordered 30/11, delivered 02/12 (Vietnam time): December revenue.
      {
        orderNumber: 'TP2611300001',
        status: 'completed',
        subtotal: 3000000,
        total: 3000000,
        customer: receiver,
        createdAt: new Date('2026-11-30T03:00:00.000Z'),
        deliveredAt: new Date('2026-12-02T03:00:00.000Z'),
      },
      // Delivered before deliveredAt existed: counted on its order date.
      {
        orderNumber: 'TP2611100001',
        status: 'delivered',
        subtotal: 1000000,
        total: 1000000,
        customer: receiver,
        createdAt: new Date('2026-11-10T03:00:00.000Z'),
      },
    ]);

    const response = await request(app)
      .get('/api/admin/dashboard/revenue?year=2026&month=12')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body.data.monthly[10]).toBe(1000000);
    expect(response.body.data.monthly[11]).toBe(3000000);
    expect(response.body.data.daily[1]).toBe(3000000);
  });
});

describe('dashboard order status chart (A3)', () => {
  it('reports delivered orders as their own status', async () => {
    const token = await adminToken();
    await createOrder({ status: 'delivered' });
    await createOrder({ status: 'delivered' });
    await createOrder({ status: 'completed' });

    const response = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const counts = Object.fromEntries(response.body.data.orderStatus.map((row) => [row.status, row.count]));
    expect(counts).toEqual({
      pending: 0, confirmed: 0, shipping: 0, ready_for_pickup: 0, delivered: 2, completed: 1, cancelled: 0,
    });
  });
});
