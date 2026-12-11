import { USE_MOCK } from '../utils/constants';
import { MOCK_BANK_TRANSFER_TIMEOUT_MINUTES, mockDb } from '../mock/mockDb';
import axiosClient from './axiosClient';

export const paymentApi = {
  getConfig: () =>
    USE_MOCK
      ? Promise.resolve({
          providers: {
            cod: { enabled: true },
            bank: {
              enabled: true,
              timeoutMinutes: MOCK_BANK_TRANSFER_TIMEOUT_MINUTES,
              display: {
                bankName: 'PhoneShopAI Demo Bank',
                bankBin: '970436',
                accountNumber: '0000000000',
                accountName: 'PHONESHOPAI DEMO',
              },
            },
          },
        })
      : axiosClient.get('/payments/config'),
  reconcileManualPayment: (orderId, payload) =>
    USE_MOCK
      ? mockDb.reconcileManualPayment(orderId, payload)
      : axiosClient.put(`/admin/orders/${orderId}/payment`, payload),
};
