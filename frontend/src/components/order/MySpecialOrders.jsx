import { useCallback, useEffect, useState } from 'react';
import { FiClock, FiCreditCard, FiLoader, FiSend } from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { toast } from 'react-toastify';
import { paymentApi } from '../../api/paymentApi';
import { specialOrderApi } from '../../api/specialOrderApi';
import ConfirmModal from '../common/ConfirmModal';
import Loading from '../common/Loading';
import { buildVietQrUrl } from '../common/BankTransferPanel';
import { formatCurrency, formatDate } from '../../utils/formatCurrency';
import {
  SPECIAL_ORDER_PATH,
  SPECIAL_ORDER_STATUS,
  cancelOutcome,
  customerMayCancel,
  specialOrderStatusLabel,
} from '../../utils/specialOrder';

const POLL_INTERVAL_MS = 5000;
const EMPTY_ACCOUNT = { bankName: '', accountNumber: '', accountName: '' };

const StatusBadge = ({ status }) => {
  const info = SPECIAL_ORDER_STATUS[status] || { label: status, tone: 'muted' };
  return <span className={`return-status is-${info.tone}`}>{info.label}</span>;
};

// Where the customer enters the bank account the shop refunds the deposit to.
function RefundAccountForm({ request, onSaved }) {
  const [account, setAccount] = useState(() => ({ ...EMPTY_ACCOUNT, ...(request.refundAccount || {}) }));
  const [saving, setSaving] = useState(false);
  const save = async (event) => {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      onSaved(await specialOrderApi.setRefundAccount(request.id, account));
      toast.success('Đã lưu tài khoản nhận tiền hoàn');
    } catch (error) {
      toast.error(error.friendlyMessage || error.message);
    } finally {
      setSaving(false);
    }
  };
  return (
    <form className="special-order-refund-form" onSubmit={save}>
      <p>
        Cửa hàng sẽ hoàn <b>{formatCurrency(request.refundAmount)}</b>.
        {request.refundAccount?.accountNumber ? ' Bạn có thể sửa tài khoản nếu nhập nhầm.' : ' Vui lòng nhập tài khoản nhận tiền:'}
      </p>
      <div className="return-bank">
        <input required aria-label="Ngân hàng" placeholder="Ngân hàng" maxLength={100} value={account.bankName} onChange={(event) => setAccount({ ...account, bankName: event.target.value })} />
        <input required aria-label="Số tài khoản" placeholder="Số tài khoản" inputMode="numeric" pattern="\d{6,20}" value={account.accountNumber} onChange={(event) => setAccount({ ...account, accountNumber: event.target.value.replace(/\D/g, '') })} />
        <input required aria-label="Tên chủ tài khoản" placeholder="Tên chủ tài khoản" maxLength={100} value={account.accountName} onChange={(event) => setAccount({ ...account, accountName: event.target.value })} />
      </div>
      <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>{saving ? 'Đang lưu…' : 'Lưu tài khoản'}</button>
    </form>
  );
}

// The QR code for the deposit, with the request code as the transfer content (SePay matches it).
function DepositPanel({ request, bank }) {
  if (!bank?.display) {
    return <p className="special-order-hint"><FiCreditCard /> Vui lòng liên hệ hotline để nhận thông tin chuyển khoản cọc {formatCurrency(request.depositDue)}.</p>;
  }
  const { display } = bank;
  return (
    <div className="special-order-deposit">
      <img src={buildVietQrUrl(display, request.depositDue, request.code)} alt={`Mã QR chuyển khoản cọc ${request.code}`} />
      <div className="bank-transfer-info">
        <span>Quét QR hoặc chuyển khoản thủ công</span>
        <h3>{display.bankName}</h3>
        <div><small>Số tài khoản</small><strong>{display.accountNumber}</strong></div>
        <div><small>Chủ tài khoản</small><strong>{display.accountName}</strong></div>
        <div><small>Số tiền cọc</small><strong>{formatCurrency(request.depositDue)}</strong></div>
        <div><small>Nội dung chuyển khoản</small><strong>{request.code}</strong></div>
      </div>
      <p className="special-order-hint">
        {bank.autoConfirm
          ? <><FiLoader className="spin" /> Hệ thống tự xác nhận vài giây sau khi nhận được tiền, vui lòng giữ đúng nội dung chuyển khoản.</>
          : 'Vui lòng ghi đúng nội dung chuyển khoản. Cửa hàng sẽ đối soát và xác nhận tiền cọc.'}
      </p>
    </div>
  );
}

