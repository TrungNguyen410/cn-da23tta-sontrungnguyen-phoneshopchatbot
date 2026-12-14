// Recomputes the stars of every phone and accessory from its approved reviews. Before 14/12/2026
// the rating was a number typed in by hand (seed data gave 4.4-4.7 to items nobody had reviewed),
// and approving a review never changed it. Items without an approved review get 0 stars and
// reviewCount 0, which the storefront shows as "Chưa có đánh giá".
// Dry run by default: `npm run migrate:ratings -- --write` applies the changes.
const connectionOptions = { autoIndex: false, autoCreate: false };

const loadWriteDependencies = () => ({
  ...require('../config/database'),
  mongoose: require('mongoose'),
  Product: require('../models/Product'),
  Accessory: require('../models/Accessory'),
  Review: require('../models/Review'),
});

const roundRating = (value) => Math.round(value * 10) / 10;

const summarize = async (Review) => {
  const rows = await Review.aggregate([
    { $match: { status: 'approved', isDeleted: false } },
    {
      $group: {
        _id: { productId: '$productId', accessoryId: '$accessoryId' },
        average: { $avg: '$rating' },
        count: { $sum: 1 },
      },
    },
  ]);
  const byProduct = new Map();
  const byAccessory = new Map();
  for (const row of rows) {
    const value = { rating: roundRating(row.average), reviewCount: row.count };
    if (row._id.accessoryId) byAccessory.set(row._id.accessoryId, value);
    else if (row._id.productId && row._id.productId !== 'general') byProduct.set(row._id.productId, value);
  }
  return { byProduct, byAccessory };
};

const planUpdates = (items, summary) => {
  const changes = [];
  const updates = [];
  for (const item of items) {
    const next = summary.get(item._id) || { rating: 0, reviewCount: 0 };
    if (item.rating === next.rating && item.reviewCount === next.reviewCount) continue;
    changes.push({ id: item._id, name: item.name, rating: `${item.rating ?? 0} -> ${next.rating}`, reviewCount: next.reviewCount });
    updates.push({ updateOne: { filter: { _id: item._id }, update: { $set: next } } });
  }
  return { changes, updates };
};

const recalculateRatings = async ({ write = false, log = console.log, Product, Accessory, Review }) => {
  const { byProduct, byAccessory } = await summarize(Review);
  const fields = { name: 1, rating: 1, reviewCount: 1 };
  const products = planUpdates(await Product.find({ isDeleted: { $ne: true } }, fields).lean(), byProduct);
  const accessories = planUpdates(await Accessory.find({ isDeleted: { $ne: true } }, fields).lean(), byAccessory);
  const report = { products: products.changes, accessories: accessories.changes };

  log(JSON.stringify(report, null, 2));
  if (!write) {
    log('Dry run only. Re-run with --write after reviewing this report.');
    return report;
  }
  if (products.updates.length) await Product.bulkWrite(products.updates, { ordered: true });
  if (accessories.updates.length) await Accessory.bulkWrite(accessories.updates, { ordered: true });
  log(`Updated ${products.updates.length} phones and ${accessories.updates.length} accessories.`);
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
    return await recalculateRatings({ write, log, ...writeDependencies });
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

module.exports = { recalculateRatings, run };
