const request = require('supertest');
const env = require('../src/config/env');
const Contact = require('../src/models/Contact');
const Order = require('../src/models/Order');
const authService = require('../src/services/authService');
const { app, createUser } = require('./helpers');

const login = (identifier, password) => request(app).post('/api/auth/login').send({ identifier, password });

describe('per-account login failure limit', () => {
  const attempt = (password, ip) => authService.login({ identifier: '0912345678', password }, { ip });

  it('blocks an IP after 5 wrong passwords for one account, without locking the owner out elsewhere', async () => {
    await createUser({ email: 'victim@test.com', phone: '0912345678' });

    for (let count = 0; count < 5; count += 1) {
      await expect(attempt('wrong-pass', '10.0.0.1')).rejects.toMatchObject({ statusCode: 401 });
    }
    await expect(attempt('123456', '10.0.0.1')).rejects.toMatchObject({ statusCode: 429 });
    // The same phone written another way is the same account.
    await expect(authService.login({ identifier: '+84912345678', password: 'wrong-pass' }, { ip: '10.0.0.1' }))
      .rejects.toMatchObject({ statusCode: 429 });
    // The real owner on another network still signs in.
    await expect(attempt('123456', '10.0.0.2')).resolves.toHaveProperty('token');
  });

  it('counts parallel guesses atomically', async () => {
    await createUser({ email: 'parallel@test.com', phone: '0912345678' });
    const results = await Promise.allSettled(Array.from({ length: 10 }, () => attempt('wrong-pass', '10.0.3.1')));
    const codes = results.map((result) => result.reason?.statusCode);
    expect(codes.filter((code) => code === 401)).toHaveLength(5);
    expect(codes.filter((code) => code === 429)).toHaveLength(5);
  }, 20000);

  it('only counts failures and resets them after a successful login', async () => {
    await createUser({ email: 'owner@test.com', phone: '0912345678' });

    for (let count = 0; count < 4; count += 1) await login('0912345678', 'wrong-pass').expect(401);
    await login('0912345678', '123456').expect(200);
    for (let count = 0; count < 4; count += 1) await login('0912345678', 'wrong-pass').expect(401);
    await login('0912345678', '123456').expect(200);
  }, 20000);
});

describe('public contact form limits', () => {
  const message = (overrides = {}) => ({
    fullName: 'Khách hàng', email: 'khach@test.com', phone: '0912345678', subject: 'Hỏi hàng', message: 'Cho mình hỏi về iPhone 17', ...overrides,
  });
  const send = (body) => request(app).post('/api/contacts').send(body);

  it('rejects oversized fields', async () => {
    await send(message({ message: 'a'.repeat(5001) })).expect(422);
    await send(message({ subject: 'a'.repeat(201) })).expect(422);
    await send(message({ fullName: 'a'.repeat(121) })).expect(422);
    expect(await Contact.countDocuments()).toBe(0);
  });

  it('does not count rejected submissions against the limit', async () => {
    for (let attempt = 0; attempt < 6; attempt += 1) await send(message({ message: 'ngắn' })).expect(422);
    await send(message()).expect(201);
  });

  it('limits how many messages one visitor can send', async () => {
    for (let attempt = 0; attempt < 5; attempt += 1) await send(message()).expect(201);
    await send(message()).expect(429);
    expect(await Contact.countDocuments()).toBe(5);
  });
});

describe('SePay webhook receiving account', () => {
  const originalKey = env.sepay.webhookApiKey;
  const originalAccount = env.bank.accountNumber;

  beforeEach(() => {
    env.sepay.webhookApiKey = 'sepay-test-key';
    env.bank.accountNumber = '0123456789';
  });
  afterAll(() => {
    env.sepay.webhookApiKey = originalKey;
    env.bank.accountNumber = originalAccount;
  });

  it('ignores transfers into an account that is not the shop account', async () => {
    await Order.create({
      orderNumber: 'TP2611200009', subtotal: 1000000, total: 1000000, paymentMethod: 'bank',
      customer: { fullName: 'A', phone: '0912345678', address: '1 Lê Lợi' },
    });
    const send = (accountNumber, id) => request(app)
      .post('/api/payments/sepay/webhook')
      .set('Authorization', 'Apikey sepay-test-key')
      .send({ id, transferType: 'in', transferAmount: 1000000, content: 'TP2611200009', accountNumber });

    const other = await send('9999999999', 1).expect(200);
    expect(other.body.data).toMatchObject({ matched: false, reason: 'account_mismatch' });
    expect((await Order.findOne({ orderNumber: 'TP2611200009' })).paymentStatus).toBe('pending');

    await send('0123 456 789', 2).expect(200);
    expect((await Order.findOne({ orderNumber: 'TP2611200009' })).paymentStatus).toBe('paid');
  });

  it('accepts a transfer to the shop virtual account reported as subAccount', async () => {
    await Order.create({
      orderNumber: 'TP2611200010', subtotal: 1000000, total: 1000000, paymentMethod: 'bank',
      customer: { fullName: 'A', phone: '0912345678', address: '1 Lê Lợi' },
    });
    await request(app)
      .post('/api/payments/sepay/webhook')
      .set('Authorization', 'Apikey sepay-test-key')
      .send({ id: 3, transferType: 'in', transferAmount: 1000000, content: 'TP2611200010', accountNumber: '8888888888', subAccount: '0123456789' })
      .expect(200);
    expect((await Order.findOne({ orderNumber: 'TP2611200010' })).paymentStatus).toBe('paid');
  });
});
