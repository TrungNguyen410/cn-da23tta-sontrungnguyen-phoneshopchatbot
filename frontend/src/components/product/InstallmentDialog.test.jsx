import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installmentApi } from '../../api/installmentApi';
import { useAuth } from '../../hooks/useAuth';
import InstallmentDialog from './InstallmentDialog';

vi.mock('../../api/installmentApi', () => ({ installmentApi: { request: vi.fn() } }));
vi.mock('../../hooks/useAuth', () => ({ useAuth: vi.fn() }));

const product = { id: 'p1', name: 'Gop Phone', status: 'active' };
const variant = { id: '512gb-den', storage: '512GB', color: 'Đen', price: 30000000 };

describe('InstallmentDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuth.mockReturnValue({ user: { fullName: 'Võ Thị Lan', phone: '0916161616', email: '' } });
    installmentApi.request.mockResolvedValue({ id: 'i1', alreadyRequested: false });
  });
  afterEach(cleanup);

  it('shows an even split per term and sends the chosen plan without asking for ID data', async () => {
    render(<InstallmentDialog product={product} variant={variant} price={30000000} />);
    fireEvent.click(screen.getByRole('button', { name: /Đăng ký tư vấn trả góp/ }));

    // 30% down by default: 21.000.000đ split over 12 months.
    expect(screen.getByRole('row', { name: /12 tháng/ })).toHaveTextContent('1.750.000');
    fireEvent.change(screen.getByLabelText('Kỳ hạn'), { target: { value: '24' } });
    fireEvent.change(screen.getByLabelText('Trả trước'), { target: { value: '50' } });
    expect(screen.getByRole('row', { name: /24 tháng/ })).toHaveTextContent('625.000');
    expect(screen.getByText(/chưa gồm lãi và phí/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/CCCD|CMND/)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Đăng ký gói 24 tháng' }));
    await waitFor(() => expect(installmentApi.request).toHaveBeenCalledWith({
      productId: 'p1', variantId: '512gb-den', downPaymentPercent: 50, months: 24, fullName: 'Võ Thị Lan', phone: '0916161616',
    }));
    expect(await screen.findByRole('status')).toHaveTextContent('0916161616');
  });

  it('is hidden from admins', () => {
    useAuth.mockReturnValue({ user: { role: 'admin' } });
    render(<InstallmentDialog product={product} price={30000000} />);
    expect(screen.queryByRole('button', { name: /trả góp/ })).not.toBeInTheDocument();
  });
});
