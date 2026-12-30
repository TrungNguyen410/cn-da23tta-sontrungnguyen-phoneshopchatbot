import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'react-toastify';
import Account from './Account';

const { accessoryApiMock, authMock, cartMock, orderApiMock, productApiMock } = vi.hoisted(() => ({
  accessoryApiMock: { getById: vi.fn() },
  authMock: {
    changePassword: vi.fn(),
    logout: vi.fn(),
    updateProfile: vi.fn(),
    user: {
      address: '1 Main Street',
      email: 'user@test.com',
      fullName: 'Test User',
      id: 'u1',
      phone: '0912345678',
    },
  },
  orderApiMock: {
    cancel: vi.fn(),
    getMyOrders: vi.fn(),
  },
  productApiMock: { getById: vi.fn() },
  cartMock: { addToCart: vi.fn() },
}));

vi.mock('../hooks/useAuth', () => ({ useAuth: () => authMock }));
vi.mock('../hooks/useCart', () => ({ useCart: () => cartMock }));
vi.mock('../api/orderApi', () => ({ orderApi: orderApiMock }));
vi.mock('../api/productApi', () => ({ productApi: productApiMock }));
vi.mock('../api/accessoryApi', () => ({ accessoryApi: accessoryApiMock }));
vi.mock('../components/common/BankTransferPanel', () => ({
  default: ({ order, onChange }) => (
    <button type="button" onClick={() => onChange({ ...order, status: 'confirmed', paymentStatus: 'paid' })}>
      QR {order.orderNumber} {order.paymentStatus}
    </button>
  ),
}));
vi.mock('../components/order/OrderLookupPanel', () => ({ default: () => null }));
vi.mock('../components/common/ConfirmModal', () => ({
  default: ({ open, onConfirm }) => open && <button type="button" onClick={onConfirm}>Confirm cancellation</button>,
}));
vi.mock('../components/common/EmptyState', () => ({ default: () => null }));
vi.mock('../components/common/Loading', () => ({ default: () => null }));
vi.mock('react-toastify', () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

describe('Account profile', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    authMock.updateProfile.mockResolvedValue(authMock.user);
    orderApiMock.getMyOrders.mockResolvedValue([]);
  });

  afterEach(() => {
    cleanup();
  });

  it('keeps the verified phone read-only and omits account identifiers from profile updates', async () => {
    const user = userEvent.setup();
    render(<MemoryRouter><Account /></MemoryRouter>);

    const profileForm = screen.getByRole('button', { name: 'Lưu thay đổi' }).closest('form');
    expect(within(profileForm).getByLabelText(/Số điện thoại đăng nhập/)).toHaveAttribute('readonly');
    expect(within(profileForm).queryByLabelText('Email *')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }));

    expect(authMock.updateProfile).toHaveBeenCalledWith({ fullName: 'Test User' });
  });

  it('shows the Google sign-in instead of a login phone and hides the password tab', async () => {
    const phoneUser = authMock.user;
    authMock.user = { id: 'g1', fullName: 'Google User', email: 'google.user@gmail.com', authProvider: 'google' };
    try {
      render(<MemoryRouter initialEntries={['/account?tab=password']}><Account /></MemoryRouter>);

      expect(screen.getByLabelText(/^Đăng nhập bằng/)).toHaveValue('Google · google.user@gmail.com');
      expect(screen.queryByLabelText(/Số điện thoại đăng nhập/)).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /Đổi mật khẩu/ })).not.toBeInTheDocument();
      expect(screen.queryByLabelText('Mật khẩu hiện tại')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Lưu thay đổi' })).toBeInTheDocument();
    } finally {
      authMock.user = phoneUser;
    }
  });

  it('adds a shipping address to the address book with the new ward list', async () => {
    const user = userEvent.setup();
    authMock.updateProfile.mockImplementation(async ({ shippingAddresses }) => ({ ...authMock.user, shippingAddresses }));
    render(<MemoryRouter><Account /></MemoryRouter>);

    expect(screen.getByText('Bạn chưa lưu địa chỉ nào.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Thêm địa chỉ/ }));
    expect(screen.getByLabelText(/Số nhà, tên đường/)).toHaveValue('1 Main Street');
    await user.selectOptions(screen.getByLabelText(/Tỉnh\/thành phố/), 'Hà Nội');
    const ward = screen.getByLabelText(/Phường\/xã\/đặc khu/);
    await waitFor(() => expect(ward).toHaveAttribute('list'));
    await user.type(ward, 'Ba Đình');
    await user.click(screen.getByRole('button', { name: 'Lưu địa chỉ' }));

    expect(authMock.updateProfile).toHaveBeenCalledWith({
      shippingAddresses: [{
        fullName: 'Test User',
        email: 'user@test.com',
        phone: '0912345678',
        address: '1 Main Street',
        province: 'Hà Nội',
        ward: 'Phường Ba Đình',
        isDefault: true,
      }],
    });
    expect(toast.success).toHaveBeenCalledWith('Đã thêm địa chỉ mới');
    expect(await screen.findByText('Địa chỉ 1')).toBeInTheDocument();
    expect(screen.getByText('Mặc định')).toBeInTheDocument();
  });

  it('changes the default and deletes entries of the address book', async () => {
    const user = userEvent.setup();
    const home = { id: 'a1', fullName: 'Test User', email: 'user@test.com', phone: '0912345678', address: '1 Main Street', province: 'Hà Nội', ward: 'Phường Ba Đình', isDefault: true };
    const office = { ...home, id: 'a2', address: '9 Office Road', isDefault: false };
    const original = authMock.user;
    authMock.user = { ...original, shippingAddresses: [home, office] };
    authMock.updateProfile.mockImplementation(async ({ shippingAddresses }) => ({ ...authMock.user, shippingAddresses }));
    try {
      render(<MemoryRouter><Account /></MemoryRouter>);

      await user.click(screen.getByRole('button', { name: /Đặt mặc định/ }));
      expect(authMock.updateProfile).toHaveBeenLastCalledWith({
        shippingAddresses: [{ ...home, isDefault: false }, { ...office, isDefault: true }],
      });

      await user.click(await screen.findByRole('button', { name: 'Xoá địa chỉ 1' }));
      await user.click(screen.getByRole('button', { name: 'Confirm cancellation' }));
      expect(authMock.updateProfile).toHaveBeenLastCalledWith({
        shippingAddresses: [{ ...office, isDefault: true }],
      });
      await waitFor(() => expect(screen.queryByText('1 Main Street, Phường Ba Đình, Hà Nội')).not.toBeInTheDocument());
    } finally {
      authMock.user = original;
    }
  });

  it('reorders from current catalog data and reports unavailable historical lines once', async () => {
    const user = userEvent.setup();
    orderApiMock.getMyOrders.mockResolvedValue([{
      id: 'order-1',
      orderNumber: 'TP1',
      createdAt: '2026-01-01',
      status: 'completed',
      total: 100,
      items: [
        { id: 'phone-1', productId: 'phone-1', name: 'Old Phone', quantity: 2, type: 'product' },
        { id: 'acc-1', accessoryId: 'acc-1', name: 'Old Case', quantity: 1, type: 'accessory' },
      ],
    }]);
    productApiMock.getById.mockResolvedValue({
      id: 'phone-1',
      name: 'Current Phone',
      price: 200,
      stock: 1,
      status: 'active',
    });
    accessoryApiMock.getById.mockResolvedValue({
      id: 'acc-1',
      name: 'Current Case',
      stock: 0,
      status: 'active',
    });
    render(<MemoryRouter initialEntries={['/account?tab=orders']}><Account /></MemoryRouter>);

    await user.click(await screen.findByRole('button', { name: /đặt lại/i }));
    expect(productApiMock.getById).toHaveBeenCalledWith('phone-1');
    expect(accessoryApiMock.getById).toHaveBeenCalledWith('acc-1');
    expect(cartMock.addToCart).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Current Phone', price: 200, stock: 1 }),
      1,
      'product',
      null,
    );
    expect(cartMock.addToCart).toHaveBeenCalledTimes(1);
    expect(toast.error).toHaveBeenCalledWith('Không thể thêm: Old Case');
  });

  it('shows a retryable order error instead of an empty order history', async () => {
    orderApiMock.getMyOrders.mockRejectedValue(new Error('Orders offline'));
    render(<MemoryRouter initialEntries={['/account?tab=orders']}><Account /></MemoryRouter>);

    expect(await screen.findByText('Orders offline')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /thử lại/i })).toBeInTheDocument();
  });

  it('shows shipping tracking directly in account order history', async () => {
    orderApiMock.getMyOrders.mockResolvedValue([{
      id: 'order-tracking',
      orderNumber: 'TPTRACKING',
      createdAt: '2026-07-29T08:00:00.000Z',
      estimatedDelivery: '2026-08-01T08:00:00.000Z',
      shippingProvider: 'PhoneShopAI Express',
      trackingNumber: 'TPX123456',
      status: 'shipping',
      total: 12000000,
      items: [{
        id: 'phone-1',
        image: '/phone.png',
        name: 'Điện thoại đang giao',
        price: 12000000,
        quantity: 1,
        type: 'product',
      }],
    }]);

    render(<MemoryRouter initialEntries={['/account?tab=orders']}><Account /></MemoryRouter>);

    expect(await screen.findByText('TPX123456')).toBeInTheDocument();
    expect(screen.getByText('PhoneShopAI Express')).toBeInTheDocument();
    expect(screen.getByText(/Dự kiến giao:/)).toBeInTheDocument();
  });
  it('does not offer self-cancel for a paid confirmed order', async () => {
    orderApiMock.getMyOrders.mockResolvedValue([{
      id: 'order-paid',
      orderNumber: 'TPPAID',
      createdAt: '2026-08-01T08:00:00.000Z',
      paymentStatus: 'paid',
      status: 'confirmed',
      total: 12000000,
      items: [{
        id: 'phone-1',
        image: '/phone.png',
        name: 'Paid phone',
        price: 12000000,
        quantity: 1,
        type: 'product',
      }],
    }]);

    render(<MemoryRouter initialEntries={['/account?tab=orders']}><Account /></MemoryRouter>);

    expect(await screen.findByText('TPPAID')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Hủy đơn/i })).not.toBeInTheDocument();
  });

  it('hides self-cancel once the shop has confirmed an unpaid order', async () => {
    orderApiMock.getMyOrders.mockResolvedValue([{
      id: 'order-confirmed',
      orderNumber: 'TPCONFIRMED',
      createdAt: '2026-08-01T08:00:00.000Z',
      paymentStatus: 'pending',
      status: 'confirmed',
      total: 12000000,
      items: [{ id: 'phone-1', image: '/phone.png', name: 'Phone', price: 12000000, quantity: 1, type: 'product' }],
    }]);

    render(<MemoryRouter initialEntries={['/account?tab=orders']}><Account /></MemoryRouter>);

    expect(await screen.findByText('TPCONFIRMED')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Hủy đơn/i })).not.toBeInTheDocument();
    expect(screen.getByText(/không thể tự hủy/)).toBeInTheDocument();
  });

  // 29/12/2026: a customer who left the confirmation page could not see the QR again before the order was cancelled.
  describe('payment of a waiting bank transfer', () => {
    const bankOrder = (extra = {}) => ({
      id: 'order-bank',
      orderNumber: 'TPBANK',
      createdAt: '2026-12-29T08:00:00.000Z',
      paymentMethod: 'bank',
      paymentStatus: 'pending',
      status: 'pending',
      total: 12000000,
      items: [{ id: 'phone-1', image: '/phone.png', name: 'Phone', price: 12000000, quantity: 1, type: 'product' }],
      ...extra,
    });
    const openDetail = async (order) => {
      const user = userEvent.setup();
      orderApiMock.getMyOrders.mockResolvedValue([order]);
      render(<MemoryRouter initialEntries={['/account?tab=orders']}><Account /></MemoryRouter>);
      await user.click(await screen.findByRole('button', { name: /Chi tiết/ }));
      return user;
    };

    it('shows the transfer panel in the order detail and follows the payment', async () => {
      const user = await openDetail(bankOrder());
      await user.click(screen.getByRole('button', { name: 'QR TPBANK pending' }));

      // The panel stays to confirm the payment, and the order behind the dialog is updated too.
      expect(screen.getByRole('button', { name: 'QR TPBANK paid' })).toBeInTheDocument();
      expect(screen.getByText('Đã xác nhận')).toBeInTheDocument();
      await act(() => user.click(screen.getByRole('button', { name: 'Đóng chi tiết đơn' })));
      expect(screen.queryByRole('button', { name: /Hủy đơn/ })).not.toBeInTheDocument();
    });

    it.each([
      ['cash on delivery', { paymentMethod: 'cod' }],
      ['a paid transfer', { paymentStatus: 'paid', status: 'confirmed' }],
      ['a cancelled transfer', { status: 'cancelled' }],
      ['a delivered transfer', { status: 'delivered' }],
    ])('does not ask to pay for %s', async (_case, extra) => {
      await openDetail(bankOrder(extra));
      expect(screen.getAllByText(/Chi tiết đơn TPBANK/).length).toBeGreaterThan(0);
      expect(screen.queryByRole('button', { name: /^QR/ })).not.toBeInTheDocument();
    });
  });

  it('shows the friendly cancellation error from the server', async () => {
    const user = userEvent.setup();
    orderApiMock.getMyOrders.mockResolvedValue([{
      id: 'order-pending',
      orderNumber: 'TPPENDING',
      createdAt: '2026-08-01T08:00:00.000Z',
      paymentStatus: 'pending',
      status: 'pending',
      total: 12000000,
      items: [{ id: 'phone-1', image: '/phone.png', name: 'Phone', price: 12000000, quantity: 1, type: 'product' }],
    }]);
    orderApiMock.cancel.mockRejectedValue({ friendlyMessage: 'Đơn hàng không còn có thể hủy' });
    render(<MemoryRouter initialEntries={['/account?tab=orders']}><Account /></MemoryRouter>);

    await user.click(await screen.findByRole('button', { name: /Hủy đơn/i }));
    await user.click(screen.getByRole('button', { name: 'Confirm cancellation' }));

    expect(toast.error).toHaveBeenCalledWith('Đơn hàng không còn có thể hủy');
  });
});
