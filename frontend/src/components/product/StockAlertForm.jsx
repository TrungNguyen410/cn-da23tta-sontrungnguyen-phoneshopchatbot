import { useState } from 'react';
import { FiBell, FiCheck } from 'react-icons/fi';
import { stockAlertApi } from '../../api/stockAlertApi';
import { useAuth } from '../../hooks/useAuth';

// Shown instead of the buy buttons' purpose when an item (or the chosen version) is sold out.
export default function StockAlertForm({ itemType, itemId, variantId = null, label = '' }) {
  const { isAuthenticated, user } = useAuth();
  const [email, setEmail] = useState('');
  const [state, setState] = useState({ status: 'idle', message: '' });

  if (user?.role === 'admin') return null;

  const submit = async (event) => {
    event.preventDefault();
    if (state.status === 'saving') return;
    setState({ status: 'saving', message: '' });
    try {
      const result = await stockAlertApi.subscribe({
        itemType,
        itemId,
        ...(variantId ? { variantId } : {}),
        ...(isAuthenticated ? {} : { email: email.trim() }),
      });
      setState({
        status: 'done',
        message: result?.alreadySubscribed
          ? 'Bạn đã đăng ký trước đó. Chúng tôi sẽ báo ngay khi có hàng.'
          : isAuthenticated
            ? 'Đã đăng ký. Chúng tôi sẽ báo trong mục Thông báo (và email nếu tài khoản có email) khi có hàng.'
            : 'Đã đăng ký. Chúng tôi sẽ gửi email cho bạn khi có hàng.',
      });
    } catch (error) {
      setState({ status: 'error', message: error.friendlyMessage || error.response?.data?.message || error.message });
    }
  };

  if (state.status === 'done') {
    return <p className="stock-alert-done" role="status"><FiCheck aria-hidden="true" /> {state.message}</p>;
  }

  return (
    <form className="stock-alert-form" onSubmit={submit}>
      <p><FiBell aria-hidden="true" /> {label ? `${label} đang hết hàng.` : 'Sản phẩm đang hết hàng.'} Để lại thông tin, chúng tôi báo bạn khi có hàng.</p>
      <div className="stock-alert-row">
        {!isAuthenticated && (
          <input
            type="email"
            required
            aria-label="Email nhận thông báo"
            placeholder="Email của bạn"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
        )}
        <button type="submit" className="btn btn-outline-primary" disabled={state.status === 'saving'}>
          {state.status === 'saving' ? 'Đang gửi…' : 'Báo tôi khi có hàng'}
        </button>
      </div>
      {state.status === 'error' && <small className="stock-alert-error" role="alert">{state.message}</small>}
    </form>
  );
}
