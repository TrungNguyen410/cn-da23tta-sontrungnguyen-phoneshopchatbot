const request = require('supertest');
const Brand = require('../src/models/Brand');
const Category = require('../src/models/Category');
const Product = require('../src/models/Product');
const chatTools = require('../src/services/chatTools');
const { buildVariantUpdate, migrateProductVariants, spread } = require('../src/scripts/migrateProductVariants');
const { normalizeVariants, variantLabel, variantTotals } = require('../src/utils/productVariants');
const { variantsFor } = require('../src/seed/variantPrices');
const { app, createUser, login } = require('./helpers');

// Product versions (dung lượng × màu) with their own price and stock (Phase 2, 11/12/2026).

const receiver = {
  fullName: 'Trần Bảo Ngọc',
  email: 'ngoc@example.com',
  phone: '0912345678',
  address: '5 Hai Bà Trưng',
  province: 'TP. Hồ Chí Minh',
  ward: 'Phường Sài Gòn',
};

const versions = [
  { id: '256-den', storage: '256GB', color: 'Đen', price: 30990000, oldPrice: 34990000, stock: 2, sold: 0 },
  { id: '512-den', storage: '512GB', color: 'Đen', price: 37990000, oldPrice: 40990000, stock: 1, sold: 0 },
];

let taxonomy;
const ensureTaxonomy = async () => {
  const brand = await Brand.create({ name: 'Variant Brand', slug: 'variant-brand', active: true });
  const category = await Category.create({ name: 'Variant Cat', slug: 'variant-cat', active: true });
  taxonomy = { brandId: brand.id, categoryId: category.id };
  return taxonomy;
};

const seedPhone = async (overrides = {}) => {
  const ids = taxonomy || await ensureTaxonomy();
  return Product.create({
    _id: 'variant-phone',
    name: 'Variant Phone',
    ...ids,
    ...variantTotals(versions),
    variants: versions,
    status: 'active',
    ...overrides,
  });
};

const customerToken = async () => {
  await createUser({ email: 'variant-buyer@test.com', phone: '0914141414' });
  return login('variant-buyer@test.com');
};

const adminToken = async () => {
  await createUser({ email: 'variant-admin@test.com', phone: '0900000000', role: 'admin' });
  return login('0900000000');
};

const order = (token, items) => request(app)
  .post('/api/orders')
  .set('Authorization', `Bearer ${token}`)
  .send({ items, customer: receiver });

afterEach(() => { taxonomy = null; });

describe('version helpers', () => {
  it('summarises versions into the product price, stock and storage list', () => {
    const totals = variantTotals(normalizeVariants([
      { storage: '512GB', color: 'Bạc', price: 26990000, oldPrice: 38250000, stock: 3, sold: 1 },
      { storage: '256GB', color: 'Bạc', price: 24990000, oldPrice: 34360000, stock: 4, sold: 2 },
    ]));
    expect(totals).toMatchObject({
      price: 24990000,
      oldPrice: 34360000,
      discountPercent: 27,
      stock: 7,
      sold: 3,
      storage: '512GB / 256GB',
    });
    expect(variantLabel({ ram: '16GB', storage: '512GB', color: 'Đen' })).toBe('16GB/512GB · Đen');
  });

  it('builds the sourced versions with every colour and splits existing stock evenly', () => {
    expect(variantsFor('iPhone 16 Pro Max')).toHaveLength(12);
    expect(variantsFor('vivo X200 Pro')).toEqual([]);
    expect(spread(10, 3)).toEqual([4, 3, 3]);
    const update = buildVariantUpdate({ name: 'Xiaomi 15 Ultra', stock: 7, sold: 5 });
    expect(update).toMatchObject({ price: 24990000, stock: 7, sold: 5 });
    expect(update.variants.map((variant) => variant.id)).toEqual(['16gb-512gb-bac', '16gb-512gb-den', '16gb-1tb-bac']);
  });
});

