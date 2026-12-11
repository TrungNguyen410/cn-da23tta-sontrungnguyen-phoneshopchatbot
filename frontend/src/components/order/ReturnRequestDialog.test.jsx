import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { returnApi } from '../../api/returnApi';
import ReturnRequestDialog from './ReturnRequestDialog';

vi.mock('../../api/returnApi', () => ({ returnApi: { eligibility: vi.fn(), create: vi.fn() } }));
vi.mock('react-toastify', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const order = { id: 'o1', orderNumber: 'TP2612110001' };
const rules = {
  canReturn: true,
  canExchange: true,
  returnUntil: '2026-12-18T00:00:00.000Z',
  exchangeUntil: '2027-01-10T00:00:00.000Z',
  openRequest: null,
  items: [{ itemIndex: 0, name: 'Return Phone', variantLabel: '256GB', price: 10000000, image: '', remaining: 2 }],
};

describe('ReturnRequestDialog', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    returnApi.eligibility.mockResolvedValue(rules);
    returnApi.create.mockResolvedValue({ id: 'r1', code: 'DT2612110001-1' });
  });
  afterEach(cleanup);

  it('shows the 10% fee and asks for a refund account when returning', async () => {
    const onCreated = vi.fn();
    render(<ReturnRequestDialog order={order} onClose={vi.fn()} onCreated={onCreated} />);

    fireEvent.click(await screen.findByLabelText(/Trả hàng hoàn tiền/));
    fireEvent.change(screen.getByLabelText('Số lượng đổi trả Return Phone'), { target: { value: '2' } });
    expect(screen.getByText('Dự kiến hoàn:').parentElement).toHaveTextContent('18.000.000');

    fireEvent.change(screen.getByLabelText('Lý do *'), { target: { value: 'changed_mind' } });
    fireEvent.change(screen.getByLabelText('Mô tả tình trạng *'), { target: { value: 'Không hợp nhu cầu sử dụng.' } });
    fireEvent.change(screen.getByLabelText('Ngân hàng'), { target: { value: 'Vietcombank' } });
    fireEvent.change(screen.getByLabelText('Số tài khoản'), { target: { value: '0123 456 789' } });
    fireEvent.change(screen.getByLabelText('Tên chủ tài khoản'), { target: { value: 'PHAM AN' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gửi yêu cầu' }));

    await waitFor(() => expect(onCreated).toHaveBeenCalled());
    expect(returnApi.create).toHaveBeenCalledWith({
      orderId: 'o1',
      type: 'return',
      reason: 'changed_mind',
      description: 'Không hợp nhu cầu sử dụng.',
      items: [{ itemIndex: 0, quantity: 2 }],
      refundAccount: { bankName: 'Vietcombank', accountNumber: '0123456789', accountName: 'PHAM AN' },
    });
  });

  it('offers only defect reasons for an exchange and explains an open request', async () => {
    const { unmount } = render(<ReturnRequestDialog order={order} onClose={vi.fn()} onCreated={vi.fn()} />);
    await screen.findByLabelText(/Đổi máy mới/);
    expect(screen.queryByLabelText('Ngân hàng')).not.toBeInTheDocument();
    expect(screen.getAllByRole('option').map((option) => option.value)).toEqual(['defect', 'wrong_item']);
    unmount();

    returnApi.eligibility.mockResolvedValue({ ...rules, openRequest: { id: 'r0', code: 'DT1-1', status: 'approved' } });
    render(<ReturnRequestDialog order={order} onClose={vi.fn()} onCreated={vi.fn()} />);
    expect(await screen.findByText(/DT1-1/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Gửi yêu cầu' })).not.toBeInTheDocument();
  });
});
