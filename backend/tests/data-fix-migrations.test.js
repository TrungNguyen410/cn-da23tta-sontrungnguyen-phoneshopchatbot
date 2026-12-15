const Accessory = require('../src/models/Accessory');
const Order = require('../src/models/Order');
const Product = require('../src/models/Product');
const Review = require('../src/models/Review');
const Category = require('../src/models/Category');
const { migrateVietnameseLabels } = require('../src/scripts/migrateVietnameseLabels');
const { recalculateRatings } = require('../src/scripts/migrateReviewRatings');
const { backfillPaymentDeadlines } = require('../src/scripts/migrateBankPaymentDeadlines');
const { removePickupInvoice } = require('../src/scripts/migrateRemovePickupInvoice');
const KnowledgeArticle = require('../src/models/KnowledgeArticle');
const Notification = require('../src/models/Notification');
const ChatAnswer = require('../src/models/ChatAnswer');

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

  test('removes store pickup and company invoice data, and the dry run writes nothing', async () => {
    const order = (id, extra) => ({
      _id: id, orderNumber: id, status: 'confirmed', cancelReason: '', isDeleted: false, items: [],
      fulfillmentMethod: 'delivery', pickupStore: { name: '', address: '' }, pickupDeadline: null,
      invoice: { requested: false, status: 'none' }, ...extra,
    });
    await Order.collection.insertMany([
      order('PICKUP-READY', { fulfillmentMethod: 'pickup', status: 'ready_for_pickup', pickupDeadline: new Date() }),
      order('PICKUP-EXPIRED', { fulfillmentMethod: 'pickup', status: 'cancelled', cancelReason: 'pickup_timeout' }),
      order('INVOICE', { status: 'delivered', invoice: { requested: true, companyName: 'Cty A', status: 'issued', number: '1' } }),
      order('DELIVERY'),
      { _id: 'OLD', orderNumber: 'OLD', status: 'pending', cancelReason: '', isDeleted: false, items: [] },
    ]);
    const shipping = 'Mã FREESHIP miễn toàn bộ phí giao hàng. Khách được kiểm tra hàng trước khi nhận.';
    await KnowledgeArticle.collection.insertMany([
      {
        _id: 'kb-shipping', title: 'Giao hàng', category: 'shipping', active: true, isDeleted: false,
        keywords: ['giao hàng', 'nhận tại cửa hàng', 'nhan tai cua hang', 'lấy hàng'],
        content: `${shipping} Khách cũng có thể chọn "Nhận tại cửa hàng" khi đặt hàng: không mất phí vận chuyển; `
          + 'khi hàng sẵn sàng cửa hàng giữ hàng 3 ngày, quá hạn chưa nhận thì đơn tự hủy. '
          + 'Khách thanh toán tại quầy khi nhận hoặc chuyển khoản trước.',
      },
      {
        _id: 'kb-payment', title: 'Thanh toán', category: 'payment', active: true, isDeleted: false,
        keywords: ['cod', 'hóa đơn', 'hoa don', 'vat', 'xuất hóa đơn'],
        content: 'Hỗ trợ COD. Khách cần hóa đơn công ty (VAT) thì tick "Xuất hóa đơn công ty" khi đặt hàng.',
      },
      {
        _id: 'kb-warranty', title: 'Bảo hành', category: 'warranty', active: true, isDeleted: false,
        keywords: ['bảo hành'], content: 'Mang máy và hóa đơn (hoặc mã đơn) đến cửa hàng để được hỗ trợ.',
      },
    ]);
    await Notification.collection.insertMany([
      { _id: 'n-ready', userId: 'u1', type: 'order', title: 'Đơn PICKUP-READY đã sẵn sàng tại cửa hàng', isDeleted: false },
      { _id: 'n-invoice', userId: 'u1', type: 'order', title: 'Đã xuất hóa đơn cho đơn INVOICE', isDeleted: false },
      { _id: 'n-shipping', userId: 'u1', type: 'order', title: 'Đơn DELIVERY đang được giao', isDeleted: false },
    ]);
    await ChatAnswer.collection.insertMany([
      { _id: 'a-pickup', questionKey: 'giao hang', question: 'Giao hàng?', reply: 'Bạn có thể nhận tại cửa hàng miễn phí.', fingerprint: 'x', isDeleted: false },
      { _id: 'a-voucher', questionKey: 'voucher', question: 'Mã giảm giá?', reply: 'Đang có mã TET2027.', fingerprint: 'y', isDeleted: false },
    ]);

    const dryRun = await removePickupInvoice({ Order, KnowledgeArticle, Notification, ChatAnswer, log: silent });
    expect(dryRun.pickupOrders.map((row) => row.orderNumber)).toEqual(['PICKUP-READY', 'PICKUP-EXPIRED']);
    expect(dryRun.invoiceOrders).toEqual(['INVOICE']);
    expect(dryRun.knowledgeArticles).toEqual(['Giao hàng', 'Thanh toán']);
    expect((await Order.collection.findOne({ _id: 'PICKUP-READY' })).status).toBe('ready_for_pickup');

    await removePickupInvoice({ write: true, Order, KnowledgeArticle, Notification, ChatAnswer, log: silent });
    const orders = await Order.collection.find({}).sort({ _id: 1 }).toArray();
    orders.forEach((row) => ['fulfillmentMethod', 'pickupStore', 'pickupDeadline', 'invoice']
      .forEach((field) => expect(row).not.toHaveProperty(field)));
    const byId = Object.fromEntries(orders.map((row) => [row._id, row]));
    expect(byId['PICKUP-READY'].status).toBe('confirmed');
    expect([byId['PICKUP-EXPIRED'].status, byId['PICKUP-EXPIRED'].cancelReason]).toEqual(['cancelled', '']);
    expect(byId.INVOICE.status).toBe('delivered');
    expect(byId.OLD.status).toBe('pending');

    const kbShipping = await KnowledgeArticle.collection.findOne({ _id: 'kb-shipping' });
    expect([kbShipping.content, kbShipping.keywords]).toEqual([shipping, ['giao hàng']]);
    const kbPayment = await KnowledgeArticle.collection.findOne({ _id: 'kb-payment' });
    expect([kbPayment.content, kbPayment.keywords]).toEqual(['Hỗ trợ COD.', ['cod']]);
    expect((await KnowledgeArticle.collection.findOne({ _id: 'kb-warranty' })).content).toContain('hóa đơn (hoặc mã đơn)');

    const deleted = async (Model, id) => (await Model.collection.findOne({ _id: id })).isDeleted;
    expect([await deleted(Notification, 'n-ready'), await deleted(Notification, 'n-invoice'), await deleted(Notification, 'n-shipping')])
      .toEqual([true, true, false]);
    expect([await deleted(ChatAnswer, 'a-pickup'), await deleted(ChatAnswer, 'a-voucher')]).toEqual([true, false]);

    const again = await removePickupInvoice({ write: true, Order, KnowledgeArticle, Notification, ChatAnswer, log: silent });
    expect([again.orders, again.knowledgeArticles.length, again.notifications.length, again.chatAnswers.length]).toEqual([0, 0, 0, 0]);
  });
});