describe('ordering a version', () => {
  it('charges the chosen version and takes stock from it and the product total', async () => {
    await seedPhone();
    const token = await customerToken();

    const res = await order(token, [{ productId: 'variant-phone', variantId: '512-den', quantity: 1 }]);

    expect(res.status).toBe(201);
    expect(res.body.data.subtotal).toBe(37990000);
    expect(res.body.data.items[0]).toMatchObject({ variantId: '512-den', variantLabel: '512GB · Đen', price: 37990000 });
    const stored = await Product.findById('variant-phone').lean();
    expect(stored.stock).toBe(2);
    expect(stored.variants.find((variant) => variant.id === '512-den')).toMatchObject({ stock: 0, sold: 1 });
    expect(stored.variants.find((variant) => variant.id === '256-den').stock).toBe(2);
  });

  it('refuses a phone with several versions when none is chosen, and a sold-out version', async () => {
    await seedPhone();
    const token = await customerToken();

    const none = await order(token, [{ productId: 'variant-phone', quantity: 1 }]);
    expect(none.status).toBe(400);
    expect(none.body.message).toMatch(/chọn phiên bản/);

    const short = await order(token, [{ productId: 'variant-phone', variantId: '512-den', quantity: 2 }]);
    expect(short.status).toBe(400);
    expect(short.body.message).toMatch(/512GB · Đen.*không đủ/);

    const unknown = await order(token, [{ productId: 'variant-phone', variantId: 'nope', quantity: 1 }]);
    expect(unknown.status).toBe(400);
    expect(unknown.body.message).toMatch(/không còn bán/);
  });

  it('uses the only version when an old cart sends none', async () => {
    await seedPhone({ variants: [versions[0]], ...variantTotals([versions[0]]) });
    const token = await customerToken();

    const res = await order(token, [{ productId: 'variant-phone', quantity: 1 }]);

    expect(res.status).toBe(201);
    expect(res.body.data.items[0].variantId).toBe('256-den');
  });

  it('puts the stock back on the same version when the order is cancelled', async () => {
    await seedPhone();
    const token = await customerToken();
    const placed = await order(token, [{ productId: 'variant-phone', variantId: '256-den', quantity: 2 }]);
    expect(placed.status).toBe(201);

    const cancel = await request(app)
      .put(`/api/orders/${placed.body.data.id}/cancel`)
      .set('Authorization', `Bearer ${token}`);

    expect(cancel.status).toBe(200);
    const stored = await Product.findById('variant-phone').lean();
    expect(stored.stock).toBe(3);
    expect(stored.variants.find((variant) => variant.id === '256-den')).toMatchObject({ stock: 2, sold: 0 });
  });
});

