import { useEffect, useMemo, useRef, useState } from 'react';
import { FiCheckCircle, FiCreditCard, FiFileText, FiHome, FiMapPin, FiPackage, FiPlus, FiTruck, FiUser } from 'react-icons/fi';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { orderApi } from '../api/orderApi';
import { paymentApi } from '../api/paymentApi';
import EmptyState from '../components/common/EmptyState';
import ShippingAddressFields from '../components/order/ShippingAddressFields';
import { useAuth } from '../hooks/useAuth';
import { useCart } from '../hooks/useCart';
import { useStoreSettings } from '../hooks/useStoreSettings';
import { useWards } from '../hooks/useWards';
import { ADMIN_CANNOT_ORDER_MESSAGE, PAYMENT_METHODS } from '../utils/constants';
import { calculateVoucherDiscount } from '../utils/checkoutPricing';
import { formatCurrency } from '../utils/formatCurrency';
import { PICKUP_HOLD_DAYS } from '../utils/orderStatus';
import { emptyInvoice, normalizeInvoice, validateInvoice } from '../utils/companyInvoice';
import {
  addToAddressBook,
  addressBookFields,
  defaultAddressOf,
  emptyShippingAddress,
  formatShippingAddress,
  pickShippingAddress,
  savedAddressesOf,
  validatePickupContact,
  validateShippingAddress,
} from '../utils/shippingAddress';
import { matchWard } from '../utils/wards';
import { trackEvent } from '../utils/analytics';

