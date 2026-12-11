const request = require('supertest');
const Brand = require('../src/models/Brand');
const Category = require('../src/models/Category');
const Notification = require('../src/models/Notification');
const Order = require('../src/models/Order');
const Product = require('../src/models/Product');
const chatTools = require('../src/services/chatTools');
const orderRepository = require('../src/repositories/orderRepository');
const { app, createUser, login } = require('./helpers');

// Return / exchange requests (Phase 4, 11/12/2026). Rules from the shop's policy: exchange a
// defective phone within 30 days of delivery, return within 7 days for a 10% fee.

const DAY = 24 * 60 * 60 * 1000;
const receiver = { fullName: 'Phạm An', email: 'an@example.com', phone: '0912345678', address: '1 Lê Lợi', province: 'Cần Thơ', ward: 'Phường Ninh Kiều' };
const bank = { bankName: 'Vietcombank', accountNumber: '0123456789', accountName: 'PHAM AN' };

let customer;
let customerToken;
let adminToken;

const setup = async () => {
  const brand = await Brand.create({ name: 'Return Brand', slug: 'return-brand', active: true });
  const category = await Category.create({ name: 'Return Cat', slug: 'return-cat', active: true });
  await Product.create({
    _id: 'ret-phone',
    name: 'Return Phone',
    brandId: brand.id,
    categoryId: category.id,
    price: 10000000,
    stock: 3,
    status: 'active',
    variants: [{ id: '256', storage: '256GB', color: '', price: 10000000, stock: 3, sold: 0 }],
  });
  customer = await createUser({ email: 'returner@test.com', phone: '0917171717' });
  customerToken = await login('returner@test.com');
  await createUser({ email: 'return-admin@test.com', phone: '0900000000', role: 'admin' });
  adminToken = await login('0900000000');
};

let seq = 0;
const deliveredOrder = (daysAgo, overrides = {}) => {
  seq += 1;
  return Order.create({
    orderNumber: `TP2612110${String(seq).padStart(3, '0')}`,
    userId: customer.id,
    status: 'delivered',
    paymentMethod: 'cod',
    paymentStatus: 'paid',
    deliveredAt: new Date(Date.now() - daysAgo * DAY),
    items: [
      { id: 'ret-phone', productId: 'ret-phone', variantId: '256', variantLabel: '256GB', name: 'Return Phone', price: 10000000, quantity: 2, type: 'product' },
    ],
    subtotal: 20000000,
    total: 20000000,
    customer: receiver,
    ...overrides,
  });
};

const ask = (body) => request(app).post('/api/returns').set('Authorization', `Bearer ${customerToken}`).send(body);
const move = (id, status, adminNote) => request(app)
  .put(`/api/admin/returns/${id}/status`)
  .set('Authorization', `Bearer ${adminToken}`)
  .send({ status, adminNote });

beforeEach(setup);

describe('customer requests', () => {
  it('creates a 7-day return with the 10% fee and the refund account', async () => {
    const order = await deliveredOrder(2);

    const res = await ask({
      orderId: order.id,
      type: 'return',
      reason: 'changed_mind',
      description: 'Máy không hợp nhu cầu, còn nguyên hộp.',
      items: [{ itemIndex: 0, quantity: 1 }],
      refundAccount: bank,
    });

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      code: `DT${order.orderNumber.slice(2)}-1`,
      status: 'requested',
      itemsValue: 10000000,
      fee: 1000000,
      refundAmount: 9000000,
      refundAccount: bank,
    });
    expect(res.body.data.items[0]).toMatchObject({ variantId: '256', quantity: 1 });
  });

  it('enforces the 7 and 30 day windows, exchange reasons, the refund account and one open request', async () => {
    const old = await deliveredOrder(10);
    const late = await ask({ orderId: old.id, type: 'return', reason: 'changed_mind', description: 'Muốn trả lại máy này.', items: [{ itemIndex: 0, quantity: 1 }], refundAccount: bank });
    expect(late.status).toBe(400);
    expect(late.body.message).toMatch(/quá 7 ngày/);

    const wrongReason = await ask({ orderId: old.id, type: 'exchange', reason: 'changed_mind', description: 'Muốn đổi sang máy khác.', items: [{ itemIndex: 0, quantity: 1 }] });
    expect(wrongReason.status).toBe(422);

    const exchange = await ask({ orderId: old.id, type: 'exchange', reason: 'defect', description: 'Máy tự khởi động lại liên tục.', items: [{ itemIndex: 0, quantity: 1 }] });
    expect(exchange.status).toBe(201);
    expect(exchange.body.data).toMatchObject({ fee: 0, refundAmount: 0 });

    const second = await ask({ orderId: old.id, type: 'exchange', reason: 'defect', description: 'Máy còn lại cũng bị lỗi.', items: [{ itemIndex: 0, quantity: 1 }] });
    expect(second.status).toBe(409);

    const tooOld = await deliveredOrder(31);
    expect((await ask({ orderId: tooOld.id, type: 'exchange', reason: 'defect', description: 'Máy bị lỗi màn hình.', items: [{ itemIndex: 0, quantity: 1 }] })).status).toBe(400);

    const fresh = await deliveredOrder(1);
    const noBank = await ask({ orderId: fresh.id, type: 'return', reason: 'other', description: 'Không cần dùng nữa.', items: [{ itemIndex: 0, quantity: 1 }] });
    expect(noBank.status).toBe(422);
    const tooMany = await ask({ orderId: fresh.id, type: 'return', reason: 'other', description: 'Không cần dùng nữa.', items: [{ itemIndex: 0, quantity: 3 }], refundAccount: bank });
    expect(tooMany.status).toBe(422);

    const pending = await Order.create({ orderNumber: 'TP261211P001', userId: customer.id, status: 'shipping', items: [], subtotal: 1, total: 1, customer: receiver });
    expect((await ask({ orderId: pending.id, type: 'exchange', reason: 'defect', description: 'Chưa nhận được hàng.', items: [{ itemIndex: 0, quantity: 1 }] })).status).toBe(400);
  });

  it('shows eligibility, lists own requests and lets the customer cancel before review only', async () => {
    const order = await deliveredOrder(3);
    const eligibility = await request(app).get(`/api/returns/eligibility/${order.id}`).set('Authorization', `Bearer ${customerToken}`);
    expect(eligibility.body.data).toMatchObject({ canReturn: true, canExchange: true, openRequest: null });
    expect(eligibility.body.data.items[0]).toMatchObject({ remaining: 2, variantLabel: '256GB' });

    const created = await ask({ orderId: order.id, type: 'exchange', reason: 'defect', description: 'Loa rè khi nghe gọi.', items: [{ itemIndex: 0, quantity: 1 }] });
    const mine = await request(app).get('/api/returns/mine').set('Authorization', `Bearer ${customerToken}`);
    expect(mine.body.data.map((item) => item.id)).toEqual([created.body.data.id]);

    const cancel = await request(app).put(`/api/returns/${created.body.data.id}/cancel`).set('Authorization', `Bearer ${customerToken}`);
    expect(cancel.body.data.status).toBe('cancelled');

    const again = await ask({ orderId: order.id, type: 'exchange', reason: 'defect', description: 'Loa rè khi nghe gọi.', items: [{ itemIndex: 0, quantity: 2 }] });
    expect(again.status).toBe(201);
    await move(again.body.data.id, 'approved');
    const late = await request(app).put(`/api/returns/${again.body.data.id}/cancel`).set('Authorization', `Bearer ${customerToken}`);
    expect(late.status).toBe(400);
  });
});

