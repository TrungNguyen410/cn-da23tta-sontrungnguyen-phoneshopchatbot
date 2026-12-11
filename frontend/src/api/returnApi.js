import { USE_MOCK } from '../utils/constants';
import { mockDb } from '../mock/mockDb';
import axiosClient from './axiosClient';

export const returnApi = {
  mine: () => (USE_MOCK ? mockDb.myReturnRequests() : axiosClient.get('/returns/mine')),
  eligibility: (orderId) => (USE_MOCK ? mockDb.returnEligibility(orderId) : axiosClient.get(`/returns/eligibility/${orderId}`)),
  create: (payload) => (USE_MOCK ? mockDb.createReturnRequest(payload) : axiosClient.post('/returns', payload)),
  cancel: (id) => (USE_MOCK ? mockDb.cancelReturnRequest(id) : axiosClient.put(`/returns/${id}/cancel`)),
  adminList: (status = '') => (USE_MOCK
    ? mockDb.adminReturnRequests(status)
    : axiosClient.get('/admin/returns', { params: status ? { status } : {} })),
  adminUpdate: (id, payload) => (USE_MOCK
    ? mockDb.updateReturnRequest(id, payload)
    : axiosClient.put(`/admin/returns/${id}/status`, payload)),
};
