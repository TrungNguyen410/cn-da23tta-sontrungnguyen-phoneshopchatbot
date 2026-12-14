// Rewrites demo text that the first seed stored without accents or in English: category names and
// descriptions ("Sac" -> "Sạc"), the accessory "Type" spec that copied the category name, and the
// five sample reviews. Only values still equal to the old seed text are changed, so anything an
// admin edited by hand is kept. Dry run by default: `npm run migrate:labels -- --write` applies it.
const { categoryLabels, reviewerNames, sampleReviewComments } = require('../seed/vietnameseLabels');

const connectionOptions = { autoIndex: false, autoCreate: false };

const loadWriteDependencies = () => ({
  ...require('../config/database'),
  mongoose: require('mongoose'),
  Category: require('../models/Category'),
  Accessory: require('../models/Accessory'),
  Review: require('../models/Review'),
});

const migrateVietnameseLabels = async ({ write = false, log = console.log, Category, Accessory, Review }) => {
  const report = { categories: [], accessoryTypes: [], reviews: [] };
  const writes = [];

  for (const [id, label] of Object.entries(categoryLabels)) {
    const category = await Category.findOne({ _id: id, name: label.from }).lean();
    if (!category || label.from === label.name) continue;
    report.categories.push(`${label.from} -> ${label.name}`);
    writes.push(() => Category.updateOne(
      { _id: id, name: label.from },
      { $set: { name: label.name, description: label.description } },
    ));
  }

  for (const label of Object.values(categoryLabels)) {
    if (label.from === label.name) continue;
    const count = await Accessory.countDocuments({ 'specifications.Type': label.from });
    if (!count) continue;
    report.accessoryTypes.push(`${label.from} -> ${label.name} (${count})`);
    writes.push(() => Accessory.updateMany(
      { 'specifications.Type': label.from },
      { $set: { 'specifications.Type': label.name } },
    ));
  }

  for (const [id, text] of Object.entries(sampleReviewComments)) {
    const review = await Review.findOne({ _id: id, comment: text.from }).lean();
    if (!review) continue;
    report.reviews.push(id);
    writes.push(() => Review.updateOne(
      { _id: id, comment: text.from },
      { $set: { comment: text.comment, userName: reviewerNames[review.userName] || review.userName } },
    ));
  }

  log(JSON.stringify(report, null, 2));
  if (!write) {
    log('Dry run only. Re-run with --write after reviewing this report.');
    return report;
  }
  for (const apply of writes) await apply();
  log(`Applied ${writes.length} changes.`);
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
    return await migrateVietnameseLabels({ write, log, ...writeDependencies });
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

module.exports = { migrateVietnameseLabels, run };
