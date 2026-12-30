import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { productApi } from '../../api/productApi';
import { accessoryApi } from '../../api/accessoryApi';
import Header from './Header';

vi.mock('../../api/productApi', () => ({ productApi: { getAll: vi.fn() } }));
vi.mock('../../api/accessoryApi', () => ({ accessoryApi: { getAll: vi.fn() } }));
vi.mock('../../hooks/useAuth', () => ({
  useAuth: () => ({ user: null, isAuthenticated: false, logout: vi.fn() }),
}));
vi.mock('../../hooks/useCart', () => ({ useCart: () => ({ cartCount: 0 }) }));
vi.mock('../../hooks/useStoreSettings', () => ({
  useStoreSettings: () => ({ hotline: '0900000000', storeName: 'PhoneShopAI' }),
}));

function Address() {
  const { pathname, search } = useLocation();
  return <output data-testid="address">{decodeURIComponent(pathname + search)}</output>;
}

describe('Header search page', () => {
  const phone = { id: 'phone-1', name: 'Samsung Galaxy S26', brand: 'Samsung', category: 'Điện thoại', price: 100, image: 'phone.png' };
  const earbuds = { id: 'ear-1', name: 'Tai nghe Samsung Galaxy Buds 4', brand: 'Samsung', category: 'Tai nghe', price: 10, image: 'ear.png' };
  // Enter right after typing, before the suggestions have loaded.
  const searchFor = async (text) => {
    render(<MemoryRouter><Header /><Address /></MemoryRouter>);
    const box = screen.getByPlaceholderText(/điện thoại nào/i);
    fireEvent.change(box, { target: { value: text } });
    fireEvent.submit(box.closest('form'));
    await waitFor(() => expect(screen.getByTestId('address')).not.toHaveTextContent(/^\/$/));
    return screen.getByTestId('address').textContent;
  };
  afterEach(cleanup);

  // 29/12/2026: "tai nghe" opened an empty phone list while the shop sells 23 of them.
  it('opens the accessories when only accessories match the keyword', async () => {
    productApi.getAll.mockResolvedValue([phone]);
    accessoryApi.getAll.mockResolvedValue([earbuds]);
    expect(await searchFor(' tai nghe ')).toBe('/accessories?q=tai nghe');
  });

  // The server compares accents: "dong ho" finds nothing there, though the shop sells "Đồng hồ".
  it('finds a keyword typed without accents', async () => {
    const watch = { id: 'watch-1', name: 'Đồng hồ Garmin', brand: 'Garmin', category: 'Đồng hồ', price: 10, image: 'watch.png' };
    productApi.getAll.mockImplementation(async ({ q } = {}) => (q ? [] : [phone]));
    accessoryApi.getAll.mockImplementation(async ({ q } = {}) => (q ? [] : [watch]));
    expect(await searchFor('dong ho')).toBe('/accessories?q=dong ho');
  });

  it('opens the phones when a phone matches, nothing matches or the lookup fails', async () => {
    productApi.getAll.mockResolvedValue([phone]);
    accessoryApi.getAll.mockResolvedValue([earbuds]);
    expect(await searchFor('samsung')).toBe('/products?q=samsung');
    cleanup();
    expect(await searchFor('nokia 3310')).toBe('/products?q=nokia 3310');
    cleanup();
    accessoryApi.getAll.mockRejectedValue(new Error('offline'));
    expect(await searchFor('tai nghe')).toBe('/products?q=tai nghe');
  });
});

describe('Header search suggestions', () => {
  afterEach(cleanup);

  it('suggests matching products while typing', async () => {
    productApi.getAll.mockResolvedValue([
      { id: 'phone-1', name: 'iPhone 16 Pro', brand: 'Apple', category: 'Điện thoại', price: 100, image: 'phone.png' },
    ]);
    accessoryApi.getAll.mockResolvedValue([]);
    render(<MemoryRouter><Header /></MemoryRouter>);

    const search = screen.getByPlaceholderText(/điện thoại nào/i);
    expect(search).toHaveAttribute('role', 'combobox');
    expect(search).toHaveAttribute('aria-expanded', 'false');
    fireEvent.focus(search);
    fireEvent.change(search, { target: { value: 'iphone' } });
    expect(await screen.findByText('iPhone 16 Pro', {}, { timeout: 2500 })).toBeInTheDocument();
    expect(search).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    fireEvent.keyDown(search, { key: 'ArrowDown' });
    expect(screen.getByRole('option')).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(search, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  });

  it('keeps Enter for the typed text unless an arrow key picked a row, and reopens the list when typing again', async () => {
    productApi.getAll.mockResolvedValue([
      { id: 'phone-1', name: 'iPhone 16 Pro', brand: 'Apple', category: 'Điện thoại', price: 100, image: 'phone.png' },
      { id: 'phone-2', name: 'iPhone 16', brand: 'Apple', category: 'Điện thoại', price: 90, image: 'phone.png' },
    ]);
    accessoryApi.getAll.mockResolvedValue([]);
    render(<MemoryRouter><Header /></MemoryRouter>);
    const search = screen.getByPlaceholderText(/điện thoại nào/i);
    fireEvent.focus(search);
    fireEvent.change(search, { target: { value: 'iphone' } });
    await screen.findByText('iPhone 16 Pro', {}, { timeout: 2500 });

    const options = screen.getAllByRole('option');
    options.forEach((option) => expect(option).toHaveAttribute('tabindex', '-1'));
    fireEvent.mouseEnter(options[1]);
    options.forEach((option) => expect(option).toHaveAttribute('aria-selected', 'false'));

    fireEvent.keyDown(search, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    fireEvent.change(search, { target: { value: 'iphone 1' } });
    expect(await screen.findByRole('listbox', {}, { timeout: 2500 })).toBeInTheDocument();
    expect(search).toHaveAttribute('aria-expanded', 'true');
  });

  it('keeps the list open while focus stays inside the search form', async () => {
    productApi.getAll.mockResolvedValue([
      { id: 'phone-1', name: 'iPhone 16 Pro', brand: 'Apple', category: 'Điện thoại', price: 100, image: 'phone.png' },
    ]);
    accessoryApi.getAll.mockResolvedValue([]);
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      render(<MemoryRouter><Header /></MemoryRouter>);
      const search = screen.getByPlaceholderText(/điện thoại nào/i);
      fireEvent.focus(search);
      fireEvent.change(search, { target: { value: 'iphone' } });
      await screen.findByText('iPhone 16 Pro', {}, { timeout: 2500 });

      fireEvent.blur(search, { relatedTarget: screen.getByRole('button', { name: 'Tìm kiếm' }) });
      vi.advanceTimersByTime(200);
      expect(screen.getByRole('listbox')).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
