import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import { voucherApi } from '../api/voucherApi';
import { AuthContext } from './AuthContext';
import { ADMIN_CANNOT_ORDER_MESSAGE, STORAGE_KEYS } from '../utils/constants';
import { storage } from '../utils/storage';
import { trackEvent } from '../utils/analytics';
import { calculateVoucherDiscount } from '../utils/checkoutPricing';
import { cartLineId, hasChoice, variantLabel } from '../utils/productVariants';

export const CartContext = createContext(null);

export function CartProvider({ children }) {
  const [cartItems, setCartItems] = useState(() => storage.get(STORAGE_KEYS.cart, []));
  const [voucher, setVoucher] = useState(() => storage.get(STORAGE_KEYS.voucher));
  const isAdmin = useContext(AuthContext)?.user?.role === 'admin';

  // The cart as of the last add, read before React renders again.
  const latestItems = useRef(cartItems);

  useEffect(() => {
    latestItems.current = cartItems;
    storage.set(STORAGE_KEYS.cart, cartItems);
  }, [cartItems]);
  useEffect(() => {
    if (voucher) storage.set(STORAGE_KEYS.voucher, voucher);
    else storage.remove(STORAGE_KEYS.voucher);
  }, [voucher]);

  // Returns how many were added, which stock may cut short (0 when the cart already holds all of it), or false when
  // the product cannot be put in the cart at all; either way callers skip their success message.
  // A phone with versions is added as one version (price and stock of that version); with a
  // single version it is picked automatically, with several the caller must pass `variant`.
  const addToCart = useCallback((product, quantity = 1, type = 'product', variant = null) => {
    if (isAdmin) {
      toast.warning(ADMIN_CANNOT_ORDER_MESSAGE, { toastId: 'admin-cannot-order' });
      return false;
    }
    const chosen = type === 'product'
      ? variant || (product.variants?.length === 1 ? product.variants[0] : null)
      : null;
    if (type === 'product' && !chosen && hasChoice(product)) {
      toast.info('Vui lòng chọn phiên bản (dung lượng, màu) ở trang sản phẩm');
      return false;
    }
    const price = chosen ? chosen.price : product.price;
    const maxStock = Number(chosen ? chosen.stock : product.stock) || 0;
    if (maxStock <= 0) return false;
    const lineId = cartLineId(product.id, chosen?.id);
    const inCart = latestItems.current.find((item) => item.id === lineId)?.quantity || 0;
    const added = Math.max(0, Math.min(quantity, maxStock - inCart));
    if (added > 0) {
      trackEvent('add_to_cart', {
        item_id: product.id,
        item_type: type,
        quantity: added,
        value: Number(price) * added,
        currency: 'VND',
      });
    } else {
      toast.info(`Giỏ hàng đã có đủ ${maxStock} sản phẩm còn lại trong kho`);
    }
    const withProduct = (current) => {
      const existing = current.find((item) => item.id === lineId);
      if (existing) {
        return current.map((item) =>
          item.id === lineId
            ? { ...item, stock: maxStock, quantity: Math.min(item.quantity + quantity, maxStock) }
            : item,
        );
      }
      return [
        ...current,
        {
          id: lineId,
          productId: product.id,
          ...(chosen ? { variantId: chosen.id, variantLabel: variantLabel(chosen) } : {}),
          name: product.name,
          image: product.image,
          price,
          oldPrice: chosen ? chosen.oldPrice : product.oldPrice,
          stock: maxStock,
          quantity: Math.min(quantity, maxStock),
          type,
        },
      ];
    };
    latestItems.current = withProduct(latestItems.current);
    setCartItems(withProduct);
    return added;
  }, [isAdmin]);

  const removeFromCart = useCallback(
    (id) => setCartItems((current) => current.filter((item) => item.id !== id)),
    [],
  );
  const setQuantity = useCallback(
    (id, quantity) =>
      setCartItems((current) =>
        current.map((item) =>
          item.id === id ? { ...item, quantity: Math.max(1, Math.min(quantity, item.stock || 99)) } : item,
        ),
      ),
    [],
  );
  const increaseQuantity = useCallback(
    (id) =>
      setCartItems((current) =>
        current.map((item) =>
          item.id === id ? { ...item, quantity: Math.min(item.quantity + 1, item.stock || 99) } : item,
        ),
      ),
    [],
  );
  const decreaseQuantity = useCallback(
    (id) =>
      setCartItems((current) =>
        current.map((item) =>
          item.id === id ? { ...item, quantity: Math.max(1, item.quantity - 1) } : item,
        ),
      ),
    [],
  );
  const clearCart = useCallback(() => {
    setCartItems([]);
    setVoucher(null);
  }, []);

  const subtotal = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.price * item.quantity, 0),
    [cartItems],
  );
  const shippingFee = cartItems.length === 0 || subtotal >= 10000000 ? 0 : 30000;
  const discount = useMemo(
    () => calculateVoucherDiscount(voucher, subtotal, shippingFee),
    [shippingFee, subtotal, voucher],
  );
  const total = Math.max(0, subtotal + shippingFee - discount);
  const cartCount = cartItems.reduce((sum, item) => sum + item.quantity, 0);

  const applyVoucher = useCallback(
    async (code) => {
      const checkedVoucher = await voucherApi.check(code, subtotal);
      setVoucher(checkedVoucher);
      return checkedVoucher;
    },
    [subtotal],
  );
  const removeVoucher = useCallback(() => setVoucher(null), []);

  const value = useMemo(
    () => ({
      cartItems,
      addToCart,
      removeFromCart,
      setQuantity,
      increaseQuantity,
      decreaseQuantity,
      clearCart,
      applyVoucher,
      removeVoucher,
      voucher,
      subtotal,
      shippingFee,
      discount,
      total,
      cartCount,
    }),
    [
      addToCart,
      applyVoucher,
      cartCount,
      cartItems,
      clearCart,
      decreaseQuantity,
      discount,
      increaseQuantity,
      removeFromCart,
      removeVoucher,
      setQuantity,
      shippingFee,
      subtotal,
      total,
      voucher,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
