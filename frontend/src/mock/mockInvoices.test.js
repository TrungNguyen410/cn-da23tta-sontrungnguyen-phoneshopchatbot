import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEYS } from '../utils/constants';
import { storage } from '../utils/storage';
import { validateInvoice } from '../utils/companyInvoice';
import { mockDb } from './mockDb';

// Mock-mode company invoice, matching backend/tests/company-invoice.test.js.

const customer = { id: 'user-customer', role: 'customer', status: 'active', email: 'an@example.com', phone: '0912345678' };
const invoice = { companyName: 'Công ty TNHH Minh Phát', taxCode: '0312345678', address: '10 Lý Tự Trọng', email: 'KeToan@MinhPhat.vn' };

describe('mock company invoice', () => {
  beforeEach(() => {
    mockDb.reset();
    storage.set(STORAGE_KEYS.mockProducts, [{ id: 'inv-phone', name: 'Inv Phone', price: 12000000, stock: 4, sold: 0, status: 'active' }]);
    storage.set(STORAGE_KEYS.mockOrders, []);
    storage.set(STORAGE_KEYS.currentUser, customer);
    storage.set(STORAGE_KEYS.token, 'token-customer');
  });
  afterEach(() => {
    mockDb.reset();
    storage.remove(STORAGE_KEYS.currentUser);
    storage.remove(STORAGE_KEYS.token);
  });

  const place = (extra = {}) => mockDb.createOrder({
    items: [{ productId: 'inv-phone', quantity: 1 }],
    customer: { fullName: 'An', email: 'an@example.com', phone: '0912345678' },
    fulfillmentMethod: 'pickup',
    ...extra,
  });

  it('validates the tax code like the backend', () => {
    expect(validateInvoice(invoice)).toEqual({});
    expect(validateInvoice({ ...invoice, taxCode: '0312345678-001' })).toEqual({});
    expect(Object.keys(validateInvoice({ ...invoice, taxCode: '031234567' }))).toEqual(['invoiceTaxCode']);
    expect(Object.keys(validateInvoice({}))).toEqual(['invoiceCompanyName', 'invoiceTaxCode', 'invoiceAddress', 'invoiceEmail']);
  });

  it('stores the request and issues the invoice only after payment, telling the customer', async () => {
    const order = await place({ invoice });
    expect(order.invoice).toMatchObject({ requested: true, status: 'requested', email: 'ketoan@minhphat.vn' });
    await expect(place({ invoice: { ...invoice, taxCode: '1' } })).rejects.toThrow(/Mã số thuế/);

    await expect(mockDb.issueInvoice(order.id, '0000123')).rejects.toThrow(/đã được thanh toán/);
    for (const status of ['confirmed', 'ready_for_pickup', 'delivered']) await mockDb.updateOrderStatus(order.id, status);
    const issued = await mockDb.issueInvoice(order.id, '0000123');
    expect(issued.invoice).toMatchObject({ status: 'issued', number: '0000123' });

    const { items } = await mockDb.notifications();
    expect(items.map((item) => item.title)).toContain(`Đã xuất hóa đơn cho đơn ${order.orderNumber}`);
  });
});
