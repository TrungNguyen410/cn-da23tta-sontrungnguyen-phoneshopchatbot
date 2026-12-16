import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MySpecialOrders from './MySpecialOrders';

const { specialOrderApiMock, paymentApiMock } = vi.hoisted(() => ({
  specialOrderApiMock: { mine: vi.fn(), cancel: vi.fn(), setRefundAccount: vi.fn() },
  paymentApiMock: { getConfig: vi.fn() },
}));
vi.mock('../../api/specialOrderApi', () => ({ specialOrderApi: specialOrderApiMock }));
vi.mock('../../api/paymentApi', () => ({ paymentApi: paymentApiMock }));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const quote = { price: 8000000, shippingFee: 40000, depositPercent: 30, depositAmount: 2400000, estimatedDays: 7, note: '', expiresAt: '2026-12-18T10:00:00.000Z' };
const request = (overrides) => ({
  id: 'so-1',
  code: 'YC2612150001',
  productName: 'Google Pixel 10 Pro',
  variantNote: '256GB',
  status: 'quoted',
  depositStatus: 'none',
  paidAmount: 0,
  depositDue: 2400000,
  remainingAmount: 8040000,
  refundAmount: 0,
  refundAccount: { bankName: '', accountNumber: '', accountName: '' },
  quote,
  history: [{ status: 'requested', at: '2026-12-15T08:00:00.000Z' }],
  createdAt: '2026-12-15T08:00:00.000Z',
  ...overrides,
});

const renderList = () => render(<MemoryRouter><MySpecialOrders /></MemoryRouter>);

describe('MySpecialOrders', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    paymentApiMock.getConfig.mockResolvedValue({
      providers: { bank: { enabled: true, autoConfirm: false, display: { bankBin: '970436', bankName: 'Vietcombank', accountNumber: '1234567890', accountName: 'PHONESHOPAI' } } },
    });
  });
  afterEach(cleanup);

  it('shows the deposit QR with the request code as the transfer content', async () => {
    specialOrderApiMock.mine.mockResolvedValue([request()]);
    renderList();

    const qr = await screen.findByRole('img', { name: 'Mã QR chuyển khoản cọc YC2612150001' });
    expect(qr.getAttribute('src')).toContain('amount=2400000');
    expect(qr.getAttribute('src')).toContain('addInfo=YC2612150001');
    expect(screen.getByText('Trả khi nhận máy')).toBeInTheDocument();
  });

  it('warns that the deposit is lost when cancelling after the shop ordered the phone', async () => {
    specialOrderApiMock.mine.mockResolvedValue([request({ status: 'ordered', depositStatus: 'paid', paidAmount: 2400000, depositDue: 0, remainingAmount: 5640000 })]);
    specialOrderApiMock.cancel.mockResolvedValue(request({ status: 'cancelled', depositStatus: 'forfeited', paidAmount: 2400000 }));
    renderList();

    fireEvent.click(await screen.findByRole('button', { name: 'Hủy yêu cầu' }));
    expect(screen.getByText(/KHÔNG được hoàn 2\.400\.000/)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Hủy yêu cầu' }).at(-1));
    await waitFor(() => expect(specialOrderApiMock.cancel).toHaveBeenCalledWith('so-1', { reason: 'Khách hủy yêu cầu', acceptForfeit: true }));
  });

  it('asks for the refund account when money is due back', async () => {
    specialOrderApiMock.mine.mockResolvedValue([request({ status: 'cancelled', depositStatus: 'refund_required', paidAmount: 2400000, refundAmount: 2400000, cancelReason: 'Nhà cung cấp hết hàng' })]);
    specialOrderApiMock.setRefundAccount.mockImplementation(async (_id, account) => request({ status: 'cancelled', depositStatus: 'refund_required', refundAmount: 2400000, refundAccount: account }));
    renderList();

    expect(await screen.findByText('Lý do hủy: Nhà cung cấp hết hàng')).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Ngân hàng' }), { target: { value: 'Vietcombank' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Số tài khoản' }), { target: { value: '0123 456 789' } });
    fireEvent.change(screen.getByRole('textbox', { name: 'Tên chủ tài khoản' }), { target: { value: 'PHAM AN' } });
    fireEvent.click(screen.getByRole('button', { name: 'Lưu tài khoản' }));

    await waitFor(() => expect(specialOrderApiMock.setRefundAccount).toHaveBeenCalledWith('so-1', { bankName: 'Vietcombank', accountNumber: '0123456789', accountName: 'PHAM AN' }));
  });
});
