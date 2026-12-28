import { apiClient } from './client.js';

export const creditsApi = {
  summary: async () => (await apiClient.get('/credits/summary')).data.data,
  packages: async () => (await apiClient.get('/credits/packages')).data.data,
  submitPaymentRequest: async (payload) =>
    (await apiClient.post('/credits/payment-requests', payload)).data,
  paymentRequests: async (params) =>
    (await apiClient.get('/credits/payment-requests', { params })).data,
  usage: async (params) => (await apiClient.get('/credits/usage', { params })).data,
  ledger: async (params) => (await apiClient.get('/credits/ledger', { params })).data,
};
