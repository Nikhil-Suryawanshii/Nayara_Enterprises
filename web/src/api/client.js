import axios from 'axios';
import { getApiAccessKey } from '../utils/accessKey.js';

export const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL?.trim() || 'http://localhost:5001/api/v1';

let authRequiredHandler = null;

export function setAuthRequiredHandler(fn) {
  authRequiredHandler = fn;
}

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

apiClient.interceptors.request.use((config) => {
  const key = getApiAccessKey();
  if (key) {
    config.headers['X-API-Key'] = key;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const data = error.response?.data;

    if (status === 401 || status === 403) {
      if (data?.error?.code === 'UNAUTHORIZED' || data?.error?.code === 'FORBIDDEN') {
        authRequiredHandler?.(data.error.message || 'Please enter your API access key');
      }
    }

    const message =
      data?.error?.message ||
      (error.code === 'ECONNABORTED'
        ? 'Request timed out. The server may be waking up — please retry.'
        : !error.response
          ? 'Cannot reach the backend API. Make sure the server is running.'
          : error.message || 'Something went wrong');

    const normalized = new Error(message);
    normalized.status = status;
    normalized.code = data?.error?.code || 'NETWORK_ERROR';
    normalized.details = data?.error?.details || [];
    return Promise.reject(normalized);
  }
);

export function getErrorMessage(err) {
  if (!err) return 'Something went wrong';
  if (Array.isArray(err.details) && err.details.length > 0) {
    const first = err.details[0];
    return `${err.message}: ${first.field} — ${first.message}`;
  }
  return err.message || 'Something went wrong';
}
