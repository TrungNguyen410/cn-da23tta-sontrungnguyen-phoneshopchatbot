// Slow stock and new items, mirroring backend dashboardService.inventory (agreed 15/12/2026):
// slow stock = on sale, in stock, on sale for at least 30 days and not ordered in the last 30 days
// (cancelled orders do not count); new = added in the last 7 days.
export const SLOW_STOCK_DAYS = 30;
export const NEW_ITEM_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export const isNewItem = (item, now = Date.now()) => (
  Boolean(item?.createdAt) && new Date(item.createdAt).getTime() >= now - NEW_ITEM_DAYS * DAY_MS
);

// Last order date of each item, keyed "product:<id>" / "accessory:<id>".
export const lastSaleDates = (orders = []) => {
  const dates = new Map();
  orders.filter((order) => order.status !== 'cancelled').forEach((order) => {
    (order.items || []).forEach((line) => {
      const type = line.accessoryId || line.type === 'accessory' ? 'accessory' : 'product';
      const id = line.accessoryId || line.productId || line.id;
      const key = `${type}:${id}`;
      if (!dates.has(key) || new Date(order.createdAt) > new Date(dates.get(key))) dates.set(key, order.createdAt);
    });
  });
  return dates;
};

export function buildInventory({ products = [], accessories = [], orders = [], now = Date.now(), limit } = {}) {
  const slowSince = now - SLOW_STOCK_DAYS * DAY_MS;
  const lastSold = lastSaleDates(orders);
  const describe = (type) => (item) => ({
    id: item.id,
    name: item.name,
    image: item.image || '',
    price: item.price,
    sold: Number(item.sold || 0),
    stock: Number(item.stock || 0),
    type,
    status: item.status,
    createdAt: item.createdAt || null,
    lastSoldAt: lastSold.get(`${type}:${item.id}`) || null,
  });
  const catalog = [...products.map(describe('product')), ...accessories.map(describe('accessory'))];
  const cut = (items) => (limit ? items.slice(0, limit) : items);
  const slow = catalog
    .filter((item) => item.status === 'active' && item.stock > 0
      && (!item.createdAt || new Date(item.createdAt).getTime() <= slowSince)
      && !(item.lastSoldAt && new Date(item.lastSoldAt).getTime() >= slowSince))
    .sort((left, right) => right.stock - left.stock || left.name.localeCompare(right.name, 'vi'));
  const added = (type) => catalog
    .filter((item) => item.type === type && isNewItem(item, now))
    .sort((left, right) => new Date(right.createdAt) - new Date(left.createdAt));
  const newProducts = added('product');
  const newAccessories = added('accessory');
  return {
    slowStock: { days: SLOW_STOCK_DAYS, total: slow.length, items: cut(slow) },
    newProducts: { days: NEW_ITEM_DAYS, total: newProducts.length, items: cut(newProducts) },
    newAccessories: { days: NEW_ITEM_DAYS, total: newAccessories.length, items: cut(newAccessories) },
  };
}
