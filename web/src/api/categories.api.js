import { apiClient } from './client.js';

export const categoriesApi = {
  list: async (params) => (await apiClient.get('/categories', { params })).data,
  create: async (payload) => (await apiClient.post('/categories', payload)).data.data,
  update: async (id, payload) => (await apiClient.put(`/categories/${id}`, payload)).data.data,
  remove: async (id) => (await apiClient.delete(`/categories/${id}`)).data,
};
