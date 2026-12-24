import { apiClient } from './client.js';

export const paymentsApi = {
  list: async (params) => (await apiClient.get('/payments', { params })).data,
  create: async (payload) => (await apiClient.post('/payments', payload)).data.data,
};
