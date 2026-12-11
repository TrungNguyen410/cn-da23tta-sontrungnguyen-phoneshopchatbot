import { useCallback, useEffect, useState } from 'react';
import { FiEye } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { returnApi } from '../../api/returnApi';
import DataTable from '../../components/admin/DataTable';
import AccessibleDialog from '../../components/common/AccessibleDialog';
import Loading from '../../components/common/Loading';
import { formatCurrency, formatDate } from '../../utils/formatCurrency';
import {
  RETURN_STATUS,
  nextReturnStatuses,
  returnReasonLabel,
  returnStatusLabel,
  returnTypeLabel,
} from '../../utils/returnPolicy';

const ACTION_LABELS = {
  approved: 'Duyệt yêu cầu',
  rejected: 'Từ chối',
  received: 'Đã nhận máy',
  refunded: 'Đã hoàn tiền',
  exchanged: 'Đã giao máy mới',
};

const StatusBadge = ({ status }) => {
  const info = RETURN_STATUS[status] || { label: status, tone: 'muted' };
  return <span className={`return-status is-${info.tone}`}>{info.label}</span>;
};

export default function ReturnManagement() {
  const [requests, setRequests] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => returnApi.adminList(statusFilter)
    .then((data) => setRequests(Array.isArray(data) ? data : []))
    .catch((error) => {
      setRequests([]);
      toast.error(error.friendlyMessage || error.message);
    }), [statusFilter]);

  useEffect(() => { load(); }, [load]);

  const open = (request) => {
    setSelected(request);
    setNote(request.adminNote || '');
  };

  const move = async (status) => {
    if (saving) return;
    setSaving(true);
    try {
      const updated = await returnApi.adminUpdate(selected.id, { status, adminNote: note.trim() });
      toast.success(`${updated.code}: ${returnStatusLabel(updated.status)}`);
      setSelected(updated);
      await load();
    } catch (error) {
      toast.error(error.friendlyMessage || error.message);
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'code', label: 'Mã yêu cầu', render: (row) => <strong>{row.code}</strong> },
    { key: 'orderNumber', label: 'Đơn hàng' },
    { key: 'type', label: 'Hình thức', render: (row) => returnTypeLabel(row.type) },
    { key: 'reason', label: 'Lý do', render: (row) => returnReasonLabel(row.reason) },
    { key: 'refundAmount', label: 'Hoàn tiền', render: (row) => (row.type === 'return' ? formatCurrency(row.refundAmount) : '—') },
    { key: 'createdAt', label: 'Ngày gửi', render: (row) => formatDate(row.createdAt, true) },
    { key: 'status', label: 'Trạng thái', render: (row) => <StatusBadge status={row.status} /> },
    { key: 'actions', label: '', render: (row) => <button type="button" className="table-action" onClick={() => open(row)}><FiEye /> Xử lý</button> },
  ];

  return (
    <>
      <div className="admin-page-toolbar">
        <select className="form-select admin-filter" aria-label="Lọc theo trạng thái" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="">Tất cả trạng thái</option>
          {Object.entries(RETURN_STATUS).map(([value, info]) => <option key={value} value={value}>{info.label}</option>)}
        </select>
      </div>
      <div className="admin-table-card">
        <div className="admin-table-title">
          <div><h2>Yêu cầu đổi trả</h2><span>Đổi máy lỗi trong 30 ngày, trả hàng trong 7 ngày (phí 10%), tính từ ngày giao</span></div>
        </div>
        {requests ? <DataTable columns={columns} rows={requests} emptyTitle="Chưa có yêu cầu đổi trả" /> : <Loading />}
      </div>

      {selected && (
        <AccessibleDialog open title={`Yêu cầu ${selected.code}`} className="return-admin-modal" onClose={() => setSelected(null)}>
          <button type="button" className="icon-button modal-close" aria-label="Đóng" onClick={() => setSelected(null)}>×</button>
          <h2>Yêu cầu {selected.code} <StatusBadge status={selected.status} /></h2>
          <p><b>{returnTypeLabel(selected.type)}</b> · {returnReasonLabel(selected.reason)} · Đơn {selected.orderNumber}</p>
          <p className="return-description">{selected.description}</p>
          {selected.items.map((item) => (
            <div className="modal-order-item" key={item.itemIndex}>
              <img src={item.image} alt="" />
              <span><strong>{item.name}</strong><small>{item.variantLabel ? `${item.variantLabel} · ` : ''}{formatCurrency(item.price)} × {item.quantity}</small></span>
              <b>{formatCurrency(item.price * item.quantity)}</b>
            </div>
          ))}
          {selected.type === 'return' && (
            <div className="return-summary">
              <span>Phí trả hàng: <strong>{formatCurrency(selected.fee)}</strong></span>
              <span>Số tiền hoàn: <strong>{formatCurrency(selected.refundAmount)}</strong></span>
              <span>Tài khoản: <strong>{selected.refundAccount?.bankName} · {selected.refundAccount?.accountNumber} · {selected.refundAccount?.accountName}</strong></span>
            </div>
          )}
          <ol className="return-history">
            {(selected.history || []).map((entry, index) => (
              <li key={`${entry.status}-${index}`}>{formatDate(entry.at, true)} · {returnStatusLabel(entry.status)}{entry.note ? ` · ${entry.note}` : ''}</li>
            ))}
          </ol>
          {nextReturnStatuses(selected).length > 0 && (
            <>
              <label className="form-field">
                <span>Ghi chú gửi khách (bắt buộc khi từ chối)</span>
                <textarea rows="2" maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} />
              </label>
              <div className="admin-modal-actions">
                {nextReturnStatuses(selected).map((status) => (
                  <button
                    key={status}
                    type="button"
                    className={`btn ${status === 'rejected' ? 'btn-outline-danger' : 'btn-primary'}`}
                    disabled={saving}
                    onClick={() => move(status)}
                  >
                    {ACTION_LABELS[status]}
                  </button>
                ))}
              </div>
            </>
          )}
        </AccessibleDialog>
      )}
    </>
  );
}
