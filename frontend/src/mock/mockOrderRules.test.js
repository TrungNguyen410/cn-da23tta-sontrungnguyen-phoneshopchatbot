import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '../utils/constants';
import { storage } from '../utils/storage';
import { buildDashboard, buildRevenue } from './mockDashboard';
import { mockDb } from './mockDb';

// Mock-mode counterparts of the backend rules added on 11/12/2026.

const MINUTE = 60 * 1000;

const setSession = (user) => {
  storage.set(STORAGE_KEYS.currentUser, user);
  storage.set(STORAGE_KEYS.token, `token-${user.id}`);
};

const order = (overrides) => ({
  id: 'rule-order',
  orderNumber: 'TP261211RULE',
  status: 'pending',
  paymentMethod: 'bank',
  paymentStatus: 'pending',
  total: 2000000,
  items: [{ id: 'rule-phone', productId: 'rule-phone', name: 'Rule Phone', price: 1000000, quantity: 2, type: 'product' }],
  customer: { fullName: 'Khách', phone: '0912345678', address: '1 Lê Lợi' },
  createdAt: new Date().toISOString(),
  ...overrides,
});

describe('mock order business rules', () => {
  beforeEach(() => {
    mockDb.reset();
    storage.set(STORAGE_KEYS.mockProducts, [{ id: 'rule-phone', name: 'Rule Phone', price: 1000000, stock: 3, sold: 2, status: 'active' }]);
    setSession({ id: 'user-admin', role: 'admin', status: 'active' });
  });

  afterEach(() => {
    mockDb.reset();
    storage.remove(STORAGE_KEYS.currentUser);
    storage.remove(STORAGE_KEYS.token);
  });

  it('cancels an unpaid bank order past its deadline and returns the stock', async () => {
    storage.set(STORAGE_KEYS.mockOrders, [
      order({ paymentDueAt: new Date(Date.now() - MINUTE).toISOString() }),
      order({ id: 'fresh', orderNumber: 'TP261211FRESH', paymentDueAt: new Date(Date.now() + 10 * MINUTE).toISOString() }),
      order({ id: 'paid', orderNumber: 'TP261211PAID', status: 'confirmed', paymentStatus: 'paid', paymentDueAt: new Date(Date.now() - MINUTE).toISOString() }),
    ]);

    const expired = await mockDb.get('orders', 'rule-order');

    expect(expired.status).toBe('cancelled');
    expect(expired.cancelReason).toBe('payment_timeout');
    expect((await mockDb.get('orders', 'fresh')).status).toBe('pending');
    expect((await mockDb.get('orders', 'paid')).status).toBe('confirmed');
    expect(storage.get(STORAGE_KEYS.mockProducts)[0]).toMatchObject({ stock: 5, sold: 0 });
  });

  it('marks a COD order paid and records the delivery date on delivery', async () => {
    storage.set(STORAGE_KEYS.mockOrders, [order({ paymentMethod: 'cod', status: 'shipping' })]);

    const delivered = await mockDb.updateOrderStatus('rule-order', 'delivered');
    expect(delivered.paymentStatus).toBe('paid');
    expect(delivered.deliveredAt).toBeTruthy();

    const completed = await mockDb.updateOrderStatus('rule-order', 'completed');
    expect(completed.deliveredAt).toBe(delivered.deliveredAt);
  });
});

describe('mock dashboard rules', () => {
  it('counts revenue on the delivery date and reports delivered orders on their own', () => {
    const orders = [
      order({ id: 'a', status: 'completed', total: 3000000, createdAt: '2026-11-30T03:00:00.000Z', deliveredAt: '2026-12-02T03:00:00.000Z' }),
      order({ id: 'b', status: 'delivered', total: 1000000, createdAt: '2026-11-10T03:00:00.000Z' }),
    ];

    const revenue = buildRevenue(orders, { year: 2026, month: 12, now: new Date('2026-12-11T03:00:00.000Z') });
    expect(revenue.monthly[10]).toBe(1000000);
    expect(revenue.monthly[11]).toBe(3000000);
    expect(revenue.daily[1]).toBe(3000000);

    const { orderStatus } = buildDashboard({ orders, year: 2026, month: 12 });
    expect(Object.fromEntries(orderStatus.map((row) => [row.status, row.count]))).toEqual({
      pending: 0, confirmed: 0, shipping: 0, ready_for_pickup: 0, delivered: 1, completed: 1, cancelled: 0,
    });
  });
});
