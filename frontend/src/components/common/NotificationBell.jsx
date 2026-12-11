import { useEffect, useRef, useState } from 'react';
import { FiBell } from 'react-icons/fi';
import { Link, useNavigate } from 'react-router-dom';
import { useNotifications } from '../../hooks/useNotifications';
import NotificationList from './NotificationList';

const SHOWN_IN_PANEL = 6;

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef(null);
  const navigate = useNavigate();
  const { items, unread, markRead, markAllRead } = useNotifications(true);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const openNotification = async (item) => {
    setOpen(false);
    if (!item.readAt) {
      try {
        await markRead(item.id);
      } catch {
        // The link still opens; the notice stays unread until the next try.
      }
    }
    if (item.link) navigate(item.link);
  };

  return (
    <div className="notification-bell" ref={wrapperRef}>
      <button
        type="button"
        className="header-action"
        aria-label={unread ? `Thông báo, ${unread} chưa đọc` : 'Thông báo'}
        aria-expanded={open}
        aria-controls="notification-panel"
        title="Thông báo"
        onClick={() => setOpen((current) => !current)}
      >
        <FiBell />
        {unread > 0 && <b>{unread > 99 ? '99+' : unread}</b>}
      </button>
      {open && (
        <div className="notification-panel" id="notification-panel" role="dialog" aria-label="Thông báo">
          <div className="notification-panel-head">
            <strong>Thông báo</strong>
            {unread > 0 && (
              <button type="button" onClick={() => markAllRead().catch(() => {})}>Đánh dấu đã đọc tất cả</button>
            )}
          </div>
          <NotificationList items={items.slice(0, SHOWN_IN_PANEL)} onOpen={openNotification} />
          <Link className="notification-panel-all" to="/account?tab=notifications" onClick={() => setOpen(false)}>
            Xem tất cả thông báo
          </Link>
        </div>
      )}
    </div>
  );
}
