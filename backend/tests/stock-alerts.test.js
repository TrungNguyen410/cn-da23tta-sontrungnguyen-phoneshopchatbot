const request = require('supertest');
const Brand = require('../src/models/Brand');
const Category = require('../src/models/Category');
const Notification = require('../src/models/Notification');
const Product = require('../src/models/Product');
const StockAlert = require('../src/models/StockAlert');
const emailService = require('../src/services/emailService');
const { variantTotals } = require('../src/utils/productVariants');
const { app, createUser, login } = require('./helpers');

// "Báo tôi khi có hàng" (Phase 3, 11/12/2026).

const receiver = {
  fullName: 'Lê Hoàng Nam',
  email: 'nam@example.com',
  phone: '0912345678',
  address: '8 Pasteur',
  province: 'TP. Hồ Chí Minh',
  ward: 'Phường Sài Gòn',
};

const versions = [
  { id: '256-den', storage: '256GB', color: 'Đen', price: 30990000, oldPrice: 0, stock: 0, sold: 0 },
  { id: '512-den', storage: '512GB', color: 'Đen', price: 37990000, oldPrice: 0, stock: 1, sold: 0 },
];

const seedTaxonomy = async () => {
  const brand = await Brand.create({ name: 'Alert Brand', slug: 'alert-brand', active: true });
  const category = await Category.create({ name: 'Alert Cat', slug: 'alert-cat', active: true });
  return { brandId: brand.id, categoryId: category.id };
};

const seedPhones = async () => {
  const ids = await seedTaxonomy();
  await Product.create({ _id: 'plain-phone', name: 'Plain Phone', ...ids, price: 5000000, stock: 0, status: 'active' });
  await Product.create({ _id: 'version-phone', name: 'Version Phone', ...ids, variants: versions, ...variantTotals(versions), status: 'active' });
  return ids;
};

const subscribe = (body, token) => {
  const req = request(app).post('/api/stock-alerts');
  if (token) req.set('Authorization', `Bearer ${token}`);
  return req.send(body);
};

const sent = [];
beforeEach(() => {
  sent.length = 0;
  emailService.setTransport({ sendMail: async (mail) => { sent.push(mail); return { messageId: 'x' }; } });
});
afterEach(() => emailService.setTransport(null));

describe('subscribing', () => {
  it('lets a signed-in customer or a guest with an email wait for a sold-out item, once', async () => {
    await seedPhones();
    await createUser({ email: 'waiter@test.com', phone: '0915151515' });
    const token = await login('waiter@test.com');

    const first = await subscribe({ itemType: 'product', itemId: 'plain-phone' }, token);
    expect(first.status).toBe(201);
    expect(first.body.data).toEqual({ subscribed: true, alreadySubscribed: false });
    const again = await subscribe({ itemType: 'product', itemId: 'plain-phone' }, token);
    expect(again.body.data.alreadySubscribed).toBe(true);

    const guest = await subscribe({ itemType: 'product', itemId: 'plain-phone', email: 'Guest@Example.com' });
    expect(guest.status).toBe(201);
    expect(await StockAlert.countDocuments({ itemId: 'plain-phone', status: 'waiting' })).toBe(2);
    expect((await StockAlert.findOne({ userId: null }).lean()).email).toBe('guest@example.com');
  });

  it('refuses items in stock, guests without an email and a missing version choice', async () => {
    await seedPhones();

    const inStock = await subscribe({ itemType: 'product', itemId: 'version-phone', variantId: '512-den', email: 'a@b.vn' });
    expect(inStock.status).toBe(400);
    expect(inStock.body.message).toMatch(/còn hàng/);

    const noEmail = await subscribe({ itemType: 'product', itemId: 'plain-phone' });
    expect(noEmail.status).toBe(422);

    const noVersion = await subscribe({ itemType: 'product', itemId: 'version-phone', email: 'a@b.vn' });
    expect(noVersion.status).toBe(422);

    const version = await subscribe({ itemType: 'product', itemId: 'version-phone', variantId: '256-den', email: 'a@b.vn' });
    expect(version.status).toBe(201);
  });
});

describe('back-in-stock notices', () => {
  it('notifies waiting customers when the admin restocks the item, only once', async () => {
    await seedPhones();
    const customer = await createUser({ email: 'waiter@test.com', phone: '0915151515' });
    const customerToken = await login('waiter@test.com');
    await createUser({ email: 'stock-admin@test.com', phone: '0900000000', role: 'admin' });
    const adminToken = await login('0900000000');
    await subscribe({ itemType: 'product', itemId: 'plain-phone' }, customerToken);
    await subscribe({ itemType: 'product', itemId: 'plain-phone', email: 'guest@example.com' });

    const restock = await request(app)
      .put('/api/admin/products/plain-phone')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ stock: 5 });
    expect(restock.status).toBe(200);

    const notices = await Notification.find({ userId: customer.id, type: 'stock' }).lean();
    expect(notices).toHaveLength(1);
    expect(notices[0]).toMatchObject({ title: 'Plain Phone đã có hàng trở lại', link: '/products/plain-phone' });
    expect(sent.map((mail) => mail.to).sort()).toEqual(['guest@example.com', 'waiter@test.com']);
    expect(await StockAlert.countDocuments({ status: 'notified' })).toBe(2);

    await request(app).put('/api/admin/products/plain-phone').set('Authorization', `Bearer ${adminToken}`).send({ stock: 6 });
    expect(await Notification.countDocuments({ type: 'stock' })).toBe(1);
  });

  it('notifies only the waiting version when a cancelled order puts it back', async () => {
    await seedPhones();
    await createUser({ email: 'buyer@test.com', phone: '0916161616' });
    const buyerToken = await login('buyer@test.com');
    const placed = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ items: [{ productId: 'version-phone', variantId: '512-den', quantity: 1 }], customer: receiver });
    expect(placed.status).toBe(201);
    await subscribe({ itemType: 'product', itemId: 'version-phone', variantId: '512-den', email: 'w512@example.com' });
    await subscribe({ itemType: 'product', itemId: 'version-phone', variantId: '256-den', email: 'w256@example.com' });

    const cancel = await request(app)
      .put(`/api/orders/${placed.body.data.id}/cancel`)
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(cancel.status).toBe(200);

    expect(sent.map((mail) => mail.to)).toEqual(['w512@example.com']);
    expect(sent[0].subject).toContain('Version Phone (512GB · Đen) đã có hàng trở lại');
    expect(await StockAlert.countDocuments({ variantId: '256-den', status: 'waiting' })).toBe(1);
  });

  it('shows the admin which sold-out items customers are waiting for', async () => {
    await seedPhones();
    await subscribe({ itemType: 'product', itemId: 'plain-phone', email: 'a@example.com' });
    await subscribe({ itemType: 'product', itemId: 'plain-phone', email: 'b@example.com' });
    await subscribe({ itemType: 'product', itemId: 'version-phone', variantId: '256-den', email: 'c@example.com' });
    await createUser({ email: 'stock-admin@test.com', phone: '0900000000', role: 'admin' });
    const adminToken = await login('0900000000');

    const res = await request(app).get('/api/admin/stock-alerts').set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([
      { itemType: 'product', itemId: 'plain-phone', variantId: null, name: 'Plain Phone', variantLabel: '', stock: 0, waiting: 2 },
      { itemType: 'product', itemId: 'version-phone', variantId: '256-den', name: 'Version Phone', variantLabel: '256GB · Đen', stock: 0, waiting: 1 },
    ]);
  });
});
