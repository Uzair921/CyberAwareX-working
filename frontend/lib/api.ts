import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

let authToken: string | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
  if (token) {
    api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common['Authorization'];
  }
}

// Add token to requests if available
api.interceptors.request.use((config) => {
  if (authToken) {
    config.headers.Authorization = `Bearer ${authToken}`;
  }
  return config;
});

// Handle 401 responses
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('access_token');
      setAuthToken(null);
      if (typeof window !== 'undefined' && !window.location.pathname.includes('/login')) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Organizations API
export const organizationsAPI = {
  getAll: () => api.get('/api/v1/organizations/'),
  getById: (id: string) => api.get(`/api/v1/organizations/${id}`),
  create: (data: any) => api.post('/api/v1/organizations/', data),
  update: (id: string, data: any) => api.put(`/api/v1/organizations/${id}`, data),
  delete: (id: string) => api.delete(`/api/v1/organizations/${id}`),
  getStats: () => api.get('/api/v2/organizations/stats'),
};

export { api };
export default api;