describe('admin edits versions', () => {
  it('recomputes price and stock from the versions sent by the admin', async () => {
    const { brandId, categoryId } = await ensureTaxonomy();
    const token = await adminToken();

    const created = await request(app)
      .post('/api/admin/products')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Admin Variant Phone',
        brandId,
        categoryId,
        price: 1,
        stock: 999,
        variants: [
          { storage: '128GB', color: 'Xanh', price: 21990000, oldPrice: 22990000, stock: 3 },
          { storage: '256GB', color: 'Xanh', price: 24990000, oldPrice: 25990000, stock: 4 },
        ],
      });

    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ price: 21990000, oldPrice: 22990000, stock: 7, storage: '128GB / 256GB' });
    expect(created.body.data.variants.map((variant) => variant.id)).toEqual(['128gb-xanh', '256gb-xanh']);

    const edited = await request(app)
      .put(`/api/admin/products/${created.body.data.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Admin Variant Phone 2', price: 5, stock: 1 });
    expect(edited.status).toBe(200);
    expect(edited.body.data).toMatchObject({ name: 'Admin Variant Phone 2', price: 21990000, stock: 7 });
  });

  // The admin list was loaded before the customer ordered, then the form is saved.
  it('keeps the stock and sales of orders placed while the form was open', async () => {
    await seedPhone();
    const admin = await adminToken();
    const save = (variants) => request(app)
      .put('/api/admin/products/variant-phone')
      .set('Authorization', `Bearer ${admin}`)
      .send({ name: 'Variant Phone', stock: 3, baseStock: 3, variants });
    const opened = versions.map((variant) => ({ ...variant, baseStock: variant.stock }));
    expect((await order(await customerToken(), [{ productId: 'variant-phone', variantId: '256-den', quantity: 1 }])).status).toBe(201);

    const saved = await save(opened);
    expect(saved.status).toBe(200);
    expect(saved.body.data).toMatchObject({ stock: 2, sold: 1 });
    expect(saved.body.data.variants[0]).toMatchObject({ stock: 1, sold: 1 });
    expect(saved.body.data.variants[0]).not.toHaveProperty('baseStock');

    // Restocking 2 -> 12 in the same old form adds 10 to what is left.
    const restocked = await save([{ ...opened[0], stock: 12 }, opened[1]]);
    expect(restocked.body.data.variants[0]).toMatchObject({ stock: 11, sold: 1 });
    expect(restocked.body.data).toMatchObject({ stock: 12, sold: 1 });
  });

  it('applies only the change of stock on an item without versions', async () => {
    await seedPhone({ variants: [], stock: 4, sold: 6 });
    const token = await adminToken();
    const save = (body) => request(app).put('/api/admin/products/variant-phone').set('Authorization', `Bearer ${token}`).send(body);

    expect((await save({ stock: 5, baseStock: 5, variants: [] })).body.data).toMatchObject({ stock: 4, sold: 6 });
    expect((await save({ stock: 8, baseStock: 5 })).body.data.stock).toBe(7);
    expect((await save({ stock: 9 })).body.data.stock).toBe(9);
    expect((await save({ stock: 1, baseStock: -1 })).status).toBe(422);
  });

  it('saves an old record that has no stock, sales or update date stored', async () => {
    await seedPhone({ variants: [] });
    await Product.collection.updateOne({ _id: 'variant-phone' }, { $unset: { stock: '', sold: '', updatedAt: '' } });
    const saved = await request(app)
      .put('/api/admin/products/variant-phone')
      .set('Authorization', `Bearer ${await adminToken()}`)
      .send({ stock: 4, baseStock: 0 });
    expect(saved.status).toBe(200);
    expect(saved.body.data.stock).toBe(4);
  });

  it('reads the item again when an order lands between reading and saving', async () => {
    await seedPhone();
    const productRepository = require('../src/repositories/productRepository');
    const { productService } = require('../src/services');
    const original = productRepository.updateIfUnchanged.bind(productRepository);
    const spy = jest.spyOn(productRepository, 'updateIfUnchanged').mockImplementationOnce(async (...args) => {
      await productRepository.reserveStock('variant-phone', 1, undefined, '256-den');
      return original(...args);
    });

    const saved = await productService.update('variant-phone', {
      description: 'mới', variants: versions.map((variant) => ({ ...variant, baseStock: variant.stock })),
    });
    expect(spy).toHaveBeenCalledTimes(2);
    expect(saved).toMatchObject({ description: 'mới', stock: 2, sold: 1 });
    spy.mockRestore();
  });

  it('rejects versions without price or with duplicate storage and colour', async () => {
    const { brandId, categoryId } = await ensureTaxonomy();
    const token = await adminToken();
    const send = (variants) => request(app)
      .post('/api/admin/products')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Bad Variants', brandId, categoryId, price: 1, variants });

    expect((await send([{ storage: '128GB', price: 0 }])).status).toBe(422);
    expect((await send([{ storage: '128GB', color: 'Đen', price: 1 }, { storage: '128gb', color: 'đen', price: 2 }])).status).toBe(422);
    expect((await send([{ price: 1000 }])).status).toBe(422);
  });
});

describe('chatbot and migration', () => {
  it('quotes a phone with versions from its lowest price and lists every version', async () => {
    await seedPhone();

    const { result, cards } = await chatTools.execute('get_product_details', { name: 'Variant Phone' }, {});

    expect(result.product).toMatchObject({ price: 30990000, priceFrom: true });
    expect(result.product.variants).toEqual([
      { label: '256GB · Đen', storage: '256GB', ram: '', color: 'Đen', price: 30990000, oldPrice: 34990000, inStock: true, stock: 2 },
      { label: '512GB · Đen', storage: '512GB', ram: '', color: 'Đen', price: 37990000, oldPrice: 40990000, inStock: true, stock: 1 },
    ]);
    expect(cards[0]).toMatchObject({ hasVariants: true });
  });

  it('adds the sourced versions to existing phones and keeps their stock total', async () => {
    const ids = await ensureTaxonomy();
    await Product.create({ _id: 'old-ip15', name: 'iPhone 15', ...ids, price: 16990000, stock: 10, sold: 20, status: 'active' });
    const logs = [];

    const dry = await migrateProductVariants({ write: false, log: (line) => logs.push(line), Product });
    expect(dry.changes).toHaveLength(1);
    expect((await Product.findById('old-ip15').lean()).variants).toHaveLength(0);

    await migrateProductVariants({ write: true, log: () => {}, Product });
    const migrated = await Product.findById('old-ip15').lean();
    expect(migrated.variants).toHaveLength(10);
    expect(migrated).toMatchObject({ price: 21990000, stock: 10, sold: 20 });

    const again = await migrateProductVariants({ write: true, log: () => {}, Product });
    expect(again.skipped).toEqual(['iPhone 15']);
  });
});
