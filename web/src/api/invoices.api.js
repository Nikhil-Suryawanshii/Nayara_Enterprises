import { apiClient } from './client.js';

export const invoicesApi = {
  calculate: async (payload) => (await apiClient.post('/invoices/calculate', payload)).data.data,
  list: async (params) => (await apiClient.get('/invoices', { params })).data,
  get: async (id) => (await apiClient.get(`/invoices/${id}`)).data.data,
  create: async (payload) => (await apiClient.post('/invoices', payload)).data.data,
  update: async (id, payload) => (await apiClient.put(`/invoices/${id}`, payload)).data.data,
  issue: async (id) => (await apiClient.post(`/invoices/${id}/issue`)).data.data,
  cancel: async (id, cancellationReason = '') =>
    (await apiClient.post(`/invoices/${id}/cancel`, { cancellationReason })).data.data,
  payments: async (id) => (await apiClient.get(`/invoices/${id}/payments`)).data.data,
  fetchPdfBlob: async (id, download = false) => {
    const res = await apiClient.get(`/invoices/${id}/pdf`, {
      params: download ? { download: 'true' } : undefined,
      responseType: 'blob',
    });
    const disposition = res.headers['content-disposition'] || '';
    const match = disposition.match(/filename="?([^"]+)"?/i);
    const filename = match?.[1] || `NAYARA-INVOICE-${id}.pdf`;
    return { blob: res.data, filename };
  },
};
