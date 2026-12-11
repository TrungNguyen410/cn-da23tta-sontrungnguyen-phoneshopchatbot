const request = require('supertest');
const Order = require('../src/models/Order');
const Product = require('../src/models/Product');
const Brand = require('../src/models/Brand');
const Category = require('../src/models/Category');
const Notification = require('../src/models/Notification');
const User = require('../src/models/User');
const Voucher = require('../src/models/Voucher');
const orderService = require('../src/services/orderService');
const { app, createUser, login } = require('./helpers');

// Store pickup: no address, no shipping fee, ready_for_pickup held for 3 days, then cancelled
// automatically when nobody collected (and paid for) it.

const DAY = 24 * 60 * 60 * 1000;
const buyer = { fullName: 'Lê Thu Hà', email: 'pickup-buyer@test.com', phone: '0914141414' };

const seedProduct = async () => {
  const brand = await Brand.create({ name: 'Pickup Brand', slug: 'pickup-brand', active: true });
  const category = await Category.create({ name: 'Pickup Cat', slug: 'pickup-cat', active: true });
  return Product.create({
    _id: 'pickup-phone',
    name: 'Pickup Phone',
    brandId: brand.id,
    categoryId: category.id,
    price: 3000000,
    stock: 5,
    status: 'active',
  });
};

const tokens = async () => {
  await createUser({ email: 'pickup-buyer@test.com', phone: '0914141414' });
  await createUser({ email: 'pickup-admin@test.com', phone: '0900000000', role: 'admin' });
  return { customer: await login('pickup-buyer@test.com'), admin: await login('0900000000') };
};

const placePickup = (token, overrides = {}) => request(app)
  .post('/api/orders')
  .set('Authorization', `Bearer ${token}`)
  .send({ items: [{ productId: 'pickup-phone', quantity: 2 }], customer: buyer, fulfillmentMethod: 'pickup', ...overrides });

const setStatus = (token, id, status) => request(app)
  .put(`/api/admin/orders/${id}/status`)
  .set('Authorization', `Bearer ${token}`)
  .send({ status });

describe('store pickup orders', () => {
  it('needs no address, charges no shipping and keeps the store address on the order', async () => {
    await seedProduct();
    const { customer } = await tokens();

    const response = await placePickup(customer).expect(201);
    const order = response.body.data;
    expect(order).toMatchObject({ fulfillmentMethod: 'pickup', shippingFee: 0, total: 6000000, trackingNumber: '' });
    expect(order.customer.address).toBe('');
    expect(order.pickupStore.address).toMatch(/Nguyễn Huệ/);
    // A pickup order is not added to the customer's address book.
    const user = await User.findOne({ email: 'pickup-buyer@test.com' });
    expect(user.savedAddresses || []).toHaveLength(0);

    // Delivery orders still require the address.
    const delivery = await placePickup(customer, { fulfillmentMethod: 'delivery' }).expect(422);
    expect(JSON.stringify(delivery.body)).toMatch(/customer\.address/);
  });

  it('rejects a free-shipping voucher on a pickup order', async () => {
    await seedProduct();
    await Voucher.create({
      code: 'FREESHIP', type: 'shipping', value: 0, minOrder: 0, quantity: 10, active: true,
      startDate: new Date(Date.now() - DAY), endDate: new Date(Date.now() + 30 * DAY),
    });
    const { customer } = await tokens();
    const response = await placePickup(customer, { voucherCode: 'FREESHIP' }).expect(422);
    expect(response.body.message).toMatch(/nhận tại cửa hàng/);
  });

  it('goes confirmed -> ready_for_pickup -> delivered, never shipping, and is paid at the counter', async () => {
    await seedProduct();
    const { customer, admin } = await tokens();
    const order = (await placePickup(customer).expect(201)).body.data;

    await setStatus(admin, order.id, 'confirmed').expect(200);
    const shipping = await setStatus(admin, order.id, 'shipping').expect(400);
    expect(shipping.body.message).toMatch(/không giao hàng/);

    const ready = (await setStatus(admin, order.id, 'ready_for_pickup').expect(200)).body.data;
    const held = new Date(ready.pickupDeadline).getTime() - Date.now();
    expect(Math.abs(held - 3 * DAY)).toBeLessThan(60 * 1000);
    const notice = await Notification.findOne({ title: `Đơn ${order.orderNumber} đã sẵn sàng tại cửa hàng` });
    expect(notice.message).toMatch(/Nguyễn Huệ/);

    const collected = (await setStatus(admin, order.id, 'delivered').expect(200)).body.data;
    expect(collected).toMatchObject({ status: 'delivered', paymentStatus: 'paid' });
    expect(collected.paymentAudit.note).toMatch(/tại cửa hàng/);
    expect(collected.deliveredAt).toBeTruthy();

    // A delivery order cannot be put on the pickup shelf.
    const delivery = await Order.create({
      orderNumber: 'TP2612110099',
      subtotal: 1000000,
      total: 1000000,
      status: 'confirmed',
      customer: { ...buyer, address: '1 Lê Lợi', province: 'Cần Thơ', ward: 'Phường Ninh Kiều' },
    });
    await setStatus(admin, delivery.id, 'ready_for_pickup').expect(400);
  });

  it('cancels an uncollected unpaid pickup order after 3 days and puts the stock back', async () => {
    await seedProduct();
    const { customer, admin } = await tokens();
    const order = (await placePickup(customer).expect(201)).body.data;
    expect((await Product.findById('pickup-phone')).stock).toBe(3);
    await setStatus(admin, order.id, 'confirmed').expect(200);
    await setStatus(admin, order.id, 'ready_for_pickup').expect(200);

    expect(await orderService.expireUncollectedPickupOrders(new Date(Date.now() + 2 * DAY))).toEqual([]);
    const expired = await orderService.expireUncollectedPickupOrders(new Date(Date.now() + 3 * DAY + 60 * 1000));
    expect(expired).toEqual([order.orderNumber]);

    const stored = await Order.findById(order.id);
    expect(stored).toMatchObject({ status: 'cancelled', cancelReason: 'pickup_timeout' });
    expect((await Product.findById('pickup-phone')).stock).toBe(5);
    expect(await Notification.findOne({ title: `Đơn ${order.orderNumber} đã tự hủy do quá hạn nhận hàng` })).toBeTruthy();
  });

  it('lets the admin cancel a pickup order still waiting on the shelf', async () => {
    await seedProduct();
    const { customer, admin } = await tokens();
    const order = (await placePickup(customer).expect(201)).body.data;
    await setStatus(admin, order.id, 'confirmed').expect(200);
    await setStatus(admin, order.id, 'ready_for_pickup').expect(200);
    const cancelled = (await setStatus(admin, order.id, 'cancelled').expect(200)).body.data;
    expect(cancelled.status).toBe('cancelled');
    expect((await Product.findById('pickup-phone')).stock).toBe(5);
  });
});
