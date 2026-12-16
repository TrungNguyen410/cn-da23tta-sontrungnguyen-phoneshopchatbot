import { useEffect, useState } from 'react';
import { FiCheckCircle, FiInfo, FiSend, FiSmartphone, FiUser } from 'react-icons/fi';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'react-toastify';
import { settingsApi } from '../api/settingsApi';
import { specialOrderApi } from '../api/specialOrderApi';
import ShippingAddressFields from '../components/order/ShippingAddressFields';
import { useAuth } from '../hooks/useAuth';
import { useWards } from '../hooks/useWards';
import { ADMIN_CANNOT_ORDER_MESSAGE } from '../utils/constants';
import {
  defaultAddressOf,
  emptyShippingAddress,
  formatShippingAddress,
  pickShippingAddress,
  savedAddressesOf,
  validateShippingAddress,
} from '../utils/shippingAddress';
import { DEFAULT_DEPOSIT_PERCENT, QUOTE_VALID_DAYS, depositPercentFrom } from '../utils/specialOrder';
import { matchWard } from '../utils/wards';

// "Đặt hàng theo yêu cầu": a phone the shop does not sell. Opened from the chatbot's
// "Gửi yêu cầu đặt hàng" button with ?product=<name>; login is required (ProtectedRoute).
export default function SpecialOrderRequest() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const [savedAddresses] = useState(() => savedAddressesOf(user));
  const [addressId, setAddressId] = useState(() => defaultAddressOf(savedAddresses)?.id || '');
  const [request, setRequest] = useState(() => ({
    productName: String(searchParams.get('product') || '').slice(0, 150),
    variantNote: '',
    budget: '',
    note: '',
  }));
  const [receiver, setReceiver] = useState(() => ({
    ...emptyShippingAddress(user || {}),
    ...(defaultAddressOf(savedAddresses) ? pickShippingAddress(defaultAddressOf(savedAddresses)) : {}),
  }));
  const { wards, ready: wardsReady, failed: wardsFailed } = useWards(receiver.province);
  const [errors, setErrors] = useState({});
  const [depositPercent, setDepositPercent] = useState(DEFAULT_DEPOSIT_PERCENT);
  const [submitting, setSubmitting] = useState(false);
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    let active = true;
    settingsApi.getPublic()
      .then((settings) => { if (active) setDepositPercent(depositPercentFrom(settings.specialOrderDepositPercent)); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const updateRequest = (key, value) => {
    setRequest((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
  };
  const updateReceiver = (key, value) => {
    setReceiver((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: '' }));
  };
  const chooseAddress = (id) => {
    setAddressId(id);
    setErrors({});
    const saved = savedAddresses.find((address) => address.id === id);
    setReceiver((current) => (saved ? { ...current, ...pickShippingAddress(saved) } : { ...current, address: '', province: '', ward: '' }));
  };

  const submit = async (event) => {
    event.preventDefault();
    if (submitting) return;
    const nextErrors = validateShippingAddress(receiver, { wards, wardsReady });
    const productName = request.productName.trim();
    if (productName.length < 2) nextErrors.productName = 'Vui lòng nhập tên máy cần đặt';
    const budget = String(request.budget).trim() === '' ? 0 : Number(request.budget);
    if (!Number.isInteger(budget) || budget < 0) nextErrors.budget = 'Ngân sách phải là số tiền hợp lệ';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      toast.error(Object.values(nextErrors)[0]);
      return;
    }
    setSubmitting(true);
    try {
      const created = await specialOrderApi.create({
        productName,
        variantNote: request.variantNote.trim(),
        budget,
        note: request.note.trim(),
        source: searchParams.get('product') ? 'chatbot' : 'web',
        customer: pickShippingAddress({ ...receiver, ward: (wardsReady && matchWard(wards, receiver.ward)) || receiver.ward }),
      });
      toast.success(`Đã gửi yêu cầu ${created.code}. Cửa hàng sẽ báo giá sớm cho bạn.`);
      navigate('/account?tab=special-orders');
    } catch (error) {
      toast.error(error.friendlyMessage || error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const errorText = (key) => errors[key] && <small>{errors[key]}</small>;

  return (
    <main className="page-shell checkout-page special-order-page">
      <div className="container">
        <div className="page-hero small">
          <div><span>Máy cửa hàng chưa bán</span><h1>Đặt hàng theo yêu cầu</h1></div>
          <p>Gửi tên máy bạn cần, cửa hàng báo giá và nhập máy về giao tận nơi cho bạn.</p>
        </div>
        {isAdmin ? (
          <p className="panel special-order-admin-note">{ADMIN_CANNOT_ORDER_MESSAGE}</p>
        ) : (
          <form className="checkout-layout" onSubmit={submit} noValidate>
            <div className="checkout-main">
              <section className="panel checkout-section">
                <h2><FiSmartphone /> Máy bạn cần</h2>
                <div className="form-grid">
                  <label className="form-field full">
                    <span>Tên máy *</span>
                    <input value={request.productName} maxLength={150} placeholder="Ví dụ: Google Pixel 10 Pro" aria-invalid={Boolean(errors.productName)} onChange={(event) => updateRequest('productName', event.target.value)} />
                    {errorText('productName')}
                  </label>
                  <label className="form-field">
                    <span>Phiên bản, màu</span>
                    <input value={request.variantNote} maxLength={150} placeholder="Ví dụ: 256GB, màu đen" onChange={(event) => updateRequest('variantNote', event.target.value)} />
                  </label>
                  <label className="form-field">
                    <span>Ngân sách dự kiến (đ)</span>
                    <input type="number" min="0" step="100000" inputMode="numeric" value={request.budget} aria-invalid={Boolean(errors.budget)} onChange={(event) => updateRequest('budget', event.target.value)} />
                    {errorText('budget')}
                  </label>
                  <label className="form-field full">
                    <span>Ghi chú</span>
                    <textarea rows="3" maxLength={500} value={request.note} placeholder="Yêu cầu thêm: hàng chính hãng hay xách tay, thời gian cần máy…" onChange={(event) => updateRequest('note', event.target.value)} />
                  </label>
                </div>
              </section>

              <section className="panel checkout-section">
                <h2><FiUser /> Người nhận máy</h2>
                {savedAddresses.length > 0 && (
                  <label className="form-field special-order-address-pick">
                    <span>Địa chỉ đã lưu</span>
                    <select value={addressId} onChange={(event) => chooseAddress(event.target.value)}>
                      {savedAddresses.map((address, index) => (
                        <option key={address.id} value={address.id}>Địa chỉ {index + 1}: {formatShippingAddress(address)}</option>
                      ))}
                      <option value="">Nhập địa chỉ khác</option>
                    </select>
                  </label>
                )}
                <ShippingAddressFields
                  idPrefix="special-order"
                  value={receiver}
                  errors={errors}
                  onChange={updateReceiver}
                  wards={wards}
                  wardsFailed={wardsFailed}
                />
              </section>
            </div>

            <aside className="panel checkout-order special-order-steps">
              <h2><FiInfo /> Cách đặt hàng</h2>
              <ol>
                <li>Gửi yêu cầu. Cửa hàng tìm nguồn và <b>báo giá</b> kèm phí giao hàng (tính như đơn thường).</li>
                <li>Bạn chuyển khoản <b>cọc {depositPercent}% giá máy</b> theo mã QR trong vòng {QUOTE_VALID_DAYS} ngày; quá hạn yêu cầu tự hủy.</li>
                <li>Cửa hàng đặt máy với nhà cung cấp và báo khi máy về.</li>
                <li>Máy được giao tận nơi, bạn <b>trả phần còn lại</b> khi nhận hàng.</li>
              </ol>
              <div className="special-order-refund">
                <strong>Hoàn cọc</strong>
                <p><FiCheckCircle /> Hoàn 100% nếu cửa hàng không nhập được máy, hoặc bạn hủy trước khi cửa hàng đặt máy.</p>
                <p><FiInfo /> Không hoàn cọc nếu bạn hủy sau khi cửa hàng đã đặt máy, hoặc không nhận máy.</p>
              </div>
              <button className="btn btn-primary checkout-button" disabled={submitting}>
                <FiSend /> {submitting ? 'Đang gửi…' : 'Gửi yêu cầu đặt hàng'}
              </button>
              <p className="checkout-address-note">Theo dõi yêu cầu tại <Link to="/account?tab=special-orders">Tài khoản › Đặt hàng theo yêu cầu</Link>.</p>
            </aside>
          </form>
        )}
      </div>
    </main>
  );
}
