import { act, cleanup, render } from '@testing-library/react';
import { useContext } from 'react';
import { toast } from 'react-toastify';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthContext } from './AuthContext';
import { CartContext, CartProvider } from './CartContext';

vi.mock('react-toastify', () => ({ toast: { error: vi.fn(), info: vi.fn(), success: vi.fn(), warning: vi.fn() } }));

const phone = { id: 'p1', name: 'Phone', price: 100, stock: 3, image: '' };

describe('CartContext addToCart', () => {
  let cart;
  const Probe = () => {
    cart = useContext(CartContext);
    return null;
  };
  const renderCart = (user = null) => render(
    <AuthContext.Provider value={{ user }}><CartProvider><Probe /></CartProvider></AuthContext.Provider>,
  );
  const add = (...args) => {
    let added;
    act(() => { added = cart.addToCart(...args); });
    return added;
  };

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
  });
  afterEach(cleanup);

  // 29/12/2026: "Đã thêm 2 sản phẩm" while only one more was in stock.
  it('returns how many were added when the stock runs out', () => {
    renderCart();
    expect(add(phone, 2)).toBe(2);
    expect(add(phone, 2)).toBe(1);
    expect(cart.cartItems).toEqual([expect.objectContaining({ id: 'p1', quantity: 3 })]);
    expect(toast.info).not.toHaveBeenCalled();

    expect(add(phone, 1)).toBe(0);
    expect(toast.info).toHaveBeenCalledWith('Giỏ hàng đã có đủ 3 sản phẩm còn lại trong kho');
    expect(cart.cartItems[0].quantity).toBe(3);
  });

  it('counts two adds made before the page renders again', () => {
    renderCart();
    let added;
    act(() => { added = [cart.addToCart(phone, 2), cart.addToCart(phone, 2)]; });
    expect(added).toEqual([2, 1]);
    expect(cart.cartItems[0].quantity).toBe(3);
  });

  it('refuses sold out products and admins', () => {
    renderCart();
    expect(add({ ...phone, stock: 0 })).toBe(false);
    cleanup();
    renderCart({ role: 'admin' });
    expect(add(phone)).toBe(false);
    expect(cart.cartItems).toEqual([]);
  });
});