// The "Đặt hàng theo yêu cầu" tab of the account page.
export default function MySpecialOrders() {
  const [requests, setRequests] = useState(null);
  const [bank, setBank] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => specialOrderApi.mine()
    .then((data) => setRequests(Array.isArray(data) ? data : []))
    .catch((error) => {
      setRequests((current) => current || []);
      toast.error(error.friendlyMessage || error.message);
    }), []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    let active = true;
    paymentApi.getConfig()
      .then((config) => { if (active) setBank(config.providers?.bank?.enabled ? config.providers.bank : null); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  // While a deposit is awaited, the page checks for the bank's confirmation every few seconds.
  const waitingDeposit = Boolean(bank?.autoConfirm) && (requests || []).some((request) => request.status === 'quoted');
  useEffect(() => {
    if (!waitingDeposit) return undefined;
    const timer = setInterval(() => {
      specialOrderApi.mine()
        .then((data) => { if (Array.isArray(data)) setRequests(data); })
        .catch(() => {});
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [waitingDeposit]);

  const replace = (updated) => setRequests((current) => current.map((item) => (item.id === updated.id ? updated : item)));

  const confirmCancel = async () => {
    if (busy || !cancelling) return;
    setBusy(true);
    try {
      const updated = await specialOrderApi.cancel(cancelling.id, {
        reason: 'Khách hủy yêu cầu',
        acceptForfeit: cancelOutcome(cancelling, 'customer').keptAmount > 0,
      });
      replace(updated);
      toast.success(`Đã hủy yêu cầu ${updated.code}`);
      setCancelling(null);
    } catch (error) {
      toast.error(error.friendlyMessage || error.message);
      await load();
      setCancelling(null);
    } finally {
      setBusy(false);
    }
  };

  const cancelMessage = (request) => {
    if (!request) return '';
    const outcome = cancelOutcome(request, 'customer');
    if (outcome.keptAmount > 0) {
      return `Cửa hàng đã đặt ${request.productName} với nhà cung cấp. Nếu hủy, bạn sẽ KHÔNG được hoàn ${formatCurrency(outcome.keptAmount)} tiền cọc theo chính sách. Bạn vẫn muốn hủy?`;
    }
    if (outcome.refundAmount > 0) return `Bạn sẽ được hoàn ${formatCurrency(outcome.refundAmount)} đã chuyển. Hủy yêu cầu ${request.code}?`;
    return `Hủy yêu cầu đặt ${request.productName} (${request.code})?`;
  };

  if (!requests) return <Loading />;
  if (!requests.length) {
    return (
      <p className="dashboard-empty">
        Bạn chưa có yêu cầu đặt hàng nào. Khi trợ lý AI báo cửa hàng chưa có máy bạn cần, bấm "Gửi yêu cầu đặt hàng"
        hoặc <Link to={SPECIAL_ORDER_PATH}>gửi yêu cầu tại đây</Link>.
      </p>
    );
  }

  return (
    <div className="return-list">
      {requests.map((request) => (
        <article className="return-card special-order-card" key={request.id}>
          <header>
            <div><strong>{request.code}</strong><small>Gửi lúc {formatDate(request.createdAt, true)}</small></div>
            <StatusBadge status={request.status} />
          </header>
          <p><b>{request.productName}</b>{request.variantNote ? ` · ${request.variantNote}` : ''}</p>
          {request.quote && (
            <dl className="special-order-money">
              <div><dt>Giá máy</dt><dd>{formatCurrency(request.quote.price)}</dd></div>
              <div><dt>Phí giao</dt><dd>{request.quote.shippingFee ? formatCurrency(request.quote.shippingFee) : 'Miễn phí'}</dd></div>
              <div><dt>Tiền cọc ({request.quote.depositPercent}%)</dt><dd>{formatCurrency(request.quote.depositAmount)}</dd></div>
              {request.paidAmount > 0 && <div><dt>Đã chuyển</dt><dd>{formatCurrency(request.paidAmount)}</dd></div>}
              {request.status !== 'cancelled' && <div><dt>Trả khi nhận máy</dt><dd>{formatCurrency(request.remainingAmount)}</dd></div>}
              {request.quote.estimatedDays > 0 && <div><dt>Dự kiến có máy</dt><dd>{request.quote.estimatedDays} ngày sau khi cọc</dd></div>}
            </dl>
          )}
          {request.quote?.note && <p className="return-admin-note">Cửa hàng: {request.quote.note}</p>}
          {request.status === 'requested' && <p className="special-order-hint"><FiClock /> Cửa hàng đang tìm nguồn hàng và sẽ báo giá cho bạn.</p>}
          {request.status === 'quoted' && (
            <>
              <p className="special-order-hint">
                <FiClock /> Chuyển khoản cọc <b>{formatCurrency(request.depositDue)}</b> trước <b>{formatDate(request.quote.expiresAt, true)}</b>; quá hạn yêu cầu tự hủy.
              </p>
              <DepositPanel request={request} bank={bank} />
            </>
          )}
          {request.status === 'cancelled' && request.cancelReason && <p className="return-admin-note">Lý do hủy: {request.cancelReason}</p>}
          {request.depositStatus === 'refund_required' && <RefundAccountForm request={request} onSaved={replace} />}
          {request.depositStatus === 'refunded' && (
            <p className="return-money">Đã hoàn {formatCurrency(request.refundAmount)} (mã giao dịch {request.refundReference}).</p>
          )}
          {request.depositStatus === 'forfeited' && <p className="return-money">Khoản cọc không được hoàn theo chính sách.</p>}
          <details className="special-order-history">
            <summary>Lịch sử xử lý</summary>
            <ol className="return-history">
              {(request.history || []).map((entry, index) => (
                <li key={`${entry.status}-${index}`}>{formatDate(entry.at, true)} · {specialOrderStatusLabel(entry.status)}{entry.note ? ` · ${entry.note}` : ''}</li>
              ))}
            </ol>
          </details>
          {customerMayCancel(request) && (
            <button type="button" className="btn btn-light btn-sm" onClick={() => setCancelling(request)}>Hủy yêu cầu</button>
          )}
        </article>
      ))}
      <Link className="btn btn-outline-primary btn-sm special-order-new" to={SPECIAL_ORDER_PATH}><FiSend /> Gửi yêu cầu mới</Link>
      <ConfirmModal
        open={Boolean(cancelling)}
        title="Hủy yêu cầu đặt hàng"
        message={cancelMessage(cancelling)}
        confirmText="Hủy yêu cầu"
        cancelText="Không"
        busy={busy}
        onConfirm={confirmCancel}
        onCancel={() => setCancelling(null)}
      />
    </div>
  );
}
