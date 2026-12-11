import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { orderApi } from '../api/orderApi';
import { paymentApi } from '../api/paymentApi';
import { useAuth } from '../hooks/useAuth';
import { useCart } from '../hooks/useCart';
import Checkout from './Checkout';

vi.mock('../api/orderApi', () => ({
  orderApi: {
    create: vi.fn(),
    getShippingQuote: vi.fn().mockResolvedValue({ fee: 40000, eta: '3-4 ngày', inZone: false }),
  },
}));
vi.mock('../api/paymentApi', () => ({
  paymentApi: {
    getConfig: vi.fn(),
  },
}));
vi.mock('../hooks/useAuth', () => ({ useAuth: vi.fn() }));
vi.mock('../hooks/useCart', () => ({ useCart: vi.fn() }));
vi.mock('react-toastify', () => ({ toast: { error: vi.fn(), info: vi.fn() } }));

// The order button turns on once the shipping fee for the current address has been quoted.
const clickPlaceOrder = async () => {
  const button = await screen.findByRole('button', { name: 'Xác nhận đặt hàng' });
  await waitFor(() => expect(button).not.toBeDisabled(), { timeout: 2000 });
  fireEvent.click(button);
};

describe('Checkout payment methods', () => {
  let cart;

  const completeCurrentAddress = () => {
    fireEvent.change(screen.getByRole('combobox', { name: /Tỉnh\/thành phố/i }), {
      target: { value: 'TP. Hồ Chí Minh' },
    });
    fireEvent.change(screen.getByLabelText(/Phường\/xã\/đặc khu/i), {
      target: { value: 'Phường Sài Gòn' },
    });
  };

  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    window.requestAnimationFrame = (callback) => callback();
    Element.prototype.scrollIntoView = vi.fn();
    useAuth.mockReturnValue({
      user: {
        id: 'user-1',
        fullName: 'Test User',
        email: 'test@example.com',
        phone: '0911111111',
        address: 'Test address',
      },
    });
    cart = {
      cartItems: [{ id: 'phone-1', name: 'Phone', image: 'phone.png', price: 1000000, quantity: 1 }],
      cartCount: 1,
      subtotal: 1000000,
      shippingFee: 30000,
      discount: 0,
      total: 1030000,
      voucher: null,
      clearCart: vi.fn(),
    };
    useCart.mockReturnValue(cart);
    orderApi.create.mockResolvedValue({ id: 'order-1' });
    orderApi.getShippingQuote.mockResolvedValue({ fee: 40000, eta: '3-4 ngày', inZone: false });
    paymentApi.getConfig.mockResolvedValue({
      providers: {
        cod: { enabled: true },
        bank: {
          enabled: true,
          display: {
            bankName: 'Test Bank',
            bankBin: '970436',
            accountNumber: '123456789',
            accountName: 'PHONESHOPAI TEST',
          },
        },
      },
    });
  });
  afterEach(cleanup);

  it('offers only COD and bank transfer, even if the server lists other providers', async () => {
    paymentApi.getConfig.mockResolvedValue({
      providers: {
        cod: { enabled: true },
        bank: { enabled: true },
        momo: { enabled: true },
        vnpay: { enabled: true },
      },
    });
    render(<MemoryRouter><Checkout /></MemoryRouter>);

    expect(await screen.findByRole('radio', { name: /Chuyển khoản ngân hàng/i })).toBeInTheDocument();
    expect(screen.getAllByRole('radio', { name: /Thanh toán khi nhận hàng|Chuyển khoản ngân hàng|VNPay|MoMo/i })).toHaveLength(2);
    expect(screen.queryByRole('radio', { name: /MoMo/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('radio', { name: /VNPay/i })).not.toBeInTheDocument();
  });

  it('sends cart items in the checkout request', async () => {
    cart.cartItems = [{
      id: 'case-1',
      productId: 'case-1',
      name: 'Case',
      image: 'case.png',
      price: 300000,
      stock: 10,
      type: 'accessory',
      quantity: 2,
    }];
    render(<MemoryRouter><Checkout /></MemoryRouter>);
    completeCurrentAddress();
    await clickPlaceOrder();

    await waitFor(() => expect(orderApi.create).toHaveBeenCalledTimes(1));
    expect(orderApi.create.mock.calls[0][0].paymentMethod).toBe('cod');
    expect(orderApi.create.mock.calls[0][0].items).toEqual([
      { id: 'case-1', accessoryId: 'case-1', type: 'accessory', quantity: 2 },
    ]);
  });

  it('keeps pricing fields out of the checkout request', async () => {
    cart.discount = 30000;
    cart.voucher = { code: 'SHIP', type: 'shipping', value: 30000 };
    render(<MemoryRouter><Checkout /></MemoryRouter>);
    completeCurrentAddress();

    await clickPlaceOrder();

    await waitFor(() => expect(orderApi.create).toHaveBeenCalledTimes(1));
    const payload = orderApi.create.mock.calls[0][0];
    expect(payload.voucherCode).toBe('SHIP');
    expect(payload).not.toHaveProperty('userId');
    expect(payload).not.toHaveProperty('paymentReference');
    expect(payload).not.toHaveProperty('subtotal');
    expect(payload).not.toHaveProperty('shippingFee');
    expect(payload).not.toHaveProperty('discount');
    expect(payload).not.toHaveProperty('total');
  });

  it('quotes shipping only once the ward matches the official list', async () => {
    render(<MemoryRouter><Checkout /></MemoryRouter>);
    fireEvent.change(screen.getByRole('combobox', { name: /Tỉnh\/thành phố/i }), { target: { value: 'TP. Hồ Chí Minh' } });
    fireEvent.change(screen.getByLabelText(/Phường\/xã\/đặc khu/i), { target: { value: 'Phường Sài' } });
    await new Promise((resolve) => { setTimeout(resolve, 700); });
    expect(orderApi.getShippingQuote).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Phường\/xã\/đặc khu/i), { target: { value: 'Phường Sài Gòn' } });
    await waitFor(() => expect(orderApi.getShippingQuote).toHaveBeenCalledTimes(1), { timeout: 2000 });
    expect(orderApi.getShippingQuote).toHaveBeenCalledWith(expect.objectContaining({ ward: 'Phường Sài Gòn' }));
  });

  it('uses one stable idempotency key and synchronously blocks duplicate submits', async () => {
    let resolveOrder;
    orderApi.create.mockReturnValue(new Promise((resolve) => { resolveOrder = resolve; }));
    const { container } = render(<MemoryRouter><Checkout /></MemoryRouter>);
    completeCurrentAddress();
    const form = container.querySelector('form');

    fireEvent.submit(form);
    fireEvent.submit(form);

    expect(orderApi.create).toHaveBeenCalledTimes(1);
    expect(orderApi.create.mock.calls[0][1]).toMatch(/^checkout-/);
    resolveOrder({ id: 'order-1' });
  });

  it('hides unconfigured payment methods in API mode', async () => {
    paymentApi.getConfig.mockResolvedValue({
      providers: {
        cod: { enabled: true },
        bank: { enabled: false },
      },
    });

    render(<MemoryRouter><Checkout /></MemoryRouter>);

    await waitFor(() => expect(paymentApi.getConfig).toHaveBeenCalled());
    expect(screen.queryByRole('radio', { name: /Chuyển khoản ngân hàng/i })).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /COD/i })).toBeInTheDocument();
  });

  it('creates bank-transfer orders immediately so the QR can use the order number', async () => {
    render(<MemoryRouter><Checkout /></MemoryRouter>);
    completeCurrentAddress();
    fireEvent.click(await screen.findByRole('radio', { name: /Chuyển khoản ngân hàng/i }));
    await clickPlaceOrder();

    await waitFor(() => expect(orderApi.create).toHaveBeenCalledTimes(1));
    expect(orderApi.create.mock.calls[0][0].paymentMethod).toBe('bank');
    expect(orderApi.create.mock.calls[0][0].note).not.toMatch(/Ma chuyen khoan/);
  });

  it('connects inline validation errors to invalid fields', async () => {
    render(<MemoryRouter><Checkout /></MemoryRouter>);
    await clickPlaceOrder();

    const province = screen.getByRole('combobox', { name: /Tỉnh\/thành phố/i });
    const ward = screen.getByLabelText(/Phường\/xã\/đặc khu/i);
    expect(province).toHaveAttribute('aria-invalid', 'true');
    expect(province).toHaveAttribute('aria-describedby');
    expect(ward).toHaveAttribute('aria-invalid', 'true');
    expect(ward).toHaveAttribute('aria-describedby');
  });

  describe('saved shipping address', () => {
    const savedAddress = {
      fullName: 'Nguyễn Minh Anh',
      email: 'user@gmail.com',
      phone: '0911111111',
      address: '45 Lê Lợi',
      province: 'TP. Hồ Chí Minh',
      ward: 'Phường Sài Gòn',
    };
    let updateLocalUser;

    beforeEach(() => {
      updateLocalUser = vi.fn();
      useAuth.mockReturnValue({
        user: { id: 'user-1', fullName: 'Nguyễn Minh Anh', email: 'user@gmail.com', phone: '0911111111', shippingAddress: savedAddress },
        updateLocalUser,
      });
    });

    it('waits for a shipping quote and offers a retry when it fails', async () => {
      orderApi.getShippingQuote.mockRejectedValueOnce(new Error('429'));
      render(<MemoryRouter><Checkout /></MemoryRouter>);

      expect(await screen.findByText('Chưa tính được', {}, { timeout: 2000 })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Xác nhận đặt hàng' })).toBeDisabled();
      fireEvent.click(screen.getByRole('button', { name: 'Thử lại' }));
      await clickPlaceOrder();
      await waitFor(() => expect(orderApi.create).toHaveBeenCalledTimes(1));
    });

    it('drops FREESHIP without spending it when the address already ships free', async () => {
      useCart.mockReturnValue({ ...cart, voucher: { code: 'FREESHIP', type: 'shipping', value: 0 } });
      orderApi.getShippingQuote.mockResolvedValue({ fee: 0, eta: '1 ngày', inZone: true });
      render(<MemoryRouter><Checkout /></MemoryRouter>);

      expect(await screen.findByText(/mã FREESHIP sẽ không được dùng/, {}, { timeout: 2000 })).toBeInTheDocument();
      await clickPlaceOrder();
      await waitFor(() => expect(orderApi.create).toHaveBeenCalledTimes(1));
      expect(orderApi.create.mock.calls[0][0].voucherCode).toBeNull();
    });

    it('ships to the saved address without showing the form', async () => {
      render(<MemoryRouter><Checkout /></MemoryRouter>);

      expect(screen.getByText('45 Lê Lợi, Phường Sài Gòn, TP. Hồ Chí Minh')).toBeInTheDocument();
      expect(screen.queryByLabelText(/Phường\/xã\/đặc khu/i)).not.toBeInTheDocument();
      await clickPlaceOrder();

      await waitFor(() => expect(orderApi.create).toHaveBeenCalledTimes(1));
      const payload = orderApi.create.mock.calls[0][0];
      expect(payload.customer).toEqual(savedAddress);
      expect(payload.setDefaultAddress).toBe(false);
      expect(payload.customer).not.toHaveProperty('district');
      expect(updateLocalUser).toHaveBeenCalledWith({
        shippingAddresses: [expect.objectContaining({ ...savedAddress, isDefault: true })],
        shippingAddress: savedAddress,
      });
    });

    it('shows every saved address as a card to click and preselects the default one', async () => {
      const office = { ...savedAddress, address: '8 Phan Đình Phùng', province: 'Hà Nội', ward: 'Phường Ba Đình' };
      useAuth.mockReturnValue({
        user: {
          id: 'user-1',
          fullName: 'Nguyễn Minh Anh',
          phone: '0911111111',
          shippingAddresses: [
            { id: 'a1', ...savedAddress, isDefault: false },
            { id: 'a2', ...office, isDefault: true },
          ],
        },
        updateLocalUser,
      });
      render(<MemoryRouter><Checkout /></MemoryRouter>);

      const first = screen.getByRole('radio', { name: /^Địa chỉ 1/ });
      const second = screen.getByRole('radio', { name: /^Địa chỉ 2Mặc định/ });
      expect(second).toBeChecked();
      expect(first).not.toBeChecked();
      expect(screen.getByText('45 Lê Lợi, Phường Sài Gòn, TP. Hồ Chí Minh')).toBeInTheDocument();
      expect(screen.getByText('8 Phan Đình Phùng, Phường Ba Đình, Hà Nội')).toBeInTheDocument();
      expect(screen.queryByLabelText(/Số nhà, tên đường/i)).not.toBeInTheDocument();
      fireEvent.click(first);
      expect(first).toBeChecked();
      await clickPlaceOrder();

      await waitFor(() => expect(orderApi.create).toHaveBeenCalledTimes(1));
      expect(orderApi.create.mock.calls[0][0].customer).toEqual(savedAddress);
    });

    it('adds a different address to the address book and makes it the default only when ticked', async () => {
      render(<MemoryRouter><Checkout /></MemoryRouter>);
      fireEvent.click(screen.getByRole('radio', { name: 'Giao đến địa chỉ khác' }));

      expect(screen.getByText(/sẽ được lưu thành Địa chỉ 2/)).toBeInTheDocument();
      expect(screen.getByLabelText(/Tỉnh\/thành phố/i)).toHaveValue('');
      fireEvent.change(screen.getByLabelText(/Tỉnh\/thành phố/i), { target: { value: 'Hà Nội' } });
      fireEvent.change(screen.getByLabelText(/Phường\/xã\/đặc khu/i), { target: { value: 'Phường Ba Đình' } });
      fireEvent.change(screen.getByLabelText(/Số nhà, tên đường/i), { target: { value: '8 Phan Đình Phùng' } });
      fireEvent.click(screen.getByRole('checkbox', { name: /Đặt làm địa chỉ mặc định/i }));
      await clickPlaceOrder();

      await waitFor(() => expect(orderApi.create).toHaveBeenCalledTimes(1));
      const payload = orderApi.create.mock.calls[0][0];
      expect(payload.customer).toMatchObject({ address: '8 Phan Đình Phùng', province: 'Hà Nội', ward: 'Phường Ba Đình' });
      expect(payload.setDefaultAddress).toBe(true);
      const { shippingAddresses, shippingAddress } = updateLocalUser.mock.calls[0][0];
      expect(shippingAddresses.map(({ address, isDefault }) => [address, isDefault])).toEqual([
        ['45 Lê Lợi', false],
        ['8 Phan Đình Phùng', true],
      ]);
      expect(shippingAddress).toEqual(payload.customer);
    });

    it('can switch back to the saved address', () => {
      render(<MemoryRouter><Checkout /></MemoryRouter>);
      fireEvent.click(screen.getByRole('radio', { name: 'Giao đến địa chỉ khác' }));
      expect(screen.getByLabelText(/Số nhà, tên đường/i)).toBeInTheDocument();
      fireEvent.click(screen.getByRole('radio', { name: /^Địa chỉ 1/ }));

      expect(screen.getByRole('radio', { name: /^Địa chỉ 1/ })).toBeChecked();
      expect(screen.queryByLabelText(/Số nhà, tên đường/i)).not.toBeInTheDocument();
    });

    it('saves the address of a first order and resolves a loosely typed ward', async () => {
      useAuth.mockReturnValue({
        user: { id: 'user-2', fullName: 'Khách mới', email: 'new@example.com', phone: '0922222222' },
        updateLocalUser,
      });
      render(<MemoryRouter><Checkout /></MemoryRouter>);
      expect(screen.getByText(/sẽ được lưu vào tài khoản/)).toBeInTheDocument();
      fireEvent.change(screen.getByLabelText(/Tỉnh\/thành phố/i), { target: { value: 'TP. Hồ Chí Minh' } });
      const ward = screen.getByLabelText(/Phường\/xã\/đặc khu/i);
      await waitFor(() => expect(ward).toHaveAttribute('list'));
      fireEvent.change(ward, { target: { value: 'sai gon' } });
      fireEvent.change(screen.getByLabelText(/Số nhà, tên đường/i), { target: { value: '1 Nguyễn Huệ' } });
      await clickPlaceOrder();

      await waitFor(() => expect(orderApi.create).toHaveBeenCalledTimes(1));
      const payload = orderApi.create.mock.calls[0][0];
      expect(payload.customer.ward).toBe('Phường Sài Gòn');
      expect(payload.setDefaultAddress).toBe(false);
      expect(updateLocalUser).toHaveBeenCalledWith(expect.objectContaining({
        shippingAddresses: [expect.objectContaining({ ward: 'Phường Sài Gòn', isDefault: true })],
      }));
    });

    it('rejects a ward that does not belong to the chosen province', async () => {
      useAuth.mockReturnValue({
        user: { id: 'user-2', fullName: 'Khách mới', email: 'new@example.com', phone: '0922222222', address: '1 Nguyễn Huệ' },
        updateLocalUser,
      });
      render(<MemoryRouter><Checkout /></MemoryRouter>);
      fireEvent.change(screen.getByLabelText(/Tỉnh\/thành phố/i), { target: { value: 'TP. Hồ Chí Minh' } });
      const ward = screen.getByLabelText(/Phường\/xã\/đặc khu/i);
      await waitFor(() => expect(ward).toHaveAttribute('list'));
      fireEvent.change(ward, { target: { value: 'Phường Ba Đình' } });
      await clickPlaceOrder();

      expect(await screen.findByText(/có trong danh sách của tỉnh\/thành đã chọn/)).toBeInTheDocument();
      expect(orderApi.create).not.toHaveBeenCalled();
    });
  });

  it('places a store-pickup order without an address or shipping fee', async () => {
    render(<MemoryRouter><Checkout /></MemoryRouter>);

    fireEvent.click(await screen.findByRole('radio', { name: /Nhận tại cửa hàng/i }));
    expect(screen.queryByRole('combobox', { name: /Tỉnh\/thành phố/i })).not.toBeInTheDocument();
    expect(screen.getByText('Phí vận chuyển').nextElementSibling).toHaveTextContent('Miễn phí');
    expect(screen.getByRole('radio', { name: /Thanh toán tại quầy khi nhận hàng/i })).toBeInTheDocument();

    await clickPlaceOrder();

    await waitFor(() => expect(orderApi.create).toHaveBeenCalled());
    const [payload] = orderApi.create.mock.calls[0];
    expect(payload).toMatchObject({
      fulfillmentMethod: 'pickup',
      customer: { fullName: 'Test User', email: 'test@example.com', phone: '0911111111' },
      setDefaultAddress: false,
    });
    expect(payload.customer.address).toBeUndefined();
    expect(orderApi.getShippingQuote).not.toHaveBeenCalled();
  });

  it('sends the company invoice and checks the tax code first', async () => {
    render(<MemoryRouter><Checkout /></MemoryRouter>);
    fireEvent.click(await screen.findByRole('radio', { name: /Nhận tại cửa hàng/i }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Xuất hóa đơn công ty/i }));
    fireEvent.change(screen.getByLabelText(/Tên công ty/), { target: { value: 'Công ty TNHH Minh Phát' } });
    fireEvent.change(screen.getByLabelText(/Mã số thuế/), { target: { value: '12345' } });
    fireEvent.change(screen.getByLabelText(/Email nhận hóa đơn/), { target: { value: 'KeToan@MinhPhat.vn' } });
    fireEvent.change(screen.getByLabelText(/Địa chỉ công ty/), { target: { value: '10 Lý Tự Trọng' } });

    await clickPlaceOrder();
    expect(await screen.findByText(/Mã số thuế gồm 10 chữ số/)).toBeInTheDocument();
    expect(orderApi.create).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Mã số thuế/), { target: { value: '0312345678-001' } });
    await clickPlaceOrder();
    await waitFor(() => expect(orderApi.create).toHaveBeenCalled());
    expect(orderApi.create.mock.calls[0][0].invoice).toEqual({
      companyName: 'Công ty TNHH Minh Phát',
      taxCode: '0312345678-001',
      address: '10 Lý Tự Trọng',
      email: 'ketoan@minhphat.vn',
    });
  });
});
