// Gives a payment deadline to unpaid bank-transfer orders created before paymentDueAt existed
// (e.g. TP2612070001, TP2612070002). Without one, expireUnpaidBankOrders never sees them, so the
// order and its reserved stock stay forever. The deadline is createdAt + BANK_TRANSFER_TIMEOUT_MINUTES,
// the same rule new orders use; an order already past it is cancelled by the next expiry sweep.
// Dry run by default: `npm run migrate:payment-deadlines -- --write` applies the changes.
const env = require('../config/env');

const connectionOptions = { autoIndex: false, autoCreate: false };

const loadWriteDependencies = () => ({
  ...require('../config/database'),
  mongoose: require('mongoose'),
  Order: require('../models/Order'),
});

const backfillPaymentDeadlines = async ({
  write = false,
  log = console.log,
  Order,
  timeoutMinutes = env.bank.transferTimeoutMinutes,
}) => {
  const orders = await Order.find({
    isDeleted: { $ne: true },
    paymentMethod: 'bank',
    status: 'pending',
    paymentStatus: { $in: ['pending', 'failed'] },
    paymentDueAt: null,
  }, { orderNumber: 1, createdAt: 1 }).lean();

  const updates = orders.map((order) => ({
    orderNumber: order.orderNumber,
    paymentDueAt: new Date(new Date(order.createdAt).getTime() + timeoutMinutes * 60 * 1000),
    id: order._id,
  }));
  const report = updates.map(({ orderNumber, paymentDueAt }) => ({ orderNumber, paymentDueAt: paymentDueAt.toISOString() }));

  log(JSON.stringify(report, null, 2));
  if (!write) {
    log('Dry run only. Re-run with --write after reviewing this report.');
    return report;
  }
  if (updates.length) {
    await Order.bulkWrite(updates.map(({ id, paymentDueAt }) => ({
      updateOne: { filter: { _id: id, paymentDueAt: null }, update: { $set: { paymentDueAt } } },
    })), { ordered: true });
  }
  log(`Set a payment deadline on ${updates.length} orders.`);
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
    return await backfillPaymentDeadlines({ write, log, Order: writeDependencies.Order });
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

module.exports = { backfillPaymentDeadlines, run };
