// Store pickup and company (VAT) invoices were removed on 15/12/2026. This clears what they left in
// the database: the order fields fulfillmentMethod, pickupStore, pickupDeadline and invoice; orders
// waiting at the store ('ready_for_pickup') go back to 'confirmed'; the cancel reason 'pickup_timeout'
// is cleared; knowledge-base sentences about the two features are dropped; notifications about them
// and stored chatbot answers that mention them are soft-deleted.
// Dry run by default: `npm run migrate:remove-pickup-invoice -- --write` applies the changes.
const connectionOptions = { autoIndex: false, autoCreate: false };

const REMOVED_ORDER_FIELDS = ['fulfillmentMethod', 'pickupStore', 'pickupDeadline', 'invoice'];
const REMOVED_KEYWORDS = ['nhận tại cửa hàng', 'nhan tai cua hang', 'lấy hàng', 'hóa đơn', 'hoa don', 'vat', 'xuất hóa đơn'];
const FEATURE_TEXT = /nhận tại cửa hàng|giữ hàng 3 ngày|thanh toán tại quầy|hóa đơn công ty|xuất hóa đơn/i;
const FEATURE_NOTIFICATION = /sẵn sàng tại cửa hàng|quá hạn nhận hàng|xuất hóa đơn/i;

const loadWriteDependencies = () => ({
  ...require('../config/database'),
  mongoose: require('mongoose'),
  Order: require('../models/Order'),
  KnowledgeArticle: require('../models/KnowledgeArticle'),
  Notification: require('../models/Notification'),
  ChatAnswer: require('../models/ChatAnswer'),
});

// Drops every sentence that talks about the removed features and keeps the rest as written.
const withoutFeatureSentences = (content) => String(content || '')
  .split(/(?<=[.!?])\s+/)
  .filter((sentence) => !FEATURE_TEXT.test(sentence))
  .join(' ');

const planOrders = async (Order) => {
  const orders = await Order.collection.find({
    $or: [
      ...REMOVED_ORDER_FIELDS.map((field) => ({ [field]: { $exists: true } })),
      { status: 'ready_for_pickup' },
      { cancelReason: 'pickup_timeout' },
    ],
  }, {
    projection: { orderNumber: 1, status: 1, cancelReason: 1, fulfillmentMethod: 1, invoice: 1 },
  }).toArray();
  return orders.map((order) => ({
    id: order._id,
    orderNumber: order.orderNumber,
    pickup: order.fulfillmentMethod === 'pickup',
    invoiceRequested: Boolean(order.invoice?.requested),
    status: order.status === 'ready_for_pickup' ? 'ready_for_pickup -> confirmed' : order.status,
    clearCancelReason: order.cancelReason === 'pickup_timeout',
  }));
};

const planArticles = async (KnowledgeArticle) => {
  const articles = await KnowledgeArticle.collection.find({}, { projection: { title: 1, content: 1, keywords: 1 } }).toArray();
  return articles
    .map((article) => {
      const content = withoutFeatureSentences(article.content);
      const keywords = (article.keywords || []).filter((keyword) => !REMOVED_KEYWORDS.includes(String(keyword).toLowerCase()));
      return {
        id: article._id,
        title: article.title,
        content,
        keywords,
        changed: content !== article.content || keywords.length !== (article.keywords || []).length,
      };
    })
    .filter((article) => article.changed);
};

const removePickupInvoice = async ({
  write = false,
  log = console.log,
  Order,
  KnowledgeArticle,
  Notification,
  ChatAnswer,
}) => {
  const orders = await planOrders(Order);
  const articles = await planArticles(KnowledgeArticle);
  const notifications = await Notification.collection
    .find({ isDeleted: { $ne: true }, title: FEATURE_NOTIFICATION }, { projection: { title: 1 } }).toArray();
  const answers = await ChatAnswer.collection
    .find({ isDeleted: { $ne: true }, reply: FEATURE_TEXT }, { projection: { question: 1 } }).toArray();

  const report = {
    orders: orders.length,
    pickupOrders: orders.filter((order) => order.pickup).map(({ orderNumber, status }) => ({ orderNumber, status })),
    invoiceOrders: orders.filter((order) => order.invoiceRequested).map(({ orderNumber }) => orderNumber),
    readyForPickupToConfirmed: orders.filter((order) => order.status.startsWith('ready_for_pickup')).map(({ orderNumber }) => orderNumber),
    pickupTimeoutCleared: orders.filter((order) => order.clearCancelReason).map(({ orderNumber }) => orderNumber),
    knowledgeArticles: articles.map(({ title }) => title),
    notifications: notifications.map(({ title }) => title),
    chatAnswers: answers.map(({ question }) => question),
  };
  log(JSON.stringify(report, null, 2));
  if (!write) {
    log('Dry run only. Re-run with --write after reviewing this report.');
    return report;
  }

  const unset = Object.fromEntries(REMOVED_ORDER_FIELDS.map((field) => [field, '']));
  if (orders.length) {
    await Order.collection.updateMany({ _id: { $in: orders.map(({ id }) => id) } }, { $unset: unset });
    await Order.collection.updateMany({ status: 'ready_for_pickup' }, { $set: { status: 'confirmed' } });
    await Order.collection.updateMany({ cancelReason: 'pickup_timeout' }, { $set: { cancelReason: '' } });
  }
  for (const article of articles) {
    await KnowledgeArticle.collection.updateOne(
      { _id: article.id },
      { $set: { content: article.content, keywords: article.keywords, updatedAt: new Date() } },
    );
  }
  const deletedAt = new Date();
  if (notifications.length) {
    await Notification.collection.updateMany(
      { _id: { $in: notifications.map(({ _id }) => _id) } },
      { $set: { isDeleted: true, deletedAt } },
    );
  }
  if (answers.length) {
    await ChatAnswer.collection.updateMany(
      { _id: { $in: answers.map(({ _id }) => _id) } },
      { $set: { isDeleted: true, deletedAt } },
    );
  }
  log(`Cleaned ${orders.length} orders, ${articles.length} knowledge articles, `
    + `${notifications.length} notifications and ${answers.length} stored chatbot answers.`);
  return report;
};

const run = async ({
  write = process.argv.includes('--write'),
  log = console.log,
  dependencies,
} = {}) => {
  const writeDependencies = dependencies || loadWriteDependencies();
  await writeDependencies.connectDB(undefined, writeDependencies.mongoose, connectionOptions);
  try {
    return await removePickupInvoice({ write, log, ...writeDependencies });
  } finally {
    await writeDependencies.disconnectDB();
  }
};

if (require.main === module) {
  run().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}

module.exports = { removePickupInvoice, withoutFeatureSentences, run };
