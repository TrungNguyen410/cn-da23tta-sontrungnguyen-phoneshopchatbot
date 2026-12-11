import { useCallback, useEffect, useState } from 'react';
import { FiEye } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { installmentApi } from '../../api/installmentApi';
import DataTable from '../../components/admin/DataTable';
import AccessibleDialog from '../../components/common/AccessibleDialog';
import Loading from '../../components/common/Loading';
import { formatCurrency, formatDate } from '../../utils/formatCurrency';
import { INSTALLMENT_STATUS } from '../../utils/installment';

const StatusBadge = ({ status }) => {
  const info = INSTALLMENT_STATUS[status] || { label: status, tone: 'muted' };
  return <span className={`return-status is-${info.tone}`}>{info.label}</span>;
};

// Call-back list for "Đăng ký tư vấn trả góp": staff phone the customer, then mark the request.
export default function InstallmentManagement() {
  const [requests, setRequests] = useState(null);
  const [statusFilter, setStatusFilter] = useState('');
  const [selected, setSelected] = useState(null);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const load = useCallback(() => installmentApi.adminList(statusFilter)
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

  const save = async (status) => {
    if (saving) return;
    setSaving(true);
    try {
      const updated = await installmentApi.adminUpdate(selected.id, { ...(status ? { status } : {}), adminNote: note.trim() });
      toast.success(`Đã cập nhật yêu cầu của ${updated.fullName}`);
      setSelected(updated);
      await load();
    } catch (error) {
      toast.error(error.friendlyMessage || error.message);
    } finally {
      setSaving(false);
    }
  };

  const columns = [
    { key: 'fullName', label: 'Khách hàng', render: (row) => <span>{row.fullName}<small className="table-subtext">{row.phone}</small></span> },
    { key: 'productName', label: 'Sản phẩm', render: (row) => <span>{row.productName}{row.variantLabel && <small className="table-subtext">{row.variantLabel}</small>}</span> },
    { key: 'plan', label: 'Gói mong muốn', render: (row) => `Trả trước ${row.downPaymentPercent}% · ${row.months} tháng` },
    { key: 'monthlyEstimate', label: 'Ước tính/tháng', render: (row) => formatCurrency(row.monthlyEstimate) },
    { key: 'createdAt', label: 'Ngày gửi', render: (row) => formatDate(row.createdAt, true) },
    { key: 'status', label: 'Trạng thái', render: (row) => <StatusBadge status={row.status} /> },
    { key: 'actions', label: '', render: (row) => <button type="button" className="table-action" onClick={() => open(row)}><FiEye /> Xử lý</button> },
  ];

  return (
    <>
      <div className="admin-page-toolbar">
        <select className="form-select admin-filter" aria-label="Lọc theo trạng thái" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
          <option value="">Tất cả trạng thái</option>
          {Object.entries(INSTALLMENT_STATUS).map(([value, info]) => <option key={value} value={value}>{info.label}</option>)}
        </select>
      </div>
      <div className="admin-table-card">
        <div className="admin-table-title">
          <div><h2>Đăng ký tư vấn trả góp</h2><span>Gọi lại cho khách và báo gói trả góp thực tế của công ty tài chính</span></div>
        </div>
        {requests ? <DataTable columns={columns} rows={requests} emptyTitle="Chưa có đăng ký tư vấn trả góp" /> : <Loading />}
      </div>

      {selected && (
        <AccessibleDialog open title={`Tư vấn trả góp: ${selected.fullName}`} className="return-admin-modal" onClose={() => setSelected(null)}>
          <button type="button" className="icon-button modal-close" aria-label="Đóng" onClick={() => setSelected(null)}>×</button>
          <h2>{selected.fullName} <StatusBadge status={selected.status} /></h2>
          <div className="admin-order-customer">
            <div><small>Liên hệ</small><strong>{selected.phone}</strong>{selected.email && <span>{selected.email}</span>}</div>
            <div><small>Sản phẩm</small><strong>{selected.productName}</strong>{selected.variantLabel && <span>{selected.variantLabel}</span>}</div>
            <div><small>Giá lúc đăng ký</small><strong>{formatCurrency(selected.price)}</strong></div>
            <div><small>Gói mong muốn</small><strong>Trả trước {selected.downPaymentPercent}% · {selected.months} tháng</strong><span>~{formatCurrency(selected.monthlyEstimate)}/tháng (chưa gồm lãi, phí)</span></div>
          </div>
          {selected.note && <p className="return-description">{selected.note}</p>}
          {selected.contactedAt && <p className="admin-page-note">Liên hệ lần đầu: {formatDate(selected.contactedAt, true)}</p>}
          <label className="form-field">
            <span>Ghi chú nội bộ</span>
            <textarea rows="3" maxLength={1000} value={note} onChange={(event) => setNote(event.target.value)} />
          </label>
          <div className="admin-modal-actions">
            <button type="button" className="btn btn-light" disabled={saving} onClick={() => save(null)}>Lưu ghi chú</button>
            {selected.status !== 'contacted' && <button type="button" className="btn btn-primary" disabled={saving} onClick={() => save('contacted')}>Đã liên hệ</button>}
            {selected.status !== 'closed' && <button type="button" className="btn btn-outline-danger" disabled={saving} onClick={() => save('closed')}>Đóng yêu cầu</button>}
          </div>
        </AccessibleDialog>
      )}
    </>
  );
}
