import { useCallback, useEffect, useState } from 'react';
import { FiEye } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { settingsApi } from '../../api/settingsApi';
import { specialOrderApi } from '../../api/specialOrderApi';
import DataTable from '../../components/admin/DataTable';
import AccessibleDialog from '../../components/common/AccessibleDialog';
import Loading from '../../components/common/Loading';
import { formatCurrency, formatDate } from '../../utils/formatCurrency';
import { formatShippingAddress } from '../../utils/shippingAddress';
import {
  ADVANCE_LABELS,
  DEFAULT_DEPOSIT_PERCENT,
  NEXT_ADMIN_STATUSES,
  OPEN_SPECIAL_ORDER_STATUSES,
  QUOTE_VALID_DAYS,
  SPECIAL_ORDER_STATUS,
  depositFor,
  depositPercentFrom,
  depositStatusLabel,
  specialOrderStatusLabel,
} from '../../utils/specialOrder';

const StatusBadge = ({ status }) => {
  const info = SPECIAL_ORDER_STATUS[status] || { label: status, tone: 'muted' };
  return <span className={`return-status is-${info.tone}`}>{info.label}</span>;
};

const emptyForms = (request) => ({
  quote: {
    price: request.quote?.price ?? '',
    shippingFee: '',
    estimatedDays: request.quote?.estimatedDays || '',
    note: request.quote?.note || '',
  },
  note: '',
  reference: '',
  refundReference: '',
  cancelReason: '',
  depositOutcome: '',
});

