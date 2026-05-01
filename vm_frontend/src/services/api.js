import axios from 'axios';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:8000/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request Interceptor: Attach token if it exists
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('finance_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
}, (error) => {
  return Promise.reject(error);
});

// Response Interceptor: Handle 401s centrally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      // Clear token and force redirect
      localStorage.removeItem('finance_token');
      // If we are strictly in a finance route, redirect to login
      if (window.location.pathname.startsWith('/finance') && window.location.pathname !== '/finance/login') {
        window.location.href = '/finance/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
