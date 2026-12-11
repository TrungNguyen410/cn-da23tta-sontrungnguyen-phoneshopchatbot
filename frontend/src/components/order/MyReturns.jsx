import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { returnApi } from '../../api/returnApi';
import Loading from '../common/Loading';
import { formatCurrency, formatDate } from '../../utils/formatCurrency';
import { RETURN_STATUS, returnReasonLabel, returnTypeLabel } from '../../utils/returnPolicy';

// The "Đổi trả" tab of the account page: the customer's return/exchange requests.
export default function MyReturns({ refreshKey = 0 }) {
  const [requests, setRequests] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);

  const load = useCallback(() => returnApi.mine()
    .then((data) => setRequests(Array.isArray(data) ? data : []))
    .catch((error) => {
      setRequests([]);
      toast.error(error.friendlyMessage || error.message);
    }), []);

  useEffect(() => { load(); }, [load, refreshKey]);

  const cancel = async (request) => {
    setCancellingId(request.id);
    try {
      await returnApi.cancel(request.id);
      toast.success(`Đã huỷ yêu cầu ${request.code}`);
      await load();
    } catch (error) {
      toast.error(error.friendlyMessage || error.message);
    } finally {
      setCancellingId(null);
    }
  };

  if (!requests) return <Loading />;
  if (!requests.length) {
    return <p className="dashboard-empty">Bạn chưa có yêu cầu đổi trả nào. Với đơn đã giao, bấm "Đổi trả" trong mục Đơn hàng của tôi để gửi yêu cầu.</p>;
  }

  return (
    <div className="return-list">
      {requests.map((request) => {
        const status = RETURN_STATUS[request.status] || { label: request.status, tone: 'muted' };
        return (
          <article className="return-card" key={request.id}>
            <header>
              <div><strong>{request.code}</strong><small>Đơn {request.orderNumber} · {formatDate(request.createdAt, true)}</small></div>
              <span className={`return-status is-${status.tone}`}>{status.label}</span>
            </header>
            <p><b>{returnTypeLabel(request.type)}</b> · {returnReasonLabel(request.reason)}</p>
            <ul>
              {request.items.map((item) => (
                <li key={item.itemIndex}>{item.name}{item.variantLabel ? ` (${item.variantLabel})` : ''} × {item.quantity}</li>
              ))}
            </ul>
            {request.type === 'return' && (
              <p className="return-money">Phí {formatCurrency(request.fee)} · Hoàn {formatCurrency(request.refundAmount)}</p>
            )}
            {request.adminNote && <p className="return-admin-note">Cửa hàng: {request.adminNote}</p>}
            {request.status === 'requested' && (
              <button type="button" className="btn btn-light btn-sm" disabled={cancellingId === request.id} onClick={() => cancel(request)}>
                {cancellingId === request.id ? 'Đang huỷ…' : 'Huỷ yêu cầu'}
              </button>
            )}
          </article>
        );
      })}
    </div>
  );
}
