// Product versions (dung lượng × màu), mirroring backend/src/utils/productVariants.js.
export const MAX_VARIANTS = 30;

export const hasVariants = (product) => Array.isArray(product?.variants) && product.variants.length > 0;
// Several versions: the price shown on cards is "Từ ..." and the buyer must pick one.
export const hasChoice = (product) => Array.isArray(product?.variants) && product.variants.length > 1;

export const findVariant = (product, variantId) => (
  hasVariants(product) ? product.variants.find((variant) => variant.id === variantId) || null : null
);

export const variantLabel = (variant) => {
  if (!variant) return '';
  const memory = variant.ram && variant.storage ? `${variant.ram}/${variant.storage}` : variant.storage || variant.ram || '';
  return [memory, variant.color].filter(Boolean).join(' · ');
};

// Memory option ("16GB/512GB" or "256GB") used to group versions in the picker.
export const memoryOf = (variant) => (
  variant.ram && variant.storage ? `${variant.ram}/${variant.storage}` : variant.storage || variant.ram || ''
);

const unique = (values) => [...new Set(values.filter(Boolean))];
export const memoryOptions = (product) => unique((product?.variants || []).map(memoryOf));
export const colorOptions = (product, memory) => unique(
  (product?.variants || []).filter((variant) => !memory || memoryOf(variant) === memory).map((variant) => variant.color),
);

// First version in stock (cheapest first), else the cheapest; used as the default selection.
export const defaultVariant = (product) => {
  if (!hasVariants(product)) return null;
  const byPrice = [...product.variants].sort((left, right) => left.price - right.price);
  return byPrice.find((variant) => variant.stock > 0) || byPrice[0];
};

const slug = (text) => text
  .normalize('NFD')
  .replace(/[̀-ͯ]/g, '')
  .replace(/đ/gi, 'd')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '');

const toAmount = (value) => {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? Math.round(number) : 0;
};
const toCount = (value) => {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : 0;
};

export const normalizeVariants = (variants = []) => {
  const used = new Set();
  return variants.slice(0, MAX_VARIANTS).map((raw, index) => {
    const variant = {
      ram: String(raw?.ram || '').trim(),
      storage: String(raw?.storage || '').trim(),
      color: String(raw?.color || '').trim(),
      price: toAmount(raw?.price),
      oldPrice: toAmount(raw?.oldPrice),
      stock: toCount(raw?.stock),
      sold: toCount(raw?.sold),
    };
    let id = String(raw?.id || '').trim() || slug(`${variant.ram} ${variant.storage} ${variant.color}`) || `v${index + 1}`;
    while (used.has(id)) id = `${id}-${index + 1}`;
    used.add(id);
    return { id, ...variant };
  });
};

// The admin form may have been opened before customers ordered. It sends the stock it showed
// (baseStock) with the stock typed, so only the admin's own change is applied to today's stock.
export const editedStock = (typed, base, current) => {
  const hasBase = base !== undefined && base !== null && Number.isFinite(Number(base));
  return hasBase ? Math.max(0, toCount(current) + toCount(typed) - toCount(base)) : toCount(typed);
};

// Versions as saved by the admin: "sold" always comes from the orders already recorded, never from the form.
export const mergeVariantEdits = (variants = [], existing = []) => normalizeVariants(variants).map((variant, index) => {
  const current = existing.find((item) => item.id === variant.id);
  if (!current) return { ...variant, sold: 0 };
  return { ...variant, sold: toCount(current.sold), stock: editedStock(variant.stock, variants[index]?.baseStock, current.stock) };
});

export const variantTotals = (variants = []) => {
  if (!variants.length) return {};
  const cheapest = variants.reduce((low, variant) => (variant.price < low.price ? variant : low), variants[0]);
  const oldPrice = cheapest.oldPrice > cheapest.price ? cheapest.oldPrice : 0;
  const distinct = (field) => unique(variants.map((variant) => variant[field])).join(' / ');
  return {
    ...(distinct('storage') ? { storage: distinct('storage') } : {}),
    ...(distinct('ram') ? { ram: distinct('ram') } : {}),
    price: cheapest.price,
    oldPrice,
    discountPercent: oldPrice ? Math.round(((oldPrice - cheapest.price) / oldPrice) * 100) : 0,
    stock: variants.reduce((sum, variant) => sum + variant.stock, 0),
    sold: variants.reduce((sum, variant) => sum + variant.sold, 0),
  };
};

// Cart lines of the same phone in different versions are separate lines.
export const cartLineId = (productId, variantId) => (variantId ? `${productId}:${variantId}` : productId);
