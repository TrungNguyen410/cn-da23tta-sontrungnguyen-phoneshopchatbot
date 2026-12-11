import { USE_MOCK } from '../utils/constants';
import { mockDb } from '../mock/mockDb';
import axiosClient from './axiosClient';

// "Báo tôi khi có hàng": signed-in customers are told in the notification bell (and by e-mail),
// guests by the e-mail they enter.
export const stockAlertApi = {
  subscribe: (payload) => (USE_MOCK ? mockDb.subscribeStockAlert(payload) : axiosClient.post('/stock-alerts', payload)),
  adminSummary: () => (USE_MOCK ? mockDb.stockAlertSummary() : axiosClient.get('/admin/stock-alerts')),
};
