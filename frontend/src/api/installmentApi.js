import { USE_MOCK } from '../utils/constants';
import { mockDb } from '../mock/mockDb';
import axiosClient from './axiosClient';

// "Đăng ký tư vấn trả góp": guests and customers leave a call-back request; admins follow it up.
export const installmentApi = {
  request: (payload) => (USE_MOCK ? mockDb.createInstallmentRequest(payload) : axiosClient.post('/installments', payload)),
  adminList: (status = '') => (USE_MOCK
    ? mockDb.adminInstallmentRequests(status)
    : axiosClient.get('/admin/installments', { params: status ? { status } : {} })),
  adminUpdate: (id, payload) => (USE_MOCK
    ? mockDb.updateInstallmentRequest(id, payload)
    : axiosClient.put(`/admin/installments/${id}`, payload)),
};
