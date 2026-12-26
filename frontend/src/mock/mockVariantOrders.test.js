import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '../utils/constants';
import { storage } from '../utils/storage';
import { normalizeVariants, variantTotals } from '../utils/productVariants';
import { mockDb } from './mockDb';

// Mock-mode version rules, matching backend/tests/product-variants.test.js.

const receiver = {
  fullName: 'Trần Thu Hà',
  email: 'ha@example.com',
  phone: '0912345678',
  address: '5 Trần Phú',
  province: 'Hà Nội',
  ward: 'Phường Ba Đình',
};

const variants = normalizeVariants([
  { storage: '256GB', color: 'Đen', price: 30990000, oldPrice: 34990000, stock: 2 },
  { storage: '512GB', color: 'Đen', price: 37990000, oldPrice: 40990000, stock: 1 },
]);

const setSession = (user) => {
  storage.set(STORAGE_KEYS.currentUser, user);
  storage.set(STORAGE_KEYS.token, `token-${user.id}`);
};
const stored = () => storage.get(STORAGE_KEYS.mockProducts).find((item) => item.id === 'v-phone');

describe('mock product versions', () => {
  beforeEach(() => {
    mockDb.reset();
    storage.set(STORAGE_KEYS.mockProducts, [
      { id: 'v-phone', name: 'Variant Phone', status: 'active', variants, ...variantTotals(variants) },
    ]);
    setSession({ id: 'user-customer', role: 'customer', status: 'active' });
  });

  afterEach(() => {
    mockDb.reset();
    storage.remove(STORAGE_KEYS.currentUser);
    storage.remove(STORAGE_KEYS.token);
  });

  it('charges the chosen version and moves its stock back on cancel', async () => {
    const order = await mockDb.createOrder({ items: [{ productId: 'v-phone', variantId: '512gb-den', quantity: 1 }], customer: receiver });

    expect(order.subtotal).toBe(37990000);
    expect(order.items[0]).toMatchObject({ variantId: '512gb-den', variantLabel: '512GB · Đen' });
    expect(stored().stock).toBe(2);
    expect(stored().variants[1]).toMatchObject({ stock: 0, sold: 1 });

    await mockDb.cancelMyOrder(order.id);
    expect(stored().stock).toBe(3);
    expect(stored().variants[1]).toMatchObject({ stock: 1, sold: 0 });
  });

  it('requires a version and enough stock in it', async () => {
    await expect(mockDb.createOrder({ items: [{ productId: 'v-phone', quantity: 1 }], customer: receiver }))
      .rejects.toThrow(/chọn phiên bản/);
    await expect(mockDb.createOrder({ items: [{ productId: 'v-phone', variantId: '512gb-den', quantity: 2 }], customer: receiver }))
      .rejects.toThrow(/512GB · Đen.*không đủ/);
  });

  it('keeps the stock and sales of an order placed while the admin form was open', async () => {
    const opened = stored();
    await mockDb.createOrder({ items: [{ productId: 'v-phone', variantId: '256gb-den', quantity: 1 }], customer: receiver });
    await mockDb.save('products', {
      ...opened, baseStock: opened.stock, variants: opened.variants.map((variant) => ({ ...variant, baseStock: variant.stock })),
    });

    expect(stored()).toMatchObject({ stock: 2, sold: 1 });
    expect(stored().variants[0]).toMatchObject({ stock: 1, sold: 1 });
    expect(stored()).not.toHaveProperty('baseStock');
  });

  it('recomputes price and stock when the admin saves versions', async () => {
    setSession({ id: 'user-admin', role: 'admin', status: 'active' });
    const saved = await mockDb.save('products', {
      id: 'v-phone',
      variants: [{ storage: '128GB', color: 'Xanh', price: 21990000, oldPrice: 22990000, stock: 4 }],
    });

    expect(saved).toMatchObject({ price: 21990000, oldPrice: 22990000, stock: 4, storage: '128GB' });
    expect(saved.variants[0].id).toBe('128gb-xanh');
  });
});
