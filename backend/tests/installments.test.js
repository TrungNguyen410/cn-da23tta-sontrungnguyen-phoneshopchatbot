const request = require('supertest');
const Product = require('../src/models/Product');
const Brand = require('../src/models/Brand');
const Category = require('../src/models/Category');
const InstallmentRequest = require('../src/models/InstallmentRequest');
const { installmentEstimate } = require('../src/utils/installment');
const { app, createUser, login } = require('./helpers');

// "Đăng ký tư vấn trả góp": contact details + plan only, price from the catalogue, admin follow-up.

const seedPhone = async () => {
  const brand = await Brand.create({ name: 'Gop Brand', slug: 'gop-brand', active: true });
  const category = await Category.create({ name: 'Gop Cat', slug: 'gop-cat', active: true });
  return Product.create({
    _id: 'gop-phone',
    name: 'Gop Phone',
    brandId: brand.id,
    categoryId: category.id,
    price: 24000000,
    stock: 5,
    status: 'active',
    variants: [
      { id: '256gb-den', storage: '256GB', color: 'Đen', price: 24000000, stock: 3 },
      { id: '512gb-den', storage: '512GB', color: 'Đen', price: 30000000, stock: 2 },
    ],
  });
};

const ask = (body, token) => {
  const call = request(app).post('/api/installments');
  if (token) call.set('Authorization', `Bearer ${token}`);
  return call.send(body);
};
const base = {
  productId: 'gop-phone', variantId: '512gb-den', downPaymentPercent: 30, months: 12, fullName: 'Võ Thị Lan', phone: '0916 161 616',
};

describe('installment consultation requests', () => {
  it('splits the price evenly and leaves interest to the lender', () => {
    expect(installmentEstimate(30000000, 30, 12)).toEqual({ downPayment: 9000000, remaining: 21000000, monthly: 1750000 });
    expect(installmentEstimate(10000000, 0, 9).monthly).toBe(1111112);
  });

  it('lets a guest register with the catalogue price and no ID card data', async () => {
    await seedPhone();
    const created = (await ask({ ...base, price: 1 }).expect(422)).body;
    expect(created.message).toBeDefined();

    const response = await ask(base).expect(201);
    expect(response.body.data).toMatchObject({
      productName: 'Gop Phone', variantLabel: '512GB · Đen', price: 30000000, monthlyEstimate: 1750000, phone: '0916161616', status: 'new',
    });
    // Registering the same version again does not create a second call.
    const again = await ask(base).expect(201);
    expect(again.body.data.alreadyRequested).toBe(true);
    expect(await InstallmentRequest.countDocuments()).toBe(1);

    await ask({ ...base, variantId: '' }).expect(422);
    await ask({ ...base, months: 7 }).expect(422);
    await ask({ ...base, downPaymentPercent: 15 }).expect(422);
    await ask({ ...base, phone: '123' }).expect(422);
    await ask({ ...base, cccd: '079123456789' }).expect(422);
  });

  it('is listed and followed up by the admin only', async () => {
    await seedPhone();
    await createUser({ email: 'gop-buyer@test.com', phone: '0916161616' });
    await createUser({ email: 'gop-admin@test.com', phone: '0900000000', role: 'admin' });
    const customer = await login('gop-buyer@test.com');
    const admin = await login('0900000000');

    const created = (await ask(base, customer).expect(201)).body.data;
    expect(created.userId).toBeTruthy();

    await request(app).get('/api/admin/installments').set('Authorization', `Bearer ${customer}`).expect(403);
    const list = await request(app).get('/api/admin/installments?status=new').set('Authorization', `Bearer ${admin}`).expect(200);
    expect(list.body.data.map((row) => row.id)).toEqual([created.id]);

    const updated = await request(app)
      .put(`/api/admin/installments/${created.id}`)
      .set('Authorization', `Bearer ${admin}`)
      .send({ status: 'contacted', adminNote: 'Đã gọi, khách chọn gói 12 tháng của công ty tài chính.' })
      .expect(200);
    expect(updated.body.data).toMatchObject({ status: 'contacted' });
    expect(updated.body.data.contactedAt).toBeTruthy();
    await request(app).put(`/api/admin/installments/${created.id}`).set('Authorization', `Bearer ${admin}`)
      .send({ status: 'won' }).expect(422);
  });
});
