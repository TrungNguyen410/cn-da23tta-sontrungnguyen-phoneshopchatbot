import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '../utils/constants';
import { storage } from '../utils/storage';
import { mayRequestReturn } from '../utils/returnPolicy';
import { buildRevenue } from './mockDashboard';
import { mockDb } from './mockDb';

// Mock-mode returns, matching backend/tests/returns.test.js.

const DAY = 24 * 60 * 60 * 1000;
const bank = { bankName: 'Vietcombank', accountNumber: '0123456789', accountName: 'PHAM AN' };
const setSession = (user) => {
  storage.set(STORAGE_KEYS.currentUser, user);
  storage.set(STORAGE_KEYS.token, `token-${user.id}`);
};
const customer = { id: 'user-customer', role: 'customer', status: 'active' };
const admin = { id: 'user-admin', role: 'admin', status: 'active' };
const order = (daysAgo, id = 'ret-order') => ({
  id,
  orderNumber: `TP2612${id.length}RET`,
  userId: 'user-customer',
  status: 'delivered',
  paymentMethod: 'cod',
  paymentStatus: 'paid',
  deliveredAt: new Date(Date.now() - daysAgo * DAY).toISOString(),
  createdAt: new Date(Date.now() - (daysAgo + 2) * DAY).toISOString(),
  items: [{ id: 'ret-phone', productId: 'ret-phone', variantId: '256', variantLabel: '256GB', name: 'Return Phone', price: 10000000, quantity: 2, type: 'product' }],
  subtotal: 20000000,
  total: 20000000,
  customer: { fullName: 'An', phone: '0912345678', address: '1 Lê Lợi' },
});

describe('mock returns', () => {
  beforeEach(() => {
    mockDb.reset();
    storage.set(STORAGE_KEYS.mockProducts, [{
      id: 'ret-phone', name: 'Return Phone', price: 10000000, stock: 3, sold: 0, status: 'active',
      variants: [{ id: '256', storage: '256GB', color: '', price: 10000000, oldPrice: 0, stock: 3, sold: 0 }],
    }]);
    storage.set(STORAGE_KEYS.mockOrders, [order(2), order(12, 'old-order-x')]);
    setSession(customer);
  });
  afterEach(() => {
    mockDb.reset();
    storage.remove(STORAGE_KEYS.currentUser);
    storage.remove(STORAGE_KEYS.token);
  });

  it('applies the 7-day return with a 10% fee and refunds the order, taking it off revenue', async () => {
    expect(await mockDb.returnEligibility('ret-order')).toMatchObject({ canReturn: true, canExchange: true });
    const request = await mockDb.createReturnRequest({
      orderId: 'ret-order', type: 'return', reason: 'changed_mind', description: 'Không hợp nhu cầu sử dụng.',
      items: [{ itemIndex: 0, quantity: 1 }], refundAccount: bank,
    });
    expect(request).toMatchObject({ fee: 1000000, refundAmount: 9000000, status: 'requested' });

    setSession(admin);
    await mockDb.updateReturnRequest(request.id, { status: 'approved' });
    await mockDb.updateReturnRequest(request.id, { status: 'received' });
    await mockDb.updateReturnRequest(request.id, { status: 'refunded' });
    const stored = storage.get(STORAGE_KEYS.mockOrders).find((item) => item.id === 'ret-order');
    expect(stored.refundedAmount).toBe(9000000);
    const year = new Date(stored.deliveredAt).getFullYear();
    expect(buildRevenue([stored], { year, month: 1 }).yearly.find((entry) => entry.year === year).total).toBe(11000000);

    setSession(customer);
    const { items } = await mockDb.notifications();
    expect(items.map((item) => item.title)).toContain(`Đã hoàn tiền yêu cầu ${request.code}`);
  });

  it('only exchanges within 30 days and for a defect, and takes the new unit from stock', async () => {
    await expect(mockDb.createReturnRequest({
      orderId: 'old-order-x', type: 'return', reason: 'other', description: 'Muốn trả lại máy này.', items: [{ itemIndex: 0, quantity: 1 }], refundAccount: bank,
    })).rejects.toThrow(/quá 7 ngày/);
    await expect(mockDb.createReturnRequest({
      orderId: 'old-order-x', type: 'exchange', reason: 'changed_mind', description: 'Muốn đổi máy khác.', items: [{ itemIndex: 0, quantity: 1 }],
    })).rejects.toThrow(/lỗi do nhà sản xuất/);
    const exchange = await mockDb.createReturnRequest({
      orderId: 'old-order-x', type: 'exchange', reason: 'defect', description: 'Camera bị mờ, không lấy nét.', items: [{ itemIndex: 0, quantity: 1 }],
    });
    await expect(mockDb.createReturnRequest({
      orderId: 'old-order-x', type: 'exchange', reason: 'defect', description: 'Máy thứ hai cũng lỗi.', items: [{ itemIndex: 0, quantity: 1 }],
    })).rejects.toThrow(/chưa xử lý xong/);

    setSession(admin);
    await expect(mockDb.updateReturnRequest(exchange.id, { status: 'rejected' })).rejects.toThrow(/lý do từ chối/);
    await mockDb.updateReturnRequest(exchange.id, { status: 'approved' });
    await mockDb.updateReturnRequest(exchange.id, { status: 'received' });
    await mockDb.updateReturnRequest(exchange.id, { status: 'exchanged' });
    const phone = storage.get(STORAGE_KEYS.mockProducts)[0];
    expect(phone).toMatchObject({ stock: 2, sold: 0 });
    expect(phone.variants[0].stock).toBe(2);
  });

  it('offers the Đổi trả button only for delivered orders inside 30 days', () => {
    expect(mayRequestReturn(order(2))).toBe(true);
    expect(mayRequestReturn(order(31))).toBe(false);
    expect(mayRequestReturn({ ...order(2), status: 'shipping' })).toBe(false);
  });
});