describe('admin handling', () => {
  it('refunds a return: the order records the refund and revenue drops by it', async () => {
    const order = await deliveredOrder(1);
    const created = await ask({ orderId: order.id, type: 'return', reason: 'changed_mind', description: 'Không hợp nhu cầu sử dụng.', items: [{ itemIndex: 0, quantity: 2 }], refundAccount: bank });
    const id = created.body.data.id;

    expect((await move(id, 'refunded')).status).toBe(400);
    expect((await move(id, 'approved')).body.data.status).toBe('approved');
    expect((await move(id, 'received')).body.data.status).toBe('received');
    const refunded = await move(id, 'refunded');
    expect(refunded.status).toBe(200);
    expect(refunded.body.data.history.map((entry) => entry.status)).toEqual(['requested', 'approved', 'received', 'refunded']);

    const stored = await Order.findById(order.id).lean();
    expect(stored).toMatchObject({ refundedAmount: 18000000, paymentStatus: 'paid' });
    const year = new Date().getFullYear();
    const rows = await orderRepository.revenueByYear(year - 1, year + 1);
    // 20.000.000đ sold, 18.000.000đ paid back: the 10% fee stays as revenue.
    expect(rows.reduce((sum, row) => sum + row.total, 0)).toBe(2000000);
    const notices = await Notification.find({ userId: customer.id, type: 'return' }).lean();
    expect(notices.map((notice) => notice.title)).toEqual(expect.arrayContaining([
      expect.stringContaining('đã được duyệt'),
      expect.stringContaining('Đã hoàn tiền'),
    ]));
  });

  it('exchanges a unit from the same version stock without counting a sale, and needs a reason to reject', async () => {
    const order = await deliveredOrder(5);
    const created = await ask({ orderId: order.id, type: 'exchange', reason: 'defect', description: 'Camera sau bị mờ, không lấy nét.', items: [{ itemIndex: 0, quantity: 1 }] });
    const id = created.body.data.id;
    await move(id, 'approved');
    await move(id, 'received');

    const exchanged = await move(id, 'exchanged');
    expect(exchanged.status).toBe(200);
    const phone = await Product.findById('ret-phone').lean();
    expect(phone).toMatchObject({ stock: 2, sold: 0 });
    expect(phone.variants[0]).toMatchObject({ stock: 2, sold: 0 });

    const other = await deliveredOrder(5);
    const second = await ask({ orderId: other.id, type: 'exchange', reason: 'defect', description: 'Pin tụt rất nhanh khi dùng.', items: [{ itemIndex: 0, quantity: 1 }] });
    expect((await move(second.body.data.id, 'rejected')).status).toBe(422);
    const rejected = await move(second.body.data.id, 'rejected', 'Máy bị vào nước, không thuộc diện đổi.');
    expect(rejected.body.data).toMatchObject({ status: 'rejected', adminNote: 'Máy bị vào nước, không thuộc diện đổi.' });

    const list = await request(app).get('/api/admin/returns?status=rejected').set('Authorization', `Bearer ${adminToken}`);
    expect(list.body.data.map((item) => item.id)).toEqual([second.body.data.id]);
  });

  it('lets the chatbot report the return windows and request status of an order', async () => {
    const order = await deliveredOrder(2);
    await ask({ orderId: order.id, type: 'exchange', reason: 'defect', description: 'Màn hình bị sọc xanh.', items: [{ itemIndex: 0, quantity: 1 }] });

    const result = await chatTools.execute('get_my_orders', {}, { user: { id: customer.id } });
    const [summary] = result.result.orders;
    expect(summary.returnRequest).toMatchObject({ type: 'Đổi máy mới', status: 'Chờ duyệt' });
    expect(new Date(summary.exchangeUntil).getTime()).toBeGreaterThan(Date.now());
  });
});
