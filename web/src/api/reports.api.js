import { apiClient } from './client.js';

export const reportsApi = {
  summary: async (params) => (await apiClient.get('/reports/summary', { params })).data.data,
};
