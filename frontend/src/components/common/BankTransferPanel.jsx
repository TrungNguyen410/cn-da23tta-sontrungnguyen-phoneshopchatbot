import { useEffect, useState } from 'react';
import { FiCheckCircle, FiClock, FiCreditCard, FiLoader, FiXCircle } from 'react-icons/fi';
import { orderApi } from '../../api/orderApi';
import { paymentApi } from '../../api/paymentApi';
import { formatCurrency } from '../../utils/formatCurrency';

const POLL_INTERVAL_MS = 5000;
const DEFAULT_TIMEOUT_MINUTES = 15;

export const buildVietQrUrl = (display, amount, content) => {
  const params = new URLSearchParams({
    amount: String(amount),
    addInfo: content,
    accountName: display.accountName || '',
  });
  return `https://img.vietqr.io/image/${display.bankBin}-${display.accountNumber}-compact2.png?${params.toString()}`;
};

// "mm:ss" left until the payment deadline.
export const formatRemaining = (ms) => {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
};

const formatClock = (time) => new Date(time).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });

export default function BankTransferPanel({ order, onPaid, onChange }) {
  const [bank, setBank] = useState(null);
  const [paymentStatus, setPaymentStatus] = useState(order.paymentStatus || 'pending');
  const [orderStatus, setOrderStatus] = useState(order.status || 'pending');
  const [cancelReason, setCancelReason] = useState(order.cancelReason || '');
  const [now, setNow] = useState(() => Date.now());
  const dueAt = order.paymentDueAt ? new Date(order.paymentDueAt).getTime() : null;

  useEffect(() => {
    let active = true;
    paymentApi.getConfig()
      .then((config) => {
        if (active) setBank(config.providers?.bank?.enabled ? config.providers.bank : null);
      })
      .catch(() => {
        if (active) setBank(null);
      });
    return () => { active = false; };
  }, []);

  const cancelled = orderStatus === 'cancelled';
  const waiting = !cancelled && (paymentStatus === 'pending' || paymentStatus === 'failed');
  const counting = waiting && dueAt !== null;

  useEffect(() => {
    if (!counting) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [counting]);

  useEffect(() => {
    if (!bank?.autoConfirm || !waiting) return undefined;
    const timer = setInterval(() => {
      orderApi.getById(order.id)
        .then((latest) => {
          if (!latest) return;
          const paymentChanged = Boolean(latest.paymentStatus) && latest.paymentStatus !== paymentStatus;
          const statusChanged = Boolean(latest.status) && latest.status !== orderStatus;
          if (!paymentChanged && !statusChanged) return;
          if (paymentChanged) setPaymentStatus(latest.paymentStatus);
          if (statusChanged) setOrderStatus(latest.status);
          setCancelReason(latest.cancelReason || '');
          onChange?.(latest);
          if (latest.paymentStatus === 'paid' && latest.status !== 'cancelled') onPaid?.(latest);
        })
        .catch(() => {});
    }, POLL_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [bank?.autoConfirm, onChange, onPaid, order.id, orderStatus, paymentStatus, waiting]);

  if (!bank?.display) return null;

  if (cancelled) {
    const timeoutMinutes = bank.timeoutMinutes || DEFAULT_TIMEOUT_MINUTES;
    const refunding = ['refund_required', 'refunded'].includes(paymentStatus);
    return (
      <section className="panel checkout-section bank-transfer-section bank-transfer-cancelled" role="status">
        <h2><FiXCircle /> Đơn hàng đã hủy</h2>
        <p className="bank-transfer-note">
          {cancelReason === 'payment_timeout' ? (
            <>Quá {timeoutMinutes} phút chưa nhận được thanh toán nên đơn <strong>{order.orderNumber}</strong> đã tự hủy và sản phẩm đã được trả lại kho. Bạn có thể đặt lại đơn mới.</>
          ) : (
            <>Đơn <strong>{order.orderNumber}</strong> đã hủy nên bạn không cần chuyển khoản nữa.</>
          )}
          {' '}
          {refunding
            ? 'Khoản tiền bạn đã chuyển sẽ được PhoneShopAI hoàn lại.'
            : 'Nếu bạn đã lỡ chuyển khoản, PhoneShopAI sẽ hoàn lại tiền cho bạn.'}
        </p>
      </section>
    );
  }

  if (paymentStatus === 'paid') {
    return (
      <section className="panel checkout-section bank-transfer-section bank-transfer-paid" role="status">
        <h2><FiCheckCircle /> Đã nhận thanh toán</h2>
        <p className="bank-transfer-note">
          PhoneShopAI đã nhận {formatCurrency(order.total)} cho đơn <strong>{order.orderNumber}</strong>.
          Đơn hàng đã được xác nhận tự động.
        </p>
      </section>
    );
  }

  const remainingMs = dueAt === null ? null : dueAt - now;
  if (remainingMs !== null && remainingMs <= 0) {
    return (
      <section className="panel checkout-section bank-transfer-section bank-transfer-cancelled" role="status">
        <h2><FiClock /> Đã quá hạn thanh toán</h2>
        <p className="bank-transfer-note">
          Đơn <strong>{order.orderNumber}</strong> chưa nhận được thanh toán đúng hạn nên đang được hủy tự động.
          Vui lòng không chuyển khoản cho đơn này. Nếu bạn đã chuyển, PhoneShopAI sẽ đối soát và hoàn lại tiền.
        </p>
      </section>
    );
  }

  const { display } = bank;
  return (
    <section className="panel checkout-section bank-transfer-section">
      <h2><FiCreditCard /> Thanh toán chuyển khoản</h2>
      {remainingMs !== null && (
        <p className="bank-transfer-deadline">
          <FiClock /> Vui lòng chuyển khoản trước <strong>{formatClock(dueAt)}</strong>
          {' '}(còn <strong>{formatRemaining(remainingMs)}</strong>). Quá hạn mà chưa nhận đủ tiền, đơn sẽ tự hủy.
        </p>
      )}
      <div className="bank-transfer-grid">
        <div className="bank-qr-card">
          <img src={buildVietQrUrl(display, order.total, order.orderNumber)} alt="Mã QR chuyển khoản PhoneShopAI" />
        </div>
        <div className="bank-transfer-info">
          <span>Quét QR hoặc chuyển khoản thủ công</span>
          <h3>{display.bankName}</h3>
          <div><small>Số tài khoản</small><strong>{display.accountNumber}</strong></div>
          <div><small>Chủ tài khoản</small><strong>{display.accountName}</strong></div>
          <div><small>Số tiền</small><strong>{formatCurrency(order.total)}</strong></div>
          <div><small>Nội dung chuyển khoản</small><strong>{order.orderNumber}</strong></div>
        </div>
      </div>
      <p className="bank-transfer-note">
        {bank.autoConfirm ? (
          <><FiLoader className="spin" /> Đang chờ thanh toán. Hệ thống sẽ <strong>tự động xác nhận</strong> trong vài giây sau khi nhận được tiền — vui lòng giữ đúng nội dung chuyển khoản.</>
        ) : (
          <>Vui lòng ghi đúng nội dung chuyển khoản. Nhân viên PhoneShopAI sẽ đối soát và xác nhận thanh toán.</>
        )}
      </p>
    </section>
  );
}