const paymentHint = (method, pickup) => {
  if (method === 'cod') return pickup ? 'Thanh toán tại quầy khi nhận hàng' : 'Thanh toán trực tiếp cho nhân viên giao hàng';
  return 'Đặt hàng rồi quét mã VietQR theo mã đơn; thanh toán được xác nhận tự động';
};
const FULFILLMENT_OPTIONS = [
  { value: 'delivery', label: 'Giao tận nơi', icon: FiTruck },
  { value: 'pickup', label: 'Nhận tại cửa hàng', icon: FiHome },
];
const NEW_ADDRESS = 'new';
const createCheckoutKey = () =>
  `checkout-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;

export default function Checkout() {
  const navigate = useNavigate();
  const { user, updateLocalUser } = useAuth();
  const cart = useCart();
  const store = useStoreSettings();
  const [fulfillment, setFulfillment] = useState('delivery');
  const [wantInvoice, setWantInvoice] = useState(false);
  const [invoice, setInvoice] = useState(emptyInvoice);
  const pickup = fulfillment === 'pickup';
  // The account's address book (Địa chỉ 1, 2, 3...). The default one is picked first; the dropdown
  // switches to another saved address or to "Giao đến địa chỉ khác", which opens the form.
  const [savedAddresses] = useState(() => savedAddressesOf(user));
  const [selectedAddressId, setSelectedAddressId] = useState(() => defaultAddressOf(savedAddresses)?.id || NEW_ADDRESS);
  const useSavedAddress = selectedAddressId !== NEW_ADDRESS;
  const [setAsDefault, setSetAsDefault] = useState(false);
  const [form, setForm] = useState(() => ({
    ...emptyShippingAddress(user || {}),
    ...(defaultAddressOf(savedAddresses) ? pickShippingAddress(defaultAddressOf(savedAddresses)) : {}),
    note: '',
    paymentMethod: 'cod',
  }));
  const { wards, ready: wardsReady, failed: wardsFailed } = useWards(form.province);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [paymentConfig, setPaymentConfig] = useState({
    providers: { cod: { enabled: true } },
  });
  const checkoutTrackedRef = useRef(false);
  const [initialCheckoutKey] = useState(createCheckoutKey);
  const idempotencyKeyRef = useRef(initialCheckoutKey);
  const submissionInFlightRef = useRef(false);

  useEffect(() => {
    let active = true;
    paymentApi.getConfig()
      .then((config) => {
        if (active) setPaymentConfig(config);
      })
      .catch(() => {
        if (active) setPaymentConfig({ providers: { cod: { enabled: true } } });
      });
    return () => { active = false; };
  }, []);

  // The fee depends on the distance from the store, so the server quotes it for the chosen ward.
  // A quote only counts while it matches the current address and subtotal.
  // Quoted only once the ward matches the official list (or the list could not load), so a
  // half-typed ward does not send a request on every pause.
  const quoteWard = wardsFailed ? form.ward.trim() : (wardsReady && matchWard(wards, form.ward)) || '';
  const quoteKey = !pickup && form.province && quoteWard ? `${form.province}|${quoteWard}|${cart.subtotal}` : '';
  const [quote, setQuote] = useState({ key: '', fee: 0, eta: '', failed: false });
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  useEffect(() => {
    if (!quoteKey) return undefined;
    let active = true;
    const timer = setTimeout(() => {
      orderApi.getShippingQuote({ province: form.province, ward: quoteWard, subtotal: cart.subtotal })
        .then((result) => {
          if (active) setQuote({ ...result, key: quoteKey, failed: false });
        })
        .catch(() => {
          if (active) setQuote({ key: quoteKey, fee: 0, eta: '', failed: true });
        });
    }, 400);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [cart.subtotal, form.province, quoteAttempt, quoteKey, quoteWard]);
  const shippingCalculated = Boolean(quoteKey) && quote.key === quoteKey && !quote.failed;
  const shippingFailed = Boolean(quoteKey) && quote.key === quoteKey && quote.failed;
  const shipping = shippingCalculated ? quote : { fee: 0, eta: '' };
  // FREESHIP is pointless (and would be refused) when the order already ships free.
  const freeShippingVoucherUnused = cart.voucher?.type === 'shipping' && (pickup || (shippingCalculated && shipping.fee === 0));
  const checkoutDiscount = useMemo(
    () => (freeShippingVoucherUnused ? 0 : calculateVoucherDiscount(cart.voucher, cart.subtotal, shipping.fee)),
    [cart.subtotal, cart.voucher, freeShippingVoucherUnused, shipping.fee],
  );
  const orderTotal = Math.max(0, cart.subtotal + shipping.fee - checkoutDiscount);
  let shippingLabel = quoteKey ? 'Đang tính…' : 'Chọn phường/xã để tính';
  if (shippingFailed) shippingLabel = 'Chưa tính được';
  if (shippingCalculated) shippingLabel = shipping.fee ? formatCurrency(shipping.fee) : 'Miễn phí';
  if (pickup) shippingLabel = 'Miễn phí';

  useEffect(() => {
    if (checkoutTrackedRef.current || !cart.cartItems.length) return;
    checkoutTrackedRef.current = true;
    trackEvent('begin_checkout', {
      item_count: cart.cartCount,
      value: orderTotal,
      currency: 'VND',
    });
  }, [cart.cartCount, cart.cartItems.length, orderTotal]);

  if (user?.role === 'admin') {
    return (
      <main className="page-shell">
        <div className="container narrow-page">
          <EmptyState
            title="Tài khoản quản trị không thể đặt hàng"
            description={ADMIN_CANNOT_ORDER_MESSAGE}
            actionLabel="Về trang quản trị"
            actionTo="/admin/dashboard"
          />
        </div>
      </main>
    );
  }

  if (cart.cartItems.length === 0) {
    return (
      <main className="page-shell">
        <div className="container narrow-page">
          <EmptyState title="Không có sản phẩm để thanh toán" actionLabel="Tiếp tục mua sắm" actionTo="/products" />
        </div>
      </main>
    );
  }

  const updateInvoice = (key, value) => {
    setInvoice((current) => ({ ...current, [key]: value }));
    const errorKey = `invoice${key.charAt(0).toUpperCase()}${key.slice(1)}`;
    setErrors((current) => ({ ...current, [errorKey]: '' }));
  };
  const invoiceField = (key, label, props = {}) => {
    const errorKey = `invoice${key.charAt(0).toUpperCase()}${key.slice(1)}`;
    return (
      <label className={`form-field${props.full ? ' full' : ''}`}>
        <span>{label} *</span>
        <input
          aria-invalid={Boolean(errors[errorKey])}
          value={invoice[key]}
          type={props.type || 'text'}
          inputMode={props.inputMode}
          placeholder={props.placeholder}
          onChange={(event) => updateInvoice(key, event.target.value)}
        />
        {errors[errorKey] && <small>{errors[errorKey]}</small>}
      </label>
    );
  };

  const update = (key, value) => {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
  };
  const chooseAddress = (id) => {
    setSelectedAddressId(id);
    setSetAsDefault(false);
    setErrors({});
    const saved = savedAddresses.find((address) => address.id === id);
    setForm((current) => (saved
      ? { ...current, ...pickShippingAddress(saved) }
      : { ...current, address: '', province: '', ward: '' }));
  };

  const validateCheckout = () => {
    const nextErrors = {
      ...(pickup ? validatePickupContact(form) : validateShippingAddress(form, { wards, wardsReady })),
      ...(wantInvoice ? validateInvoice(invoice) : {}),
    };
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      // A saved address that no longer validates (e.g. no email yet) is opened in the form so the customer
      // can complete it; the corrected receiver is saved to the address book with the order.
      if (useSavedAddress && !pickup) setSelectedAddressId(NEW_ADDRESS);
      toast.error('Vui lòng kiểm tra lại thông tin nhận hàng');
      return false;
    }
    return true;
  };
  // Every new address is added to the account's address book with the order; ticking the box also
  // makes it the default for the next checkout.
  const makeDefaultAddress = !useSavedAddress && savedAddresses.length > 0 && setAsDefault;

  const checkoutItems = cart.cartItems.map((item) => {
    const type = item.type === 'accessory' || item.accessoryId ? 'accessory' : 'product';
    const id = type === 'accessory'
      ? item.accessoryId || item.productId || item.id
      : item.productId || item.id;
    return {
      id,
      ...(type === 'accessory' ? { accessoryId: id } : { productId: id }),
      ...(type === 'product' && item.variantId ? { variantId: item.variantId } : {}),
      type,
      quantity: item.quantity,
    };
  });

  const receiver = () => pickShippingAddress({
    ...form,
    ward: (wardsReady && matchWard(wards, form.ward)) || form.ward,
  });
  const orderPayload = () => ({
    items: checkoutItems,
    ...(pickup
      ? { fulfillmentMethod: 'pickup', customer: { fullName: form.fullName.trim(), email: form.email.trim(), phone: form.phone.trim() } }
      : { fulfillmentMethod: 'delivery', customer: receiver() }),
    setDefaultAddress: !pickup && makeDefaultAddress,
    ...(wantInvoice ? { invoice: normalizeInvoice(invoice) } : {}),
    note: form.note.trim(),
    paymentMethod: form.paymentMethod,
    voucherCode: freeShippingVoucherUnused ? null : cart.voucher?.code || null,
  });

  const createOrder = async () => {
    if (submissionInFlightRef.current) return;
    submissionInFlightRef.current = true;
    setSubmitting(true);
    try {
      const payload = orderPayload();
      const order = await orderApi.create(payload, idempotencyKeyRef.current);
      if (!pickup) {
        const book = addToAddressBook(savedAddresses, payload.customer, { makeDefault: payload.setDefaultAddress });
        if (book) updateLocalUser?.(addressBookFields(book));
      }
      cart.clearCart();
      navigate(`/order-success/${order.id}`, { state: { order }, replace: true });
    } catch (error) {
      toast.error(error.friendlyMessage || error.message);
    } finally {
      submissionInFlightRef.current = false;
      setSubmitting(false);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!validateCheckout()) return;
    await createOrder();
  };

  return (
    <main className="page-shell checkout-page">
      <div className="container">
        <div className="page-hero small">
          <div><span>Chỉ còn một bước</span><h1>Hoàn tất đơn hàng</h1></div>
          <p>Kiểm tra thông tin trước khi xác nhận đặt hàng.</p>
        </div>
        <form className="checkout-layout" onSubmit={submit}>
          <div className="checkout-main">
            <section className="panel checkout-section">
              <h2><FiMapPin /> Hình thức nhận hàng</h2>
              <div className="payment-options fulfillment-options">
                {FULFILLMENT_OPTIONS.map((option) => (
                  <label className={fulfillment === option.value ? 'active' : ''} key={option.value}>
                    <input
                      type="radio"
                      name="fulfillment"
                      value={option.value}
                      checked={fulfillment === option.value}
                      onChange={() => { setFulfillment(option.value); setErrors({}); }}
                    />
                    <span>
                      <strong><option.icon aria-hidden="true" /> {option.label}</strong>
                      <small>
                        {option.value === 'pickup'
                          ? `Miễn phí, nhận tại ${store.address}. Giữ hàng ${PICKUP_HOLD_DAYS} ngày sau khi báo hàng sẵn sàng.`
                          : 'Giao tới địa chỉ của bạn, phí tính theo khoảng cách tới cửa hàng'}
                      </small>
                    </span>
                  </label>
                ))}
              </div>
            </section>

            <section className="panel checkout-section">
              <h2><FiUser /> Thông tin người nhận</h2>
              {/* Saved addresses are shown as cards to click; the last card opens the form for a new address. */}
              {pickup && (
                <ShippingAddressFields idPrefix="checkout" value={form} errors={errors} onChange={update} contactOnly />
              )}
              {!pickup && savedAddresses.length > 0 && (
                <fieldset className="address-choices">
                  <legend>Chọn địa chỉ giao hàng</legend>
                  <div className="address-choice-grid">
                    {savedAddresses.map((address, index) => (
                      <label key={address.id} className={`address-choice${selectedAddressId === address.id ? ' is-selected' : ''}`}>
                        <input
                          type="radio"
                          name="shipping-address"
                          value={address.id}
                          checked={selectedAddressId === address.id}
                          onChange={() => chooseAddress(address.id)}
                        />
                        <span className="address-choice-body">
                          <span className="address-choice-title">
                            Địa chỉ {index + 1}
                            {address.isDefault && <span className="address-default-badge">Mặc định</span>}
                          </span>
                          <strong>{address.fullName} · {address.phone}</strong>
                          <span className="address-choice-line">{formatShippingAddress(address)}</span>
                          {address.email && <small>{address.email}</small>}
                        </span>
                        <FiCheckCircle className="address-choice-check" aria-hidden="true" />
                      </label>
                    ))}
                    <label className={`address-choice address-choice-new${useSavedAddress ? '' : ' is-selected'}`}>
                      <input
                        type="radio"
                        name="shipping-address"
                        value={NEW_ADDRESS}
                        checked={!useSavedAddress}
                        onChange={() => chooseAddress(NEW_ADDRESS)}
                      />
                      <FiPlus aria-hidden="true" />
                      <span>Giao đến địa chỉ khác</span>
                    </label>
                  </div>
                </fieldset>
              )}
              {!pickup && !useSavedAddress && (
                <>
                  <ShippingAddressFields
                    idPrefix="checkout"
                    value={form}
                    errors={errors}
                    onChange={update}
                    wards={wards}
                    wardsFailed={wardsFailed}
                  />
                  {savedAddresses.length > 0 ? (
                    <>
                      <p className="checkout-address-note">
                        <FiCheckCircle /> Địa chỉ mới sẽ được lưu thành Địa chỉ {savedAddresses.length + 1} trong tài khoản
                      </p>
                      <label className="save-address-option">
                        <input type="checkbox" checked={setAsDefault} onChange={(event) => setSetAsDefault(event.target.checked)} />
                        <span>Đặt làm địa chỉ mặc định cho lần mua sau</span>
                      </label>
                    </>
                  ) : (
                    <p className="checkout-address-note"><FiCheckCircle /> Địa chỉ này sẽ được lưu vào tài khoản để lần sau không phải nhập lại</p>
                  )}
                </>
              )}
              <div className="form-grid checkout-note-grid">
                <label className="form-field full">
                  <span>Ghi chú đơn hàng</span>
                  <textarea
                    rows="3"
                    value={form.note}
                    onChange={(event) => update('note', event.target.value)}
                    placeholder={pickup ? 'Ví dụ: tôi sẽ ghé nhận sau 18h' : 'Ví dụ: giao giờ hành chính'}
                  />
                </label>
              </div>
            </section>

            <section className="panel checkout-section">
              <h2><FiCreditCard /> Phương thức thanh toán</h2>
              <div className="payment-options">
                {PAYMENT_METHODS.filter(
                  (method) => paymentConfig.providers?.[method.value]?.enabled,
                ).map((method) => (
                  <label className={form.paymentMethod === method.value ? 'active' : ''} key={method.value}>
                    <input
                      type="radio"
                      name="payment"
                      value={method.value}
                      checked={form.paymentMethod === method.value}
                      onChange={(event) => update('paymentMethod', event.target.value)}
                    />
                    <span><strong>{method.label}</strong><small>{paymentHint(method.value, pickup)}</small></span>
                  </label>
                ))}
              </div>
            </section>

            <section className="panel checkout-section">
              <h2><FiFileText /> Hóa đơn</h2>
              <label className="save-address-option">
                <input type="checkbox" checked={wantInvoice} onChange={(event) => { setWantInvoice(event.target.checked); setErrors({}); }} />
                <span>Xuất hóa đơn công ty (VAT)</span>
              </label>
              {wantInvoice && (
                <>
                  <div className="form-grid invoice-fields">
                    {invoiceField('companyName', 'Tên công ty', { full: true })}
                    {invoiceField('taxCode', 'Mã số thuế', { inputMode: 'numeric', placeholder: 'Ví dụ: 0312345678' })}
                    {invoiceField('email', 'Email nhận hóa đơn', { type: 'email' })}
                    {invoiceField('address', 'Địa chỉ công ty', { full: true })}
                  </div>
                  <p className="checkout-address-note">Hóa đơn điện tử được xuất sau khi đơn hàng đã thanh toán và gửi về email trên.</p>
                </>
              )}
            </section>
          </div>

          <aside className="panel checkout-order">
            <h2><FiPackage /> Đơn hàng ({cart.cartCount})</h2>
            <div className="checkout-items">
              {cart.cartItems.map((item) => (
                <div key={item.id}>
                  <img src={item.image} alt={item.name} />
                  <span><strong>{item.name}</strong><small>{item.variantLabel ? `${item.variantLabel} · ` : ''}Số lượng: {item.quantity}</small></span>
                  <b>{formatCurrency(item.price * item.quantity)}</b>
                </div>
              ))}
            </div>
            <div className="summary-lines">
              <div><span>Tạm tính</span><strong>{formatCurrency(cart.subtotal)}</strong></div>
              <div><span>Phí vận chuyển</span><strong>{shippingLabel}</strong></div>
              {pickup
                ? <div><span>Nhận hàng</span><strong>Khi cửa hàng báo sẵn sàng</strong></div>
                : <div><span>Dự kiến giao</span><strong>{shipping.eta || '—'}</strong></div>}
              {checkoutDiscount > 0 && <div className="discount-line"><span>Giảm giá</span><strong>-{formatCurrency(checkoutDiscount)}</strong></div>}
              {shippingFailed && (
                <p className="checkout-address-note">
                  Chưa tính được phí vận chuyển.{' '}
                  <button type="button" className="btn btn-link p-0 align-baseline" onClick={() => setQuoteAttempt((count) => count + 1)}>Thử lại</button>
                </p>
              )}
              {freeShippingVoucherUnused && (
                <p className="checkout-address-note">
                  {pickup ? 'Đơn nhận tại cửa hàng không mất phí vận chuyển' : 'Đơn đã được miễn phí vận chuyển'} nên mã {cart.voucher.code} sẽ không được dùng (không tốn lượt).
                </p>
              )}
            </div>
            <div className="summary-total"><span>Tổng thanh toán</span><strong>{formatCurrency(orderTotal)}</strong></div>
            <button className="btn btn-primary checkout-button" disabled={submitting || (Boolean(quoteKey) && !shippingCalculated)}>
              {submitting ? 'Đang tạo đơn hàng...' : 'Xác nhận đặt hàng'}
            </button>
            <p className="checkout-address-note">
              <FiMapPin /> {pickup ? `Nhận tại cửa hàng: ${store.address}` : 'Giao đến địa chỉ bạn đã cung cấp'}
            </p>
          </aside>
        </form>
      </div>
    </main>
  );
}
