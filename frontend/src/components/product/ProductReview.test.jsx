import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProductReview from './ProductReview';
import { reviewApi } from '../../api/reviewApi';

vi.mock('../../api/reviewApi', () => ({
  reviewApi: {
    getByProduct: vi.fn().mockResolvedValue([]),
    getByAccessory: vi.fn().mockResolvedValue([]),
    create: vi.fn().mockResolvedValue({}),
  },
}));
vi.mock('../../api/uploadApi', () => ({ uploadApi: { reviewImage: vi.fn() } }));
vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ isAuthenticated: true, user: { id: 'u1', fullName: 'Khách Test' } }),
}));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const submitReview = async () => {
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Dùng rất tốt, đúng như mô tả.' } });
  fireEvent.submit(screen.getByRole('textbox').closest('form'));
  await waitFor(() => expect(reviewApi.create).toHaveBeenCalledTimes(1));
  return reviewApi.create.mock.calls[0][0];
};

describe('ProductReview submit payload', () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(cleanup);

  it('sends only accessoryId for an accessory review', async () => {
    render(<ProductReview accessoryId="acc-1" onRequireLogin={vi.fn()} />);
    const payload = await submitReview();
    expect(payload.accessoryId).toBe('acc-1');
    expect(payload).not.toHaveProperty('productId');
  });

  it('sends only productId for a phone review', async () => {
    render(<ProductReview productId="p-1" onRequireLogin={vi.fn()} />);
    const payload = await submitReview();
    expect(payload.productId).toBe('p-1');
    expect(payload).not.toHaveProperty('accessoryId');
  });

  it('names each star for screen readers and blocks an emoji comment the server would reject', async () => {
    const { toast } = await import('react-toastify');
    render(<ProductReview productId="p-1" onRequireLogin={vi.fn()} />);
    expect(screen.getByRole('radiogroup', { name: 'Chọn số sao' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: '5 sao' })).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(screen.getByRole('radio', { name: '3 sao' }));
    expect(screen.getByRole('radio', { name: '3 sao' })).toHaveAttribute('aria-checked', 'true');

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Rất tốt 👍' } });
    fireEvent.submit(screen.getByRole('textbox').closest('form'));
    expect(toast.error).toHaveBeenCalledWith('Nội dung đánh giá cần ít nhất 10 ký tự');
    expect(reviewApi.create).not.toHaveBeenCalled();
  });
});
