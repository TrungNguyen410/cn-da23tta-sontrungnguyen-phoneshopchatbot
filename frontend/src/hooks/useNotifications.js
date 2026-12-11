import { useCallback, useEffect, useState } from 'react';
import {
  NOTIFICATIONS_UPDATED_EVENT,
  announceNotificationsUpdated,
  notificationApi,
} from '../api/notificationApi';

const POLL_INTERVAL_MS = 60 * 1000;
const EMPTY = { items: [], unread: 0, loaded: false };

// The signed-in customer's notifications, refreshed every minute, when the tab regains focus
// and whenever another part of the page marks some as read.
export function useNotifications(enabled) {
  const [state, setState] = useState(EMPTY);

  const refresh = useCallback(() => {
    if (!enabled) return Promise.resolve();
    return notificationApi.list()
      .then((data) => setState({ items: data?.items || [], unread: Number(data?.unread || 0), loaded: true }))
      .catch(() => setState((current) => ({ ...current, loaded: true })));
  }, [enabled]);

  useEffect(() => {
    if (!enabled) return undefined;
    refresh();
    const timer = setInterval(refresh, POLL_INTERVAL_MS);
    const onUpdate = () => refresh();
    window.addEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdate);
    window.addEventListener('focus', onUpdate);
    return () => {
      clearInterval(timer);
      window.removeEventListener(NOTIFICATIONS_UPDATED_EVENT, onUpdate);
      window.removeEventListener('focus', onUpdate);
    };
  }, [enabled, refresh]);

  const markRead = useCallback(async (id) => {
    await notificationApi.markRead(id);
    announceNotificationsUpdated();
  }, []);

  const markAllRead = useCallback(async () => {
    await notificationApi.markAllRead();
    announceNotificationsUpdated();
  }, []);

  return { ...(enabled ? state : EMPTY), refresh, markRead, markAllRead };
}
