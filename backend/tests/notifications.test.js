const request = require('supertest');
const env = require('../src/config/env');
const Notification = require('../src/models/Notification');
const Order = require('../src/models/Order');
const emailService = require('../src/services/emailService');
const notificationService = require('../src/services/notificationService');
const orderService = require('../src/services/orderService');
const { app, createUser, login } = require('./helpers');

const receiver = {
  fullName: 'Nguyễn Minh Khang',
  email: 'khang@example.com',
  phone: '0912345678',
  address: '12 Lê Lợi',
  province: 'Cần Thơ',
  ward: 'Phường Ninh Kiều',
};

let seq = 0;
const createOrder = (overrides = {}) => {
  seq += 1;
  return Order.create({
    orderNumber: `TP26121199${String(seq).padStart(2, '0')}`,
    subtotal: 2000000,
    total: 2000000,
    customer: receiver,
    ...overrides,
  });
};

const setup = async () => {
  const customer = await createUser({ email: 'notify-buyer@test.com', phone: '0913131313' });
  await createUser({ email: 'notify-admin@test.com', phone: '0900000000', role: 'admin' });
  return {
    customer,
    customerToken: await login('notify-buyer@test.com'),
    adminToken: await login('0900000000'),
  };
};

describe('customer notifications', () => {
  let sendMail;

  beforeEach(() => {
    sendMail = jest.fn().mockResolvedValue({ messageId: 'test' });
    emailService.setTransport({ sendMail });
  });

  afterEach(() => {
    emailService.setTransport(undefined);
  });

  it('notifies the customer in the site and by email when the shop updates the order', async () => {
    const { customer, customerToken, adminToken } = await setup();
    const order = await createOrder({ userId: customer.id, paymentMethod: 'cod' });

    await request(app)
      .put(`/api/admin/orders/${order.id}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'confirmed' })
      .expect(200);

    const response = await request(app)
      .get('/api/notifications')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);

    expect(response.body.data.unread).toBe(1);
    expect(response.body.data.items[0]).toMatchObject({
      type: 'order',
      title: `Đơn ${order.orderNumber} đã được xác nhận`,
      link: '/account?tab=orders',
      orderId: order.id,
      readAt: null,
    });
    expect(sendMail).toHaveBeenCalledTimes(1);
    expect(sendMail.mock.calls[0][0]).toMatchObject({
      to: 'khang@example.com',
      subject: `[PhoneShopAI] Đơn ${order.orderNumber} đã được xác nhận`,
    });
    expect(sendMail.mock.calls[0][0].text).toContain('/account?tab=orders');
  });

  it('marks notifications read one by one or all together, only for their owner', async () => {
    const { customer, customerToken } = await setup();
    const other = await createUser({ email: 'notify-other@test.com', phone: '0914141414' });
    const otherToken = await login('notify-other@test.com');
    const first = await Notification.create({ userId: customer.id, type: 'order', title: 'A', message: 'a' });
    await Notification.create({ userId: customer.id, type: 'order', title: 'B', message: 'b' });
    await Notification.create({ userId: other.id, type: 'order', title: 'C', message: 'c' });

    await request(app)
      .put(`/api/notifications/${first.id}/read`)
      .set('Authorization', `Bearer ${otherToken}`)
      .expect(404);

    const read = await request(app)
      .put(`/api/notifications/${first.id}/read`)
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    expect(read.body.data.readAt).toBeTruthy();

    let list = await request(app).get('/api/notifications').set('Authorization', `Bearer ${customerToken}`);
    expect(list.body.data.unread).toBe(1);
    expect(list.body.data.items).toHaveLength(2);

    await request(app)
      .put('/api/notifications/read-all')
      .set('Authorization', `Bearer ${customerToken}`)
      .expect(200);
    list = await request(app).get('/api/notifications').set('Authorization', `Bearer ${customerToken}`);
    expect(list.body.data.unread).toBe(0);

    const otherList = await request(app).get('/api/notifications').set('Authorization', `Bearer ${otherToken}`);
    expect(otherList.body.data.unread).toBe(1);
  });

  it('requires sign-in to read notifications', async () => {
    await request(app).get('/api/notifications').expect(401);
  });

  it('tells the customer when a bank transfer is received', async () => {
    const { customer } = await setup();
    const original = env.sepay.webhookApiKey;
    env.sepay.webhookApiKey = 'notify-key';
    const order = await createOrder({ userId: customer.id, paymentMethod: 'bank', orderNumber: 'TP2612110077' });

    await request(app)
      .post('/api/payments/sepay/webhook')
      .set('Authorization', 'Apikey notify-key')
      .send({ id: 5501, transferType: 'in', transferAmount: 2000000, content: 'TP2612110077 chuyen tien', gateway: 'MB' })
      .expect(200);
    env.sepay.webhookApiKey = original;

    const notices = await Notification.find({ userId: customer.id });
    expect(notices).toHaveLength(1);
    expect(notices[0].type).toBe('payment');
    expect(notices[0].title).toBe(`Đã nhận thanh toán đơn ${order.orderNumber}`);
  });

  it('tells the customer when an unpaid bank order expires', async () => {
    const { customer } = await setup();
    const order = await createOrder({
      userId: customer.id,
      paymentMethod: 'bank',
      paymentDueAt: new Date(Date.now() - 60 * 1000),
    });

    await orderService.expireUnpaidBankOrders(new Date());

    const notice = await Notification.findOne({ userId: customer.id });
    expect(notice.title).toBe(`Đơn ${order.orderNumber} đã tự hủy do quá hạn thanh toán`);
  });

  it('does not notify customers about their own cancellation', async () => {
    const { customer } = await setup();
    const order = await createOrder({ userId: customer.id, paymentMethod: 'cod' });

    await orderService.cancel(order.id, { id: customer.id, role: 'customer' });

    expect(await Notification.countDocuments({ userId: customer.id })).toBe(0);
  });

  it('keeps the in-site notice when the email fails', async () => {
    const { customer } = await setup();
    emailService.setTransport({ sendMail: jest.fn().mockRejectedValue(new Error('smtp down')) });
    const logged = jest.spyOn(console, 'error').mockImplementation(() => {});

    const notice = await notificationService.notify({
      userId: customer.id, type: 'order', title: 'T', message: 'M',
    });

    expect(notice).toMatchObject({ title: 'T' });
    expect(logged).toHaveBeenCalled();
    logged.mockRestore();
  });

  it('sends no email without SMTP settings or a valid address', async () => {
    emailService.setTransport(undefined);
    const originalHost = env.smtp.host;
    env.smtp.host = '';
    await expect(emailService.send({ to: 'a@example.com', subject: 'S', text: 'T' })).resolves.toBe(false);
    env.smtp.host = originalHost;

    emailService.setTransport({ sendMail });
    await expect(emailService.send({ to: 'not-an-email', subject: 'S', text: 'T' })).resolves.toBe(false);
    expect(sendMail).not.toHaveBeenCalled();
  });
});
