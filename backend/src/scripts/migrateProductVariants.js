// Adds the sourced versions (src/seed/variantPrices.js) to phones already in the database, e.g. the
// Atlas demo database, which `npm run seed` would wipe. Only phones that still have no versions are
// touched. Their current stock and sold counts are spread over the new versions, so totals stay
// the same. Dry run by default: `npm run migrate:variants -- --write` applies the changes.
const { normalizeVariants, variantTotals } = require('../utils/productVariants');
const { variantSources, variantsFor } = require('../seed/variantPrices');

const connectionOptions = { autoIndex: false, autoCreate: false };

const loadWriteDependencies = () => ({
  ...require('../config/database'),
  mongoose: require('mongoose'),
  Product: require('../models/Product'),
});

// Splits `total` into `parts` whole numbers that add back up to it (earlier parts get the rest).
const spread = (total, parts) => {
  const base = Math.floor(total / parts);
  const extra = total - base * parts;
  return Array.from({ length: parts }, (_, index) => base + (index < extra ? 1 : 0));
};

const buildVariantUpdate = (product) => {
  const raw = variantsFor(product.name);
  if (!raw.length) return null;
  const stock = spread(Number(product.stock) || 0, raw.length);
  const sold = spread(Number(product.sold) || 0, raw.length);
  const variants = normalizeVariants(raw.map((variant, index) => ({ ...variant, stock: stock[index], sold: sold[index] })));
  const totals = variantTotals(variants);
  return {
    variants,
    ...totals,
    'specifications.Storage': totals.storage,
    ...(totals.ram ? { 'specifications.RAM': totals.ram } : {}),
  };
};

const migrateProductVariants = async ({ write = false, log = console.log, Product }) => {
  const names = Object.keys(variantSources);
  const products = await Product.find({ name: { $in: names }, isDeleted: { $ne: true } }).lean();
  const updates = [];
  const report = { found: products.length, skipped: [], changes: [], missing: [] };

  for (const product of products) {
    if (Array.isArray(product.variants) && product.variants.length) {
      report.skipped.push(product.name);
      continue;
    }
    const update = buildVariantUpdate(product);
    if (!update) continue;
    report.changes.push({
      id: product._id,
      name: product.name,
      versions: update.variants.length,
      price: `${product.price} -> ${update.price}`,
      stock: `${product.stock} -> ${update.stock}`,
    });
    updates.push({ updateOne: { filter: { _id: product._id }, update: { $set: update } } });
  }
  report.missing = names.filter((name) => !products.some((product) => product.name === name));

  log(JSON.stringify(report, null, 2));
  if (!write) {
    log('Dry run only. Re-run with --write after reviewing this report.');
    return report;
  }
  if (updates.length) await Product.bulkWrite(updates, { ordered: true });
  log(`Added versions to ${updates.length} products.`);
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
    return await migrateProductVariants({ write, log, Product: writeDependencies.Product });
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

module.exports = { buildVariantUpdate, migrateProductVariants, run, spread };
