import { FiBell } from 'react-icons/fi';
import { formatDate } from '../../utils/formatCurrency';

// Notifications as a list of buttons; unread ones are highlighted. Shared by the header bell
// and the "Thông báo" tab of the account page.
export default function NotificationList({ items, onOpen, emptyText = 'Bạn chưa có thông báo nào.' }) {
  if (!items.length) {
    return <p className="notification-empty"><FiBell /> {emptyText}</p>;
  }
  return (
    <ul className="notification-list">
      {items.map((item) => (
        <li key={item.id}>
          <button
            type="button"
            className={`notification-item${item.readAt ? '' : ' unread'}`}
            onClick={() => onOpen(item)}
          >
            <strong>{item.title}</strong>
            <span>{item.message}</span>
            <small>
              {formatDate(item.createdAt, true)}
              {!item.readAt && <em className="notification-dot">Chưa đọc</em>}
            </small>
          </button>
        </li>
      ))}
    </ul>
  );
}
