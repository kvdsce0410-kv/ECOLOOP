import axios from 'axios';

const configuredBaseUrl = import.meta.env.VITE_API_BASE_URL;
const isLocalhostUrl =
  typeof configuredBaseUrl === 'string' &&
  /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i.test(configuredBaseUrl.trim());
const API_BASE_URL = !configuredBaseUrl || isLocalhostUrl ? '/api' : configuredBaseUrl;

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 20000,
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('ecoloop_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error?.response?.status === 401 && localStorage.getItem('ecoloop_mode') === 'live') {
      localStorage.removeItem('ecoloop_token');
      localStorage.removeItem('ecoloop_user');
    }
    return Promise.reject(error);
  }
);

export default api;
