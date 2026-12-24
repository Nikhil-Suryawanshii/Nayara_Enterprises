import { apiClient } from './client.js';

export const productsApi = {
  list: async (params) => (await apiClient.get('/products', { params })).data,
  get: async (id) => (await apiClient.get(`/products/${id}`)).data.data,
  create: async (payload) => (await apiClient.post('/products', payload)).data.data,
  update: async (id, payload) => (await apiClient.put(`/products/${id}`, payload)).data.data,
  remove: async (id) => (await apiClient.delete(`/products/${id}`)).data.data,
};
