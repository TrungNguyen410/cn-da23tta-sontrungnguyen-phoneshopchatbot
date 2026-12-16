import { USE_MOCK } from '../utils/constants';
import { mockDb } from '../mock/mockDb';
import axiosClient from './axiosClient';

// "Đặt hàng theo yêu cầu": phones the shop does not sell, ordered in for one customer after a deposit.
export const specialOrderApi = {
  create: (payload) => (USE_MOCK ? mockDb.createSpecialOrder(payload) : axiosClient.post('/special-orders', payload)),
  mine: () => (USE_MOCK ? mockDb.mySpecialOrders() : axiosClient.get('/special-orders/mine')),
  getMine: (id) => (USE_MOCK ? mockDb.mySpecialOrder(id) : axiosClient.get(`/special-orders/${id}`)),
  cancel: (id, payload = {}) => (USE_MOCK
    ? mockDb.cancelMySpecialOrder(id, payload)
    : axiosClient.put(`/special-orders/${id}/cancel`, payload)),
  setRefundAccount: (id, account) => (USE_MOCK
    ? mockDb.setSpecialOrderRefundAccount(id, account)
    : axiosClient.put(`/special-orders/${id}/refund-account`, account)),

  adminList: (status = '') => (USE_MOCK
    ? mockDb.adminSpecialOrders(status)
    : axiosClient.get('/admin/special-orders', { params: status ? { status } : {} })),
  quote: (id, payload) => (USE_MOCK
    ? mockDb.quoteSpecialOrder(id, payload)
    : axiosClient.put(`/admin/special-orders/${id}/quote`, payload)),
  advance: (id, payload) => (USE_MOCK
    ? mockDb.advanceSpecialOrder(id, payload)
    : axiosClient.put(`/admin/special-orders/${id}/status`, payload)),
  adminCancel: (id, payload) => (USE_MOCK
    ? mockDb.cancelSpecialOrderByAdmin(id, payload)
    : axiosClient.put(`/admin/special-orders/${id}/cancel`, payload)),
  confirmDeposit: (id, payload) => (USE_MOCK
    ? mockDb.confirmSpecialOrderDeposit(id, payload)
    : axiosClient.put(`/admin/special-orders/${id}/deposit`, payload)),
  markRefunded: (id, payload) => (USE_MOCK
    ? mockDb.markSpecialOrderRefunded(id, payload)
    : axiosClient.put(`/admin/special-orders/${id}/refunded`, payload)),
};