// "Đặt hàng theo yêu cầu": requests for phones the shop does not sell.
export default function SpecialOrderManagement() {
  const [requests, setRequests] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [forms, setForms] = useState(null);
  const [saving, setSaving] = useState(false);
  const [depositPercent, setDepositPercent] = useState(DEFAULT_DEPOSIT_PERCENT);

  const load = useCallback(() => specialOrderApi.adminList(statusFilter)
    .then((data) => setRequests(Array.isArray(data) ? data : []))
    .catch((error) => {
      setRequests([]);
      toast.error(error.friendlyMessage || error.message);
    }), [statusFilter]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    settingsApi.getPublic()
      .then((settings) => setDepositPercent(depositPercentFrom(settings.specialOrderDepositPercent)))
      .catch(() => {});
  }, []);

  const open = (request) => {
    setSelected(request);
    setForms(emptyForms(request));
  };
  const setForm = (key, value) => setForms((current) => ({ ...current, [key]: value }));
  const setQuote = (key, value) => setForms((current) => ({ ...current, quote: { ...current.quote, [key]: value } }));

  const run = async (action, success) => {
    if (saving) return;
    setSaving(true);
    try {
      const updated = await action();
      toast.success(`${updated.code}: ${success(updated)}`);
      setSelected(updated);
      setForms(emptyForms(updated));
      await load();
    } catch (error) {
      toast.error(error.friendlyMessage || error.message);
    } finally {
      setSaving(false);
    }
  };

  const sendQuote = (event) => {
    event.preventDefault();
    const { price, shippingFee, estimatedDays, note } = forms.quote;
    run(() => specialOrderApi.quote(selected.id, {
      price: Number(price),
      shippingFee: String(shippingFee).trim() === '' ? null : Number(shippingFee),
      estimatedDays: Number(estimatedDays) || 0,
      note: note.trim(),
    }), (updated) => (updated.status === 'deposited' ? 'đã báo giá, tiền khách chuyển trước đã đủ cọc' : 'đã gửi báo giá cho khách'));
  };

  const columns = [
    { key: 'code', label: 'Mã yêu cầu', render: (row) => <strong>{row.code}</strong> },
    { key: 'productName', label: 'Máy cần đặt', render: (row) => <span>{row.productName}{row.variantNote ? <small className="d-block text-muted">{row.variantNote}</small> : null}</span> },
    { key: 'customer', label: 'Khách hàng', render: (row) => <span>{row.customer?.fullName}<small className="d-block text-muted">{row.customer?.phone}</small></span> },
    { key: 'price', label: 'Giá báo', render: (row) => (row.quote ? formatCurrency(row.quote.price) : '—') },
    { key: 'depositStatus', label: 'Tiền cọc', render: (row) => depositStatusLabel(row.depositStatus) },
    { key: 'createdAt', label: 'Ngày gửi', render: (row) => formatDate(row.createdAt, true) },
    { key: 'status', label: 'Trạng thái', render: (row) => <StatusBadge status={row.status} /> },
    { key: 'actions', label: '', render: (row) => <button type="button" className="table-action" onClick={() => open(row)}><FiEye /> Xử lý</button> },
  ];

  const quoting = selected && ['requested', 'quoted'].includes(selected.status);
  const ordered = selected && ['ordered', 'shipping'].includes(selected.status) && selected.paidAmount > 0;
  const previewDeposit = Number(forms?.quote.price) >= 1000 ? depositFor(Number(forms.quote.price), depositPercent) : 0;

  return (
    <>
      <div className="admin-page-toolbar">
        <select className="form-select admin-filter" aria-label="Lọc theo trạng thái" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="">Tất cả trạng thái</option>
          {Object.entries(SPECIAL_ORDER_STATUS).map(([value, info]) => <option key={value} value={value}>{info.label}</option>)}
        </select>
      </div>
      <div className="admin-table-card">
        <div className="admin-table-title">
          <div>
            <h2>Đặt hàng theo yêu cầu</h2>
            <span>Máy cửa hàng chưa bán: báo giá, khách cọc {depositPercent}% giá máy trong {QUOTE_VALID_DAYS} ngày, nhập máy rồi giao và thu phần còn lại</span>
          </div>
        </div>
        {requests ? <DataTable columns={columns} rows={requests} emptyTitle="Chưa có yêu cầu đặt hàng" /> : <Loading />}
      </div>

      {selected && forms && (
        <AccessibleDialog open title={`Yêu cầu ${selected.code}`} className="return-admin-modal special-order-admin-modal" onClose={() => setSelected(null)}>
          <button type="button" className="icon-button modal-close" aria-label="Đóng" onClick={() => setSelected(null)}>×</button>
          <h2>Yêu cầu {selected.code} <StatusBadge status={selected.status} /></h2>
          <p>
            <b>{selected.productName}</b>{selected.variantNote ? ` · ${selected.variantNote}` : ''}
            {selected.budget > 0 && ` · Ngân sách ${formatCurrency(selected.budget)}`}
            {selected.source === 'chatbot' && ' · Gửi từ trợ lý AI'}
          </p>
          {selected.note && <p className="return-description">{selected.note}</p>}
          <div className="return-summary">
            <span>Người nhận: <strong>{selected.customer?.fullName} · {selected.customer?.phone}</strong>{selected.customer?.email ? ` · ${selected.customer.email}` : ''}</span>
            <span>Địa chỉ: <strong>{formatShippingAddress(selected.customer)}</strong></span>
            {selected.quote && (
              <>
                <span>
                  Báo giá: <strong>{formatCurrency(selected.quote.price)}</strong> · phí giao <strong>{formatCurrency(selected.quote.shippingFee)}</strong>
                  {' '}· cọc {selected.quote.depositPercent}% <strong>{formatCurrency(selected.quote.depositAmount)}</strong>
                  {selected.status === 'quoted' && ` · hạn cọc ${formatDate(selected.quote.expiresAt, true)}`}
                </span>
                <span>
                  Đã nhận: <strong>{formatCurrency(selected.paidAmount)}</strong> ({depositStatusLabel(selected.depositStatus)})
                  {selected.status !== 'cancelled' && <> · thu khi giao: <strong>{formatCurrency(selected.remainingAmount)}</strong></>}
                </span>
              </>
            )}
            {selected.depositStatus === 'refund_required' && (
              <span>
                Cần hoàn: <strong>{formatCurrency(selected.refundAmount)}</strong> · Tài khoản:{' '}
                <strong>{selected.refundAccount?.accountNumber
                  ? `${selected.refundAccount.bankName} · ${selected.refundAccount.accountNumber} · ${selected.refundAccount.accountName}`
                  : 'khách chưa nhập'}</strong>
              </span>
            )}
            {selected.depositStatus === 'refunded' && <span>Đã hoàn <strong>{formatCurrency(selected.refundAmount)}</strong> (mã {selected.refundReference})</span>}
          </div>
          {selected.adminNote && <p className="return-admin-note">Ghi chú nội bộ: {selected.adminNote}</p>}
          <ol className="return-history">
            {(selected.history || []).map((entry, index) => (
              <li key={`${entry.status}-${index}`}>{formatDate(entry.at, true)} · {specialOrderStatusLabel(entry.status)}{entry.note ? ` · ${entry.note}` : ''}</li>
            ))}
          </ol>

          {quoting && (
            <form className="special-order-admin-block" onSubmit={sendQuote}>
              <h3>{selected.status === 'quoted' ? 'Cập nhật báo giá' : 'Báo giá cho khách'}</h3>
              <div className="form-grid">
                <label className="form-field"><span>Giá máy (đ) *</span><input type="number" min="1000" step="1000" required value={forms.quote.price} onChange={(event) => setQuote('price', event.target.value)} /></label>
                <label className="form-field"><span>Phí giao (đ)</span><input type="number" min="0" step="1000" placeholder="Để trống: tính như đơn thường" value={forms.quote.shippingFee} onChange={(event) => setQuote('shippingFee', event.target.value)} /></label>
                <label className="form-field"><span>Số ngày dự kiến có máy</span><input type="number" min="0" max="90" value={forms.quote.estimatedDays} onChange={(event) => setQuote('estimatedDays', event.target.value)} /></label>
                <label className="form-field"><span>Tiền cọc ({depositPercent}%)</span><input readOnly value={previewDeposit ? formatCurrency(previewDeposit) : '—'} /></label>
                <label className="form-field full"><span>Ghi chú gửi khách</span><textarea rows="2" maxLength={1000} value={forms.quote.note} onChange={(event) => setQuote('note', event.target.value)} placeholder="Ví dụ: hàng chính hãng, bảo hành 12 tháng" /></label>
              </div>
              <button type="submit" className="btn btn-primary" disabled={saving}>{selected.status === 'quoted' ? 'Cập nhật báo giá' : 'Gửi báo giá'}</button>
            </form>
          )}

          {selected.status === 'quoted' && (
            <div className="special-order-admin-block">
              <h3>Xác nhận cọc thủ công</h3>
              <p className="return-admin-note">Dùng khi đã thấy tiền trong tài khoản mà hệ thống chưa tự xác nhận (chuyển sai nội dung, ngân hàng chưa báo).</p>
              <div className="special-order-inline">
                <input aria-label="Mã giao dịch ngân hàng" placeholder="Mã giao dịch ngân hàng" maxLength={150} value={forms.reference} onChange={(event) => setForm('reference', event.target.value)} />
                <button type="button" className="btn btn-outline-primary" disabled={saving || !forms.reference.trim()} onClick={() => run(() => specialOrderApi.confirmDeposit(selected.id, { reference: forms.reference.trim() }), () => 'đã xác nhận nhận cọc')}>
                  Đã nhận cọc
                </button>
              </div>
            </div>
          )}

          {(NEXT_ADMIN_STATUSES[selected.status] || []).length > 0 && (
            <div className="special-order-admin-block">
              <h3>Bước tiếp theo</h3>
              <label className="form-field"><span>Ghi chú gửi khách (không bắt buộc)</span><input maxLength={500} value={forms.note} onChange={(event) => setForm('note', event.target.value)} /></label>
              <div className="admin-modal-actions">
                {NEXT_ADMIN_STATUSES[selected.status].map((status) => (
                  <button key={status} type="button" className="btn btn-primary" disabled={saving} onClick={() => run(() => specialOrderApi.advance(selected.id, { status, note: forms.note.trim() }), (updated) => specialOrderStatusLabel(updated.status))}>
                    {ADVANCE_LABELS[status]}
                  </button>
                ))}
              </div>
            </div>
          )}

          {selected.depositStatus === 'refund_required' && (
            <div className="special-order-admin-block">
              <h3>Hoàn tiền cho khách</h3>
              <div className="special-order-inline">
                <input aria-label="Mã giao dịch chuyển tiền hoàn" placeholder="Mã giao dịch chuyển tiền hoàn" maxLength={150} value={forms.refundReference} onChange={(event) => setForm('refundReference', event.target.value)} />
                <button type="button" className="btn btn-outline-primary" disabled={saving || !selected.refundAccount?.accountNumber || !forms.refundReference.trim()} onClick={() => run(() => specialOrderApi.markRefunded(selected.id, { reference: forms.refundReference.trim() }), () => 'đã ghi nhận hoàn cọc')}>
                  Đã hoàn cọc
                </button>
              </div>
              {!selected.refundAccount?.accountNumber && <p className="return-admin-note">Chờ khách nhập tài khoản nhận tiền trong trang Tài khoản.</p>}
            </div>
          )}

          {OPEN_SPECIAL_ORDER_STATUSES.includes(selected.status) && (
            <div className="special-order-admin-block">
              <h3>Hủy yêu cầu</h3>
              <label className="form-field"><span>Lý do (gửi cho khách) *</span><textarea rows="2" maxLength={500} value={forms.cancelReason} onChange={(event) => setForm('cancelReason', event.target.value)} placeholder="Ví dụ: Nhà cung cấp hết hàng" /></label>
              {ordered && (
                <fieldset className="special-order-outcome">
                  <legend>Tiền cọc {formatCurrency(selected.paidAmount)}</legend>
                  <label><input type="radio" name="deposit-outcome" checked={forms.depositOutcome === 'refund'} onChange={() => setForm('depositOutcome', 'refund')} /> Hoàn cọc (lỗi do cửa hàng, không nhập được máy)</label>
                  <label><input type="radio" name="deposit-outcome" checked={forms.depositOutcome === 'forfeit'} onChange={() => setForm('depositOutcome', 'forfeit')} /> Không hoàn cọc (khách bỏ, không nhận máy)</label>
                </fieldset>
              )}
              {!ordered && selected.paidAmount > 0 && <p className="return-admin-note">Cửa hàng chưa đặt máy nên khách được hoàn toàn bộ {formatCurrency(selected.paidAmount)}.</p>}
              <button
                type="button"
                className="btn btn-outline-danger"
                disabled={saving || !forms.cancelReason.trim() || (ordered && !forms.depositOutcome)}
                onClick={() => run(() => specialOrderApi.adminCancel(selected.id, {
                  reason: forms.cancelReason.trim(),
                  ...(ordered ? { depositOutcome: forms.depositOutcome } : {}),
                }), () => 'đã hủy yêu cầu')}
              >
                Hủy yêu cầu
              </button>
            </div>
          )}
        </AccessibleDialog>
      )}
    </>
  );
}
