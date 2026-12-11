import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '../utils/constants';
import { storage } from '../utils/storage';
import { mockDb } from './mockDb';

// Mock-mode "báo tôi khi có hàng", matching backend/tests/stock-alerts.test.js.

const setSession = (user) => {
  storage.set(STORAGE_KEYS.currentUser, user);
  storage.set(STORAGE_KEYS.token, `token-${user.id}`);
};
const signOut = () => {
  storage.remove(STORAGE_KEYS.currentUser);
  storage.remove(STORAGE_KEYS.token);
};

describe('mock stock alerts', () => {
  beforeEach(() => {
    mockDb.reset();
    storage.set(STORAGE_KEYS.mockProducts, [{ id: 'sold-out', name: 'Sold Out Phone', price: 1000000, stock: 0, sold: 3, status: 'active' }]);
  });
  afterEach(() => {
    mockDb.reset();
    signOut();
  });

  it('notifies a waiting customer when the admin restocks, and lists waiting guests for the admin', async () => {
    setSession({ id: 'user-customer', role: 'customer', status: 'active' });
    await expect(mockDb.subscribeStockAlert({ itemType: 'product', itemId: 'sold-out' })).resolves.toEqual({ subscribed: true, alreadySubscribed: false });
    await expect(mockDb.subscribeStockAlert({ itemType: 'product', itemId: 'sold-out' })).resolves.toMatchObject({ alreadySubscribed: true });
    signOut();
    await expect(mockDb.subscribeStockAlert({ itemType: 'product', itemId: 'sold-out' })).rejects.toThrow(/email/);
    await mockDb.subscribeStockAlert({ itemType: 'product', itemId: 'sold-out', email: 'guest@example.com' });

    setSession({ id: 'user-admin', role: 'admin', status: 'active' });
    expect(await mockDb.stockAlertSummary()).toEqual([
      expect.objectContaining({ itemId: 'sold-out', name: 'Sold Out Phone', waiting: 2, stock: 0 }),
    ]);
    await mockDb.save('products', { id: 'sold-out', stock: 4 });
    expect(await mockDb.stockAlertSummary()).toEqual([]);

    setSession({ id: 'user-customer', role: 'customer', status: 'active' });
    const { items } = await mockDb.notifications();
    expect(items[0]).toMatchObject({ type: 'stock', title: 'Sold Out Phone đã có hàng trở lại', link: '/products/sold-out' });
  });

  it('refuses an item that is still in stock', async () => {
    storage.set(STORAGE_KEYS.mockProducts, [{ id: 'in-stock', name: 'In Stock', price: 1, stock: 2, status: 'active' }]);
    await expect(mockDb.subscribeStockAlert({ itemType: 'product', itemId: 'in-stock', email: 'a@b.vn' })).rejects.toThrow(/còn hàng/);
  });
});
