// Product versions (dung lượng × màu). A phone with variants sells each one at its own price and
// keeps its own stock; the product-level price/stock become summaries (lowest price, total stock)
// so listing, sorting, filters and the chatbot keep working on the product document.
const MAX_VARIANTS = 30;

const clean = (value, max = 40) => String(value ?? '').trim().slice(0, max);
const toAmount = (value) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.round(number) : 0;
};
const toCount = (value) => {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : 0;
};

const slug = (text) => text
  .normalize('NFD')
  .replace(/[̀-ͯ]/g, '')
  .replace(/đ/gi, 'd')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '');

const variantLabel = (variant) => {
  if (!variant) return '';
  const memory = variant.ram && variant.storage ? `${variant.ram}/${variant.storage}` : variant.storage || variant.ram || '';
  return [memory, variant.color].filter(Boolean).join(' · ');
};

const hasVariants = (product) => Array.isArray(product?.variants) && product.variants.length > 0;

const findVariant = (product, variantId) => (
  hasVariants(product) ? product.variants.find((variant) => variant.id === String(variantId || '')) || null : null
);

// Cleans admin input and gives every version a stable id (kept when the admin edits it).
const normalizeVariants = (variants = []) => {
  const used = new Set();
  return variants.slice(0, MAX_VARIANTS).map((raw, index) => {
    const variant = {
      ram: clean(raw?.ram, 20),
      storage: clean(raw?.storage, 20),
      color: clean(raw?.color),
      price: toAmount(raw?.price),
      oldPrice: toAmount(raw?.oldPrice),
      stock: toCount(raw?.stock),
      sold: toCount(raw?.sold),
    };
    let id = clean(raw?.id, 60) || slug(`${variant.ram} ${variant.storage} ${variant.color}`) || `v${index + 1}`;
    while (used.has(id)) id = `${id}-${index + 1}`;
    used.add(id);
    return { id, ...variant };
  });
};

// The admin form may have been opened before customers ordered. It sends the stock it showed
// (baseStock) with the stock typed, so only the admin's own change is applied to today's stock.
const editedStock = (typed, base, current) => {
  const hasBase = base !== undefined && base !== null && Number.isFinite(Number(base));
  return hasBase ? Math.max(0, toCount(current) + toCount(typed) - toCount(base)) : toCount(typed);
};

// Versions as saved by the admin: "sold" always comes from the orders already recorded, never from the form.
const mergeVariantEdits = (variants = [], existing = []) => normalizeVariants(variants).map((variant, index) => {
  const current = existing.find((item) => item.id === variant.id);
  if (!current) return { ...variant, sold: 0 };
  return { ...variant, sold: toCount(current.sold), stock: editedStock(variant.stock, variants[index]?.baseStock, current.stock) };
});

// Product-level summaries derived from the versions.
const variantTotals = (variants = []) => {
  if (!variants.length) return {};
  const cheapest = variants.reduce((low, variant) => (variant.price < low.price ? variant : low), variants[0]);
  const oldPrice = cheapest.oldPrice > cheapest.price ? cheapest.oldPrice : 0;
  const distinct = (field) => [...new Set(variants.map((variant) => variant[field]).filter(Boolean))].join(' / ');
  return {
    // "256GB / 512GB / 1TB" keeps spec display and keyword search meaningful.
    ...(distinct('storage') ? { storage: distinct('storage') } : {}),
    ...(distinct('ram') ? { ram: distinct('ram') } : {}),
    price: cheapest.price,
    oldPrice,
    discountPercent: oldPrice ? Math.round(((oldPrice - cheapest.price) / oldPrice) * 100) : 0,
    stock: variants.reduce((sum, variant) => sum + variant.stock, 0),
    sold: variants.reduce((sum, variant) => sum + variant.sold, 0),
  };
};

module.exports = {
  MAX_VARIANTS,
  editedStock,
  findVariant,
  hasVariants,
  mergeVariantEdits,
  normalizeVariants,
  variantLabel,
  variantTotals,
};
