import { describe, expect, it } from 'vitest';
import { buildInventory } from './inventory';

const NOW = new Date('2026-12-15T05:00:00.000Z').getTime();
const daysAgo = (days) => new Date(NOW - days * 24 * 60 * 60 * 1000).toISOString();
const product = (id, overrides = {}) => ({ id, name: id, price: 1000, stock: 5, status: 'active', createdAt: daysAgo(90), ...overrides });

// Agreed on 15/12/2026: slow stock = on sale, in stock, no order (except cancelled ones) for 30 days;
// new = added in the last 7 days. Mirrors backend dashboardService.inventory.
describe('buildInventory', () => {
  it('lists slow stock, most stock first, ignoring cancelled orders and items too new to judge', () => {
    const inventory = buildInventory({
      now: NOW,
      products: [
        product('tồn nhiều', { stock: 40 }),
        product('tồn ít', { stock: 2 }),
        product('mới bán', { stock: 9 }),
        product('bán lâu rồi', { stock: 6 }),
        product('chỉ có đơn hủy', { stock: 3 }),
        product('hết hàng', { stock: 0 }),
        product('ngừng bán', { status: 'inactive' }),
        product('vừa thêm', { stock: 50, createdAt: daysAgo(2) }),
      ],
      accessories: [product('sạc cũ', { stock: 7 })],
      orders: [
        { status: 'pending', createdAt: daysAgo(3), items: [{ productId: 'mới bán', type: 'product' }] },
        { status: 'completed', createdAt: daysAgo(45), items: [{ productId: 'bán lâu rồi', type: 'product' }] },
        { status: 'cancelled', createdAt: daysAgo(1), items: [{ productId: 'chỉ có đơn hủy', type: 'product' }] },
        // An accessory sharing an id with a phone does not count as a sale of the phone.
        { status: 'completed', createdAt: daysAgo(1), items: [{ accessoryId: 'tồn ít', type: 'accessory' }] },
      ],
    });

    expect(inventory.slowStock.days).toBe(30);
    expect(inventory.slowStock.items.map((item) => [item.name, item.type])).toEqual([
      ['tồn nhiều', 'product'], ['sạc cũ', 'accessory'], ['bán lâu rồi', 'product'], ['chỉ có đơn hủy', 'product'], ['tồn ít', 'product'],
    ]);
    expect(inventory.slowStock.items.find((item) => item.name === 'bán lâu rồi').lastSoldAt).toBe(daysAgo(45));
    expect(inventory.slowStock.items.find((item) => item.name === 'tồn nhiều').lastSoldAt).toBeNull();
  });

  it('lists phones and accessories added in the last 7 days, newest first, and cuts lists to the limit', () => {
    const inventory = buildInventory({
      now: NOW,
      limit: 1,
      products: [product('cũ'), product('hôm qua', { createdAt: daysAgo(1) }), product('hôm nay', { createdAt: daysAgo(0) }), product('ngừng bán mới', { status: 'inactive', createdAt: daysAgo(3) })],
      accessories: [product('ốp mới', { createdAt: daysAgo(6) }), product('ốp 8 ngày', { createdAt: daysAgo(8) })],
    });

    expect(inventory.newProducts).toMatchObject({ days: 7, total: 3 });
    expect(inventory.newProducts.items.map((item) => item.name)).toEqual(['hôm nay']);
    expect(inventory.newAccessories.total).toBe(1);
    expect(inventory.newAccessories.items[0]).toMatchObject({ name: 'ốp mới', type: 'accessory' });
  });
});
