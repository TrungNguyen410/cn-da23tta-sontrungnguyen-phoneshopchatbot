import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '../utils/constants';
import { storage } from '../utils/storage';
import { mockDb } from './mockDb';

const setSession = (user) => {
  storage.set(STORAGE_KEYS.currentUser, user);
  storage.set(STORAGE_KEYS.token, `token-${user.id}`);
};

const order = {
  id: 'notify-order',
  orderNumber: 'TP261211NOTE',
  userId: 'user-customer',
  status: 'pending',
  paymentMethod: 'cod',
  paymentStatus: 'pending',
  total: 1000000,
  items: [],
  customer: { fullName: 'Khách', phone: '0911111111', address: '1 Lê Lợi' },
  createdAt: '2026-12-11T03:00:00.000Z',
};

describe('mock notifications', () => {
  beforeEach(() => {
    mockDb.reset();
    storage.set(STORAGE_KEYS.mockOrders, [order]);
  });

  afterEach(() => {
    mockDb.reset();
    storage.remove(STORAGE_KEYS.currentUser);
    storage.remove(STORAGE_KEYS.token);
  });

  it('notifies the customer when the shop changes the order and lets them read it', async () => {
    setSession({ id: 'user-admin', role: 'admin', status: 'active' });
    await mockDb.updateOrderStatus('notify-order', 'confirmed');

    setSession({ id: 'user-customer', role: 'customer', status: 'active' });
    const list = await mockDb.notifications();
    expect(list.unread).toBe(1);
    expect(list.items[0]).toMatchObject({ title: 'Đơn TP261211NOTE đã được xác nhận', link: '/account?tab=orders' });

    await mockDb.markNotificationRead(list.items[0].id);
    expect((await mockDb.notifications()).unread).toBe(0);
  });

  it('does not notify the customer about their own cancellation', async () => {
    setSession({ id: 'user-customer', role: 'customer', status: 'active' });
    await mockDb.cancelMyOrder('notify-order');

    expect((await mockDb.notifications()).items).toHaveLength(0);
  });

  it('marks all notifications read for the signed-in customer only', async () => {
    storage.set(STORAGE_KEYS.mockNotifications, [
      { id: 'a', userId: 'user-customer', title: 'A', message: 'a', readAt: null, createdAt: '2026-12-11T03:00:00.000Z' },
      { id: 'b', userId: 'user-3', title: 'B', message: 'b', readAt: null, createdAt: '2026-12-11T03:00:00.000Z' },
    ]);
    setSession({ id: 'user-customer', role: 'customer', status: 'active' });

    await expect(mockDb.markAllNotificationsRead()).resolves.toEqual({ updated: 1 });
    await expect(mockDb.markNotificationRead('b')).rejects.toMatchObject({ response: { status: 404 } });
    expect(storage.get(STORAGE_KEYS.mockNotifications).find((item) => item.id === 'b').readAt).toBeNull();
  });
});
