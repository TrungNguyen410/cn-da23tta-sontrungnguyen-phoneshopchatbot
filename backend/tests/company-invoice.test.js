const request = require('supertest');
const Product = require('../src/models/Product');
const Brand = require('../src/models/Brand');
const Category = require('../src/models/Category');
const Notification = require('../src/models/Notification');
const { app, createUser, login } = require('./helpers');

// Company (VAT) invoice: asked for at checkout, issued by the shop with its number once paid.

const receiver = {
  fullName: 'Trần Quốc Bảo',
  email: 'invoice-buyer@test.com',
  phone: '0915151515',
  address: '5 Hai Bà Trưng',
  province: 'TP. Hồ Chí Minh',
  ward: 'Phường Sài Gòn',
};
const invoice = {
  companyName: 'Công ty TNHH Minh Phát',
  taxCode: '0312345678',
  address: '10 Lý Tự Trọng, Phường Sài Gòn, TP. Hồ Chí Minh',
  email: 'KeToan@MinhPhat.vn',
};

const setup = async () => {
  const brand = await Brand.create({ name: 'Invoice Brand', slug: 'invoice-brand', active: true });
  const category = await Category.create({ name: 'Invoice Cat', slug: 'invoice-cat', active: true });
  await Product.create({
    _id: 'invoice-phone', name: 'Invoice Phone', brandId: brand.id, categoryId: category.id, price: 12000000, stock: 5, status: 'active',
  });
  await createUser({ email: 'invoice-buyer@test.com', phone: '0915151515' });
  await createUser({ email: 'invoice-admin@test.com', phone: '0900000000', role: 'admin' });
  return { customer: await login('invoice-buyer@test.com'), admin: await login('0900000000') };
};

const place = (token, extra = {}) => request(app)
  .post('/api/orders')
  .set('Authorization', `Bearer ${token}`)
  .send({ items: [{ productId: 'invoice-phone', quantity: 1 }], customer: receiver, fulfillmentMethod: 'pickup', ...extra });

const admin = (token, method, path, body) => request(app)[method](`/api/admin${path}`).set('Authorization', `Bearer ${token}`).send(body);

describe('company invoice', () => {
  it('stores the requested invoice and validates the tax code', async () => {
    const { customer } = await setup();
    const order = (await place(customer, { invoice }).expect(201)).body.data;
    expect(order.invoice).toMatchObject({
      requested: true, status: 'requested', taxCode: '0312345678', email: 'ketoan@minhphat.vn', number: '',
    });

    const branch = await place(customer, { invoice: { ...invoice, taxCode: '0312345678-001' } }).expect(201);
    expect(branch.body.data.invoice.taxCode).toBe('0312345678-001');

    const wrong = await place(customer, { invoice: { ...invoice, taxCode: '12345' } }).expect(422);
    expect(JSON.stringify(wrong.body)).toMatch(/Mã số thuế/);
    await place(customer, { invoice: { ...invoice, bankAccount: '1' } }).expect(422);

    const plain = (await place(customer).expect(201)).body.data;
    expect(plain.invoice).toMatchObject({ requested: false, status: 'none' });
  });

  it('is issued by the admin only once the order is paid, and the customer is told', async () => {
    const { customer, admin: adminToken } = await setup();
    const order = (await place(customer, { invoice }).expect(201)).body.data;
    const plain = (await place(customer).expect(201)).body.data;

    const early = await admin(adminToken, 'put', `/orders/${order.id}/invoice`, { number: '0000123' }).expect(400);
    expect(early.body.message).toMatch(/đã được thanh toán/);
    await admin(adminToken, 'put', `/orders/${plain.id}/invoice`, { number: '0000124' }).expect(400);
    await admin(adminToken, 'put', `/orders/${order.id}/invoice`, {}).expect(422);

    for (const status of ['confirmed', 'ready_for_pickup', 'delivered']) {
      await admin(adminToken, 'put', `/orders/${order.id}/status`, { status }).expect(200);
    }
    const issued = (await admin(adminToken, 'put', `/orders/${order.id}/invoice`, { number: '0000123' }).expect(200)).body.data;
    expect(issued.invoice).toMatchObject({ status: 'issued', number: '0000123' });
    expect(issued.invoice.issuedAt).toBeTruthy();

    const notice = await Notification.findOne({ title: `Đã xuất hóa đơn cho đơn ${order.orderNumber}` });
    expect(notice.message).toMatch(/0000123.*Minh Phát.*0312345678/);

    // Customers cannot reach the admin endpoint.
    await admin(customer, 'put', `/orders/${order.id}/invoice`, { number: '1' }).expect(403);
  });
});
