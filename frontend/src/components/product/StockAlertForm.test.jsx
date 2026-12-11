import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { stockAlertApi } from '../../api/stockAlertApi';
import { useAuth } from '../../hooks/useAuth';
import StockAlertForm from './StockAlertForm';

vi.mock('../../api/stockAlertApi', () => ({ stockAlertApi: { subscribe: vi.fn() } }));
vi.mock('../../hooks/useAuth', () => ({ useAuth: vi.fn() }));

describe('StockAlertForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    stockAlertApi.subscribe.mockResolvedValue({ subscribed: true, alreadySubscribed: false });
  });
  afterEach(cleanup);

  it('asks a guest for an email and sends it with the chosen version', async () => {
    useAuth.mockReturnValue({ isAuthenticated: false, user: null });
    render(<StockAlertForm itemType="product" itemId="p1" variantId="512gb-den" label="Phiên bản 512GB · Đen" />);

    expect(screen.getByText(/Phiên bản 512GB · Đen đang hết hàng/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Email nhận thông báo'), { target: { value: 'khach@example.com' } });
    fireEvent.click(screen.getByRole('button', { name: 'Báo tôi khi có hàng' }));

    expect(await screen.findByRole('status')).toHaveTextContent('gửi email');
    expect(stockAlertApi.subscribe).toHaveBeenCalledWith({ itemType: 'product', itemId: 'p1', variantId: '512gb-den', email: 'khach@example.com' });
  });

  it('subscribes a signed-in customer without an email field and shows server errors', async () => {
    useAuth.mockReturnValue({ isAuthenticated: true, user: { id: 'u1', role: 'customer' } });
    stockAlertApi.subscribe.mockRejectedValueOnce(Object.assign(new Error('x'), { friendlyMessage: 'Sản phẩm đang còn hàng, bạn có thể đặt mua ngay' }));
    render(<StockAlertForm itemType="accessory" itemId="a1" />);

    expect(screen.queryByLabelText('Email nhận thông báo')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Báo tôi khi có hàng' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('còn hàng');

    fireEvent.click(screen.getByRole('button', { name: 'Báo tôi khi có hàng' }));
    expect(await screen.findByRole('status')).toHaveTextContent('mục Thông báo');
    expect(stockAlertApi.subscribe).toHaveBeenLastCalledWith({ itemType: 'accessory', itemId: 'a1' });
  });
});
