import { USE_MOCK } from '../utils/constants';
import { mockDb } from '../mock/mockDb';
import axiosClient from './axiosClient';

export const NOTIFICATIONS_UPDATED_EVENT = 'notifications-updated';

// Lets the header bell refresh after the account page marks notifications as read.
export const announceNotificationsUpdated = () => {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(NOTIFICATIONS_UPDATED_EVENT));
};

export const notificationApi = {
  list: () => (USE_MOCK ? mockDb.notifications() : axiosClient.get('/notifications')),
  markRead: (id) => (USE_MOCK ? mockDb.markNotificationRead(id) : axiosClient.put(`/notifications/${id}/read`)),
  markAllRead: () => (USE_MOCK ? mockDb.markAllNotificationsRead() : axiosClient.put('/notifications/read-all')),
};
