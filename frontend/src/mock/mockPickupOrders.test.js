import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '../utils/constants';
import { storage } from '../utils/storage';
import { getNextOrderStatuses, orderTimeline } from '../utils/orderStatus';
import { mockDb } from './mockDb';

// Mock-mode store pickup, matching backend/tests/store-pickup.test.js.

const DAY = 24 * 60 * 60 * 1000;
const customer = { id: 'user-customer', role: 'customer', status: 'active', email: 'an@example.com', phone: '0912345678' };
const setSession = (user) => {
  storage.set(STORAGE_KEYS.currentUser, user);
  storage.set(STORAGE_KEYS.token, `token-${user.id}`);
};

describe('mock store pickup', () => {
  beforeEach(() => {
    mockDb.reset();
    storage.set(STORAGE_KEYS.mockProducts, [{ id: 'pick-phone', name: 'Pick Phone', price: 3000000, stock: 4, sold: 0, status: 'active' }]);
    storage.set(STORAGE_KEYS.mockOrders, []);
    setSession(customer);
  });
  afterEach(() => {
    mockDb.reset();
    storage.remove(STORAGE_KEYS.currentUser);
    storage.remove(STORAGE_KEYS.token);
  });

  const placePickup = () => mockDb.createOrder({
    items: [{ productId: 'pick-phone', quantity: 2 }],
    customer: { fullName: 'An', email: 'an@example.com', phone: '0912345678' },
    fulfillmentMethod: 'pickup',
    paymentMethod: 'cod',
  });

  it('charges no shipping, keeps the store address and is held 3 days once ready', async () => {
    const order = await placePickup();
    expect(order).toMatchObject({ fulfillmentMethod: 'pickup', shippingFee: 0, total: 6000000, trackingNumber: '' });
    expect(order.pickupStore.address).toMatch(/Nguyễn Huệ/);

    await mockDb.updateOrderStatus(order.id, 'confirmed');
    await expect(mockDb.updateOrderStatus(order.id, 'shipping')).rejects.toThrow(/không giao hàng/);
    const ready = await mockDb.updateOrderStatus(order.id, 'ready_for_pickup');
    expect(Math.abs(new Date(ready.pickupDeadline).getTime() - Date.now() - 3 * DAY)).toBeLessThan(60 * 1000);
    const collected = await mockDb.updateOrderStatus(order.id, 'delivered');
    expect(collected).toMatchObject({ paymentStatus: 'paid' });
    expect(collected.paymentAudit.note).toMatch(/tại cửa hàng/);
  });

  it('cancels an uncollected unpaid pickup order after the hold and returns the stock', async () => {
    const order = await placePickup();
    await mockDb.updateOrderStatus(order.id, 'confirmed');
    await mockDb.updateOrderStatus(order.id, 'ready_for_pickup');
    const orders = storage.get(STORAGE_KEYS.mockOrders);
    orders[0].pickupDeadline = new Date(Date.now() - 1000).toISOString();
    storage.set(STORAGE_KEYS.mockOrders, orders);

    const [stored] = await mockDb.ordersForUser('user-customer');
    expect(stored).toMatchObject({ status: 'cancelled', cancelReason: 'pickup_timeout' });
    expect(storage.get(STORAGE_KEYS.mockProducts)[0].stock).toBe(4);
    const { items } = await mockDb.notifications();
    expect(items.map((item) => item.title)).toContain(`Đơn ${order.orderNumber} đã tự hủy do quá hạn nhận hàng`);
  });

  it('offers the right next steps and timeline for each kind of order', () => {
    expect(getNextOrderStatuses('confirmed', { fulfillmentMethod: 'pickup' })).toEqual(['ready_for_pickup', 'cancelled']);
    expect(getNextOrderStatuses('confirmed', { fulfillmentMethod: 'delivery' })).toEqual(['shipping', 'cancelled']);
    expect(orderTimeline({ fulfillmentMethod: 'pickup' })).toContain('ready_for_pickup');
    expect(orderTimeline({})).toContain('shipping');
  });
});
