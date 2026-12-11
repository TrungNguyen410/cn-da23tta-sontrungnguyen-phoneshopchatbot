import { useState } from 'react';
import { FiCheck, FiCreditCard } from 'react-icons/fi';
import { installmentApi } from '../../api/installmentApi';
import { useAuth } from '../../hooks/useAuth';
import AccessibleDialog from '../common/AccessibleDialog';
import { formatCurrency } from '../../utils/formatCurrency';
import { DOWN_PAYMENT_PERCENTS, INSTALLMENT_MONTHS, installmentEstimate } from '../../utils/installment';
import { variantLabel } from '../../utils/productVariants';

// "Đăng ký tư vấn trả góp" on a phone page: an estimate that only splits the price (no interest
// rate is invented here) and a call-back form. No ID card or income data is asked for.
export default function InstallmentDialog({ product, variant = null, price }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [downPaymentPercent, setDownPaymentPercent] = useState(30);
  const [months, setMonths] = useState(12);
  const [form, setForm] = useState({ fullName: user?.fullName || '', phone: user?.phone || '', email: user?.email || '', note: '' });
  const [state, setState] = useState({ status: 'idle', message: '' });

  if (user?.role === 'admin' || product.status !== 'active') return null;

  const estimate = installmentEstimate(price, downPaymentPercent, months);
  const label = variant ? `${product.name} (${variantLabel(variant)})` : product.name;
  const change = (key, value) => setForm((current) => ({ ...current, [key]: value }));

  const close = () => {
    setOpen(false);
    if (state.status === 'done') setState({ status: 'idle', message: '' });
  };

  const submit = async (event) => {
    event.preventDefault();
    if (state.status === 'saving') return;
    setState({ status: 'saving', message: '' });
    try {
      const result = await installmentApi.request({
        productId: product.id,
        ...(variant ? { variantId: variant.id } : {}),
        downPaymentPercent,
        months,
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        ...(form.email.trim() ? { email: form.email.trim() } : {}),
        ...(form.note.trim() ? { note: form.note.trim() } : {}),
      });
      setState({
        status: 'done',
        message: result?.alreadyRequested
          ? 'Bạn đã đăng ký tư vấn cho sản phẩm này. Nhân viên sẽ sớm gọi lại.'
          : `Đã nhận đăng ký. Nhân viên PhoneShopAI sẽ gọi tới ${form.phone.trim()} để báo gói trả góp cụ thể.`,
      });
    } catch (error) {
      setState({ status: 'error', message: error.friendlyMessage || error.response?.data?.message || error.message });
    }
  };

  return (
    <>
      <button type="button" className="btn btn-light installment-trigger" onClick={() => setOpen(true)}>
        <FiCreditCard aria-hidden="true" /> Đăng ký tư vấn trả góp
      </button>
      {open && (
        <AccessibleDialog open title="Đăng ký tư vấn trả góp" className="installment-modal" onClose={close}>
          <button type="button" className="icon-button modal-close" aria-label="Đóng" onClick={close}>×</button>
          <h2>Tư vấn trả góp</h2>
          <p className="installment-product">{label} · <strong>{formatCurrency(price)}</strong></p>

          <div className="installment-options">
            <label className="form-field">
              <span>Trả trước</span>
              <select value={downPaymentPercent} onChange={(event) => setDownPaymentPercent(Number(event.target.value))}>
                {DOWN_PAYMENT_PERCENTS.map((percent) => <option key={percent} value={percent}>{percent}%</option>)}
              </select>
            </label>
            <label className="form-field">
              <span>Kỳ hạn</span>
              <select value={months} onChange={(event) => setMonths(Number(event.target.value))}>
                {INSTALLMENT_MONTHS.map((value) => <option key={value} value={value}>{value} tháng</option>)}
              </select>
            </label>
          </div>

          <table className="installment-table">
            <caption>Ước tính với trả trước {downPaymentPercent}% ({formatCurrency(estimate.downPayment)})</caption>
            <thead><tr><th scope="col">Kỳ hạn</th><th scope="col">Góp mỗi tháng</th></tr></thead>
            <tbody>
              {INSTALLMENT_MONTHS.map((value) => (
                <tr key={value} className={value === months ? 'is-selected' : ''}>
                  <td>{value} tháng</td>
                  <td>{formatCurrency(installmentEstimate(price, downPaymentPercent, value).monthly)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="installment-disclaimer">
            Số tiền chỉ là giá chia đều theo kỳ hạn, chưa gồm lãi và phí. Lãi suất, phí và hồ sơ do công ty tài chính báo khi nhân viên gọi lại.
          </p>

          {state.status === 'done' ? (
            <p className="stock-alert-done" role="status"><FiCheck aria-hidden="true" /> {state.message}</p>
          ) : (
            <form className="installment-form" onSubmit={submit}>
              <div className="form-grid">
                <label className="form-field">
                  <span>Họ và tên *</span>
                  <input required maxLength={120} autoComplete="name" value={form.fullName} onChange={(event) => change('fullName', event.target.value)} />
                </label>
                <label className="form-field">
                  <span>Số điện thoại *</span>
                  <input required type="tel" maxLength={20} autoComplete="tel" value={form.phone} onChange={(event) => change('phone', event.target.value)} />
                </label>
                <label className="form-field full">
                  <span>Email</span>
                  <input type="email" maxLength={254} autoComplete="email" value={form.email} onChange={(event) => change('email', event.target.value)} />
                </label>
                <label className="form-field full">
                  <span>Ghi chú</span>
                  <textarea rows="2" maxLength={500} value={form.note} placeholder="Ví dụ: gọi sau 17h" onChange={(event) => change('note', event.target.value)} />
                </label>
              </div>
              {state.status === 'error' && <p className="return-error" role="alert">{state.message}</p>}
              <div className="admin-modal-actions">
                <button type="button" className="btn btn-light" onClick={close}>Đóng</button>
                <button className="btn btn-primary" disabled={state.status === 'saving'}>
                  {state.status === 'saving' ? 'Đang gửi…' : `Đăng ký gói ${months} tháng`}
                </button>
              </div>
            </form>
          )}
        </AccessibleDialog>
      )}
    </>
  );
}
