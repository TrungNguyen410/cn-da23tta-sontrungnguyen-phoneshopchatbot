import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { toast } from 'react-toastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { contactApi } from '../../api/contactApi';
import { reviewApi } from '../../api/reviewApi';
import { inDays } from '../../utils/dateInput';
import ContactManagement from './ContactManagement';
import ReviewManagement from './ReviewManagement';
import VoucherManagement from './VoucherManagement';

vi.mock('../../api/reviewApi', () => ({ reviewApi: { getAllAdmin: vi.fn(), approve: vi.fn(), reject: vi.fn(), remove: vi.fn() } }));
vi.mock('../../api/contactApi', () => ({ contactApi: { getAllAdmin: vi.fn(), update: vi.fn(), remove: vi.fn() } }));
vi.mock('../../api/voucherApi', () => ({ voucherApi: { getAll: vi.fn().mockResolvedValue([]) } }));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

describe('admin pages report failed actions', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it('shows why a review could not be approved', async () => {
    reviewApi.getAllAdmin.mockResolvedValue([{ id: 'r1', userName: 'Lan', rating: 5, comment: 'Tốt', images: [], status: 'pending', createdAt: '2026-12-01' }]);
    reviewApi.approve.mockRejectedValue(new Error('Mất kết nối'));
    const { container } = render(<ReviewManagement />);
    await screen.findByText('Lan');
    fireEvent.click(container.querySelector('.approve'));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Mất kết nối'));
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('shows why the contacts could not be loaded', async () => {
    contactApi.getAllAdmin.mockRejectedValue(new Error('Máy chủ lỗi'));
    render(<ContactManagement />);
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Máy chủ lỗi'));
    expect(screen.getByText('Chưa có yêu cầu liên hệ')).toBeInTheDocument();
  });

  it('starts a new voucher today with 30 days to use it', async () => {
    render(<VoucherManagement />);
    fireEvent.click(await screen.findByRole('button', { name: /thêm voucher/i }));
    expect(screen.getByLabelText('Ngày bắt đầu')).toHaveValue(inDays(0));
    expect(screen.getByLabelText('Ngày kết thúc')).toHaveValue(inDays(30));
  });
});
