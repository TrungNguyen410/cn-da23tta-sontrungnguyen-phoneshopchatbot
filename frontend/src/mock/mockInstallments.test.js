import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '../utils/constants';
import { storage } from '../utils/storage';
import { mockDb } from './mockDb';

// Mock-mode installment consultation, matching backend/tests/installments.test.js.

const base = { productId: 'gop-phone', variantId: '512gb-den', downPaymentPercent: 30, months: 12, fullName: 'Võ Thị Lan', phone: '0916 161 616' };

describe('mock installment requests', () => {
  beforeEach(() => {
    mockDb.reset();
    storage.set(STORAGE_KEYS.mockProducts, [{
      id: 'gop-phone', name: 'Gop Phone', price: 24000000, stock: 5, status: 'active',
      variants: [
        { id: '256gb-den', storage: '256GB', color: 'Đen', price: 24000000, stock: 3 },
        { id: '512gb-den', storage: '512GB', color: 'Đen', price: 30000000, stock: 2 },
      ],
    }]);
  });
  afterEach(() => mockDb.reset());

  it('stores the plan with the catalogue price, once per phone and version', async () => {
    const created = await mockDb.createInstallmentRequest({ ...base, price: 1 });
    expect(created).toMatchObject({ price: 30000000, monthlyEstimate: 1750000, phone: '0916161616', status: 'new', alreadyRequested: false });
    expect((await mockDb.createInstallmentRequest(base)).alreadyRequested).toBe(true);
    await expect(mockDb.createInstallmentRequest({ ...base, variantId: '' })).rejects.toThrow(/phiên bản/);
    await expect(mockDb.createInstallmentRequest({ ...base, months: 7 })).rejects.toThrow(/Kỳ hạn/);
    await expect(mockDb.createInstallmentRequest({ ...base, phone: '123' })).rejects.toThrow(/điện thoại/);
  });

  it('lets the admin mark a request contacted with a note', async () => {
    const created = await mockDb.createInstallmentRequest(base);
    const updated = await mockDb.updateInstallmentRequest(created.id, { status: 'contacted', adminNote: 'Đã gọi' });
    expect(updated).toMatchObject({ status: 'contacted', adminNote: 'Đã gọi' });
    expect(updated.contactedAt).toBeTruthy();
    expect(await mockDb.adminInstallmentRequests('new')).toEqual([]);
    await expect(mockDb.updateInstallmentRequest(created.id, { status: 'won' })).rejects.toThrow(/Trạng thái/);
  });
});
