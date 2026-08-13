import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:8000',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor: attach auth token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('optionflow_token');
  if (config.headers && token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor: handle 401 (expired/invalid token) globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Clear stale auth state and redirect to login
      localStorage.removeItem('optionflow_token');
      localStorage.removeItem('optionflow_email');
      // Dispatch a custom event so AuthContext can react
      window.dispatchEvent(new CustomEvent('optionflow:auth-expired'));
    }
    return Promise.reject(error);
  }
);

export const signup = (email, password) => api.post('/auth/signup', { email, password });
export const login = (email, password) => api.post('/auth/login', { email, password });
export const fetchStockPrice = (ticker) => api.get('/stock/price', { params: { ticker } });
export const analyseOption = (data) => api.post('/analyse', data);
export const saveAnalysis = (data) => api.post('/analyses/save', data);
export const getHistory = (config = {}) => api.get('/analyses/history', config);
export const deleteAnalysis = (id) => api.delete(`/analyses/${id}`);
