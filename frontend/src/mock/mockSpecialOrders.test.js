import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '../utils/constants';
import { storage } from '../utils/storage';
import { saveStoreSettings } from '../utils/storeSettings';
import { cancelOutcome, depositFor } from '../utils/specialOrder';
import { mockDb } from './mockDb';

// Mock-mode "Đặt hàng theo yêu cầu", matching backend/tests/special-orders.test.js.

const setSession = (user) => {
  storage.set(STORAGE_KEYS.currentUser, user);
  storage.set(STORAGE_KEYS.token, `token-${user.id}`);
};
const customer = { id: 'user-customer', role: 'customer', status: 'active' };
const other = { id: 'user-other', role: 'customer', status: 'active' };
const admin = { id: 'user-admin', role: 'admin', status: 'active' };
const receiver = {
  fullName: 'Pham An',
  email: 'an@example.com',
  phone: '0912345678',
  address: '1 Lê Lợi',
  province: 'Hà Nội',
  ward: 'Phường Hoàn Kiếm',
};
const create = (overrides = {}) => mockDb.createSpecialOrder({ productName: 'Google Pixel 10 Pro', variantNote: '256GB', customer: receiver, ...overrides });

describe('mock special orders', () => {
  beforeEach(() => {
    mockDb.reset();
    storage.remove(STORAGE_KEYS.mockSettings);
    setSession(customer);
  });
  afterEach(() => {
    mockDb.reset();
    storage.remove(STORAGE_KEYS.mockSettings);
    storage.remove(STORAGE_KEYS.currentUser);
    storage.remove(STORAGE_KEYS.token);
  });

  it('keeps the deposit rules of the backend', () => {
    expect(depositFor(8000000)).toBe(2400000);
    expect(depositFor(7777777, 30)).toBe(2334000);
    const ordered = { status: 'ordered', paidAmount: 2500000, quote: { depositAmount: 2400000 } };
    expect(cancelOutcome(ordered, 'customer')).toEqual({ depositStatus: 'refund_required', refundAmount: 100000, keptAmount: 2400000 });
    expect(cancelOutcome({ ...ordered, status: 'deposited' }, 'customer')).toMatchObject({ refundAmount: 2500000, keptAmount: 0 });
    expect(cancelOutcome(ordered, 'admin', 'refund')).toMatchObject({ refundAmount: 2500000, keptAmount: 0 });
  });

  it('creates a request with a YC code for its owner only, and not for admin accounts', async () => {
    const created = await create();
    expect(created).toMatchObject({ status: 'requested', statusLabel: 'Chờ báo giá', depositStatus: 'none', userId: customer.id });
    expect(created.code).toMatch(/^YC\d{10}$/);
    expect(await mockDb.mySpecialOrders()).toHaveLength(1);

    setSession(other);
    expect(await mockDb.mySpecialOrders()).toHaveLength(0);
    await expect(mockDb.mySpecialOrder(created.id)).rejects.toMatchObject({ response: { status: 404 } });

    setSession(admin);
    await expect(create()).rejects.toMatchObject({ response: { status: 403 } });
  });

  it('quotes with the shop deposit rate and shipping by the order rules, then takes the deposit and delivers', async () => {
    saveStoreSettings({ specialOrderDepositPercent: 20 });
    const created = await create();
    const quoted = await mockDb.quoteSpecialOrder(created.id, { price: 8000000, estimatedDays: 7 });
    expect(quoted.quote).toMatchObject({ price: 8000000, shippingFee: 40000, depositPercent: 20, depositAmount: 1600000 });
    expect(quoted).toMatchObject({ status: 'quoted', depositDue: 1600000, remainingAmount: 8040000 });

    const deposited = await mockDb.confirmSpecialOrderDeposit(created.id, { reference: 'FT123' });
    expect(deposited).toMatchObject({ status: 'deposited', depositStatus: 'paid', paidAmount: 1600000, remainingAmount: 6440000 });
    await mockDb.advanceSpecialOrder(created.id, { status: 'ordered' });
    await expect(mockDb.advanceSpecialOrder(created.id, { status: 'completed' })).rejects.toThrow('Không thể chuyển');
    await mockDb.advanceSpecialOrder(created.id, { status: 'shipping' });
    expect(await mockDb.advanceSpecialOrder(created.id, { status: 'completed' })).toMatchObject({ status: 'completed' });

    const notices = storage.get(STORAGE_KEYS.mockNotifications).filter((item) => item.type === 'special_order');
    expect(notices.map((item) => item.title)).toEqual(expect.arrayContaining([
      `Đã có báo giá cho yêu cầu ${created.code}`,
      `Đã nhận cọc yêu cầu ${created.code}`,
      `Yêu cầu ${created.code} đã hoàn tất`,
    ]));
  });

  it('asks before the customer loses the deposit, then refunds what is due to the account they enter', async () => {
    const created = await create();
    await mockDb.quoteSpecialOrder(created.id, { price: 8000000 });
    await mockDb.confirmSpecialOrderDeposit(created.id, { reference: 'FT1' });
    await mockDb.advanceSpecialOrder(created.id, { status: 'ordered' });

    await expect(mockDb.cancelMySpecialOrder(created.id)).rejects.toMatchObject({ response: { status: 409 } });
    const forfeited = await mockDb.cancelMySpecialOrder(created.id, { acceptForfeit: true });
    expect(forfeited).toMatchObject({ status: 'cancelled', depositStatus: 'forfeited', refundAmount: 0 });

    const second = await create({ productName: 'Nothing Phone 4' });
    await mockDb.quoteSpecialOrder(second.id, { price: 10000000 });
    await mockDb.confirmSpecialOrderDeposit(second.id, { reference: 'FT2' });
    setSession(admin);
    const cancelled = await mockDb.cancelSpecialOrderByAdmin(second.id, { reason: 'Nhà cung cấp hết hàng' });
    expect(cancelled).toMatchObject({ depositStatus: 'refund_required', refundAmount: 3000000 });
    await expect(mockDb.markSpecialOrderRefunded(second.id, { reference: 'HT1' })).rejects.toThrow('Khách chưa nhập tài khoản');

    setSession(customer);
    const withAccount = await mockDb.setSpecialOrderRefundAccount(second.id, { bankName: 'Vietcombank', accountNumber: '0123 456 789', accountName: 'pham an' });
    expect(withAccount.refundAccount).toEqual({ bankName: 'Vietcombank', accountNumber: '0123456789', accountName: 'PHAM AN' });
    setSession(admin);
    expect(await mockDb.markSpecialOrderRefunded(second.id, { reference: 'HT1' })).toMatchObject({ depositStatus: 'refunded', refundReference: 'HT1' });
  });

  it('cancels a quote not paid within 3 days', async () => {
    const created = await create();
    await mockDb.quoteSpecialOrder(created.id, { price: 5000000 });
    mockDb.expireSpecialOrderQuotes(Date.now() + 3 * 24 * 60 * 60 * 1000 + 1000);
    const [expired] = await mockDb.mySpecialOrders();
    expect(expired).toMatchObject({ status: 'cancelled', cancelledBy: 'system', depositStatus: 'none' });
  });
});
