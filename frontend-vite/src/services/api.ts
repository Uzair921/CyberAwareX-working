import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('access_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export const organizationService = {
  getAll: (params?: any) => api.get('/api/v1/dashboard/organizations', { params }),
  getById: (id: string) => api.get(`/api/v1/dashboard/organizations/${id}`),
  create: (data: any) => api.post('/api/v1/organizations/', data),
  getAIInsights: (id: string) => api.get(`/api/v1/dashboard/organizations/${id}/ai-insights`),
  bulkUploadUsers: (id: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post(`/api/v1/dashboard/organizations/${id}/users/bulk-upload`, formData);
  },
};

export default api;
