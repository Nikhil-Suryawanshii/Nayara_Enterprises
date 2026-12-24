import { apiClient } from './client.js';

export const settingsApi = {
  get: async () => (await apiClient.get('/settings')).data.data,
  update: async (payload) => (await apiClient.put('/settings', payload)).data.data,
};
