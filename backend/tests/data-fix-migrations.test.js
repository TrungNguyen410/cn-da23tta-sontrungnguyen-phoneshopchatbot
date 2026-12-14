const Accessory = require('../src/models/Accessory');
const Order = require('../src/models/Order');
const Product = require('../src/models/Product');
const Review = require('../src/models/Review');
const Category = require('../src/models/Category');
const { migrateVietnameseLabels } = require('../src/scripts/migrateVietnameseLabels');
const { recalculateRatings } = require('../src/scripts/migrateReviewRatings');
const { backfillPaymentDeadlines } = require('../src/scripts/migrateBankPaymentDeadlines');

const silent = () => {};
const target = { brandId: 'brand-x', categoryId: 'category-x', price: 1000000, status: 'active' };

describe('data fix migrations', () => {
  test('recalculates stars from approved reviews only, and the dry run writes nothing', async () => {
    await Product.collection.insertMany([
      { ...target, _id: 'p-reviewed', name: 'Reviewed', rating: 4.7, isDeleted: false },
      { ...target, _id: 'p-unreviewed', name: 'Unreviewed', rating: 4.5, isDeleted: false },
    ]);
    await Accessory.collection.insertOne({ ...target, _id: 'a-1', name: 'Accessory', rating: 4.6, isDeleted: false });
    const review = (id, rating, status, extra) => ({
      _id: id, userId: `u-${id}`, userName: 'Khách', rating, comment: 'Đánh giá đủ dài để hợp lệ.', status, isDeleted: false, ...extra,
    });
    await Review.collection.insertMany([
      review('r1', 5, 'approved', { productId: 'p-reviewed', accessoryId: null }),
      review('r2', 4, 'approved', { productId: 'p-reviewed', accessoryId: null }),
      review('r3', 1, 'pending', { productId: 'p-reviewed', accessoryId: null }),
      review('r4', 1, 'approved', { productId: 'p-reviewed', accessoryId: null, isDeleted: true }),
      review('r5', 3, 'approved', { productId: 'general', accessoryId: 'a-1' }),
      review('r6', 5, 'approved', { productId: 'general', accessoryId: null }),
    ]);

    await recalculateRatings({ Product, Accessory, Review, log: silent });
    expect((await Product.collection.findOne({ _id: 'p-unreviewed' })).rating).toBe(4.5);

    await recalculateRatings({ write: true, Product, Accessory, Review, log: silent });
    const reviewed = await Product.collection.findOne({ _id: 'p-reviewed' });
    const unreviewed = await Product.collection.findOne({ _id: 'p-unreviewed' });
    const accessory = await Accessory.collection.findOne({ _id: 'a-1' });
    expect([reviewed.rating, reviewed.reviewCount]).toEqual([4.5, 2]);
    expect([unreviewed.rating, unreviewed.reviewCount]).toEqual([0, 0]);
    expect([accessory.rating, accessory.reviewCount]).toEqual([3, 1]);

    const again = await recalculateRatings({ write: true, Product, Accessory, Review, log: silent });
    expect(again).toEqual({ products: [], accessories: [] });
  });

  test('gives old unpaid bank orders a deadline from their creation time and leaves the rest alone', async () => {
    const createdAt = new Date('2026-12-07T03:00:00Z');
    const order = (id, extra) => ({
      _id: id, orderNumber: id, paymentMethod: 'bank', status: 'pending', paymentStatus: 'pending',
      paymentDueAt: null, createdAt, isDeleted: false, items: [], ...extra,
    });
    await Order.collection.insertMany([
      order('OLD-BANK'),
      order('PAID-BANK', { paymentStatus: 'paid' }),
      order('COD', { paymentMethod: 'cod' }),
      order('CANCELLED', { status: 'cancelled' }),
      order('HAS-DEADLINE', { paymentDueAt: new Date('2026-12-08T00:00:00Z') }),
    ]);

    const dryRun = await backfillPaymentDeadlines({ Order, timeoutMinutes: 15, log: silent });
    expect(dryRun.map((row) => row.orderNumber)).toEqual(['OLD-BANK']);
    expect((await Order.collection.findOne({ _id: 'OLD-BANK' })).paymentDueAt).toBeNull();

    await backfillPaymentDeadlines({ write: true, Order, timeoutMinutes: 15, log: silent });
    expect((await Order.collection.findOne({ _id: 'OLD-BANK' })).paymentDueAt).toEqual(new Date('2026-12-07T03:15:00Z'));
    expect((await Order.collection.findOne({ _id: 'PAID-BANK' })).paymentDueAt).toBeNull();
    expect((await Order.collection.findOne({ _id: 'HAS-DEADLINE' })).paymentDueAt).toEqual(new Date('2026-12-08T00:00:00Z'));
  });

  test('adds accents to old seed labels and translates sample reviews, keeping edited text', async () => {
    await Category.collection.insertMany([
      { _id: 'category-3', name: 'Sac', slug: 'sac', description: 'Chargers and cables', active: true, isDeleted: false },
      { _id: 'category-4', name: 'Đồng hồ thông minh', slug: 'dong-ho', description: 'Sửa tay', active: true, isDeleted: false },
    ]);
    await Accessory.collection.insertOne({ ...target, _id: 'acc-sac', name: 'Charger', specifications: { Type: 'Sac' }, isDeleted: false });
    await Review.collection.insertMany([
      { _id: 'review-1', userId: 'u1', userName: 'Nguyen Minh Anh', productId: 'phone-1', accessoryId: null, rating: 5, comment: 'Great product quality and fast delivery.', status: 'approved', isDeleted: false },
      { _id: 'review-2', userId: 'u1', userName: 'Nguyen Minh Anh', productId: 'general', accessoryId: null, rating: 5, comment: 'Khách đã sửa nội dung này.', status: 'approved', isDeleted: false },
    ]);

    await migrateVietnameseLabels({ Category, Accessory, Review, log: silent });
    expect((await Category.collection.findOne({ _id: 'category-3' })).name).toBe('Sac');

    await migrateVietnameseLabels({ write: true, Category, Accessory, Review, log: silent });
    expect(await Category.collection.findOne({ _id: 'category-3' })).toEqual(expect.objectContaining({ name: 'Sạc', description: 'Củ sạc và cáp sạc' }));
    expect((await Category.collection.findOne({ _id: 'category-4' })).name).toBe('Đồng hồ thông minh');
    expect((await Accessory.collection.findOne({ _id: 'acc-sac' })).specifications.Type).toBe('Sạc');
    expect(await Review.collection.findOne({ _id: 'review-1' })).toEqual(expect.objectContaining({
      userName: 'Nguyễn Minh Anh', comment: 'Máy đẹp, chất lượng tốt, giao hàng nhanh.',
    }));
    expect((await Review.collection.findOne({ _id: 'review-2' })).comment).toBe('Khách đã sửa nội dung này.');
  });
});
