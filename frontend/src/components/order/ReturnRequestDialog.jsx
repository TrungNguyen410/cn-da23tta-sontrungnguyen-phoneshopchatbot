import { useEffect, useMemo, useState } from 'react';
import { toast } from 'react-toastify';
import { returnApi } from '../../api/returnApi';
import AccessibleDialog from '../common/AccessibleDialog';
import Loading from '../common/Loading';
import { formatCurrency, formatDate } from '../../utils/formatCurrency';
import {
  EXCHANGE_REASONS,
  RETURN_FEE_PERCENT,
  RETURN_REASONS,
  RETURN_TYPES,
  returnFee,
  returnStatusLabel,
} from '../../utils/returnPolicy';

// Customer form for a return (refund) or an exchange on a delivered order.
export default function ReturnRequestDialog({ order, onClose, onCreated }) {
  const [rules, setRules] = useState(null);
  const [error, setError] = useState('');
  const [type, setType] = useState('exchange');
  const [reason, setReason] = useState('defect');
  const [description, setDescription] = useState('');
  const [quantities, setQuantities] = useState({});
  const [account, setAccount] = useState({ bankName: '', accountNumber: '', accountName: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    returnApi.eligibility(order.id)
      .then((data) => {
        if (!active) return;
        setRules(data);
        setType(data.canExchange ? 'exchange' : 'return');
      })
      .catch((reason_) => { if (active) setError(reason_.friendlyMessage || reason_.message); });
    return () => { active = false; };
  }, [order.id]);

  const reasons = type === 'exchange' ? RETURN_REASONS.filter((item) => EXCHANGE_REASONS.includes(item.value)) : RETURN_REASONS;
  const selected = useMemo(() => (rules?.items || [])
    .map((item) => ({ ...item, quantity: Number(quantities[item.itemIndex] || 0) }))
    .filter((item) => item.quantity > 0), [quantities, rules]);
  const itemsValue = selected.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const fee = returnFee(type, itemsValue);

  const chooseType = (next) => {
    setType(next);
    if (next === 'exchange' && !EXCHANGE_REASONS.includes(reason)) setReason('defect');
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving) return;
    if (!selected.length) {
      toast.error('Vui lòng chọn sản phẩm và số lượng cần đổi trả');
      return;
    }
    setSaving(true);
    try {
      const created = await returnApi.create({
        orderId: order.id,
        type,
        reason,
        description: description.trim(),
        items: selected.map((item) => ({ itemIndex: item.itemIndex, quantity: item.quantity })),
        ...(type === 'return' ? { refundAccount: account } : {}),
      });
      toast.success(`Đã gửi yêu cầu ${created.code}. Cửa hàng sẽ liên hệ bạn sớm.`);
      onCreated(created);
    } catch (reason_) {
      toast.error(reason_.friendlyMessage || reason_.message);
    } finally {
      setSaving(false);
    }
  };

  const options = RETURN_TYPES.filter((item) => (item.value === 'exchange' ? rules?.canExchange : rules?.canReturn));

  return (
    <AccessibleDialog open title={`Đổi trả đơn ${order.orderNumber}`} className="return-request-modal" onClose={onClose}>
      <button type="button" className="icon-button modal-close" aria-label="Đóng" onClick={onClose}>×</button>
      <h2>Đổi trả đơn {order.orderNumber}</h2>
      {error && <p className="return-error" role="alert">{error}</p>}
      {!rules && !error && <Loading />}
      {rules && rules.openRequest && (
        <p className="return-note">Đơn đang có yêu cầu <strong>{rules.openRequest.code}</strong> ({returnStatusLabel(rules.openRequest.status)}). Vui lòng chờ cửa hàng xử lý xong.</p>
      )}
      {rules && !rules.openRequest && options.length === 0 && (
        <p className="return-note">Đơn hàng đã quá thời hạn đổi trả (hạn đổi máy lỗi: {formatDate(rules.exchangeUntil)}). Bạn vẫn có thể mang máy tới trung tâm bảo hành của hãng.</p>
      )}
      {rules && !rules.openRequest && options.length > 0 && (
        <form className="return-form" onSubmit={submit}>
          <fieldset>
            <legend>Hình thức</legend>
            {options.map((option) => (
              <label key={option.value} className={`return-option${type === option.value ? ' active' : ''}`}>
                <input type="radio" name="return-type" value={option.value} checked={type === option.value} onChange={() => chooseType(option.value)} />
                <span><strong>{option.label}</strong><small>{option.hint}. Hạn: {formatDate(option.value === 'exchange' ? rules.exchangeUntil : rules.returnUntil)}</small></span>
              </label>
            ))}
          </fieldset>

          <fieldset>
            <legend>Sản phẩm</legend>
            {rules.items.map((item) => (
              <label key={item.itemIndex} className="return-item">
                <img src={item.image} alt="" />
                <span><strong>{item.name}</strong><small>{item.variantLabel ? `${item.variantLabel} · ` : ''}{formatCurrency(item.price)} · còn đổi trả được {item.remaining}</small></span>
                <input
                  type="number"
                  min="0"
                  max={item.remaining}
                  disabled={item.remaining === 0}
                  aria-label={`Số lượng đổi trả ${item.name}`}
                  value={quantities[item.itemIndex] || 0}
                  onChange={(event) => setQuantities((current) => ({
                    ...current,
                    [item.itemIndex]: Math.max(0, Math.min(item.remaining, Number(event.target.value) || 0)),
                  }))}
                />
              </label>
            ))}
          </fieldset>

          <label className="form-field">
            <span>Lý do *</span>
            <select value={reason} onChange={(event) => setReason(event.target.value)}>
              {reasons.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
          <label className="form-field">
            <span>Mô tả tình trạng *</span>
            <textarea required minLength={10} maxLength={1000} rows="3" value={description} placeholder="Ví dụ: máy tự khởi động lại khi mở camera" onChange={(event) => setDescription(event.target.value)} />
          </label>

          {type === 'return' && (
            <fieldset className="return-bank">
              <legend>Tài khoản nhận tiền hoàn</legend>
              <input required aria-label="Ngân hàng" placeholder="Ngân hàng" value={account.bankName} onChange={(event) => setAccount({ ...account, bankName: event.target.value })} />
              <input required aria-label="Số tài khoản" placeholder="Số tài khoản" inputMode="numeric" pattern="\d{6,20}" value={account.accountNumber} onChange={(event) => setAccount({ ...account, accountNumber: event.target.value.replace(/\D/g, '') })} />
              <input required aria-label="Tên chủ tài khoản" placeholder="Tên chủ tài khoản" value={account.accountName} onChange={(event) => setAccount({ ...account, accountName: event.target.value })} />
            </fieldset>
          )}

          {selected.length > 0 && (
            <div className="return-summary">
              <span>Giá trị sản phẩm: <strong>{formatCurrency(itemsValue)}</strong></span>
              {type === 'return' && <span>Phí trả hàng {RETURN_FEE_PERCENT}%: <strong>-{formatCurrency(fee)}</strong></span>}
              {type === 'return'
                ? <span>Dự kiến hoàn: <strong>{formatCurrency(itemsValue - fee)}</strong></span>
                : <span>Đổi máy mới cùng phiên bản, không mất phí.</span>}
            </div>
          )}
          <p className="return-note">Sản phẩm cần còn đủ hộp, phụ kiện và không rơi vỡ, vào nước. Cửa hàng kiểm tra máy trước khi đổi hoặc hoàn tiền.</p>
          <div className="admin-modal-actions">
            <button type="button" className="btn btn-light" onClick={onClose}>Đóng</button>
            <button className="btn btn-primary" disabled={saving}>{saving ? 'Đang gửi…' : 'Gửi yêu cầu'}</button>
          </div>
        </form>
      )}
    </AccessibleDialog>
  );
}
