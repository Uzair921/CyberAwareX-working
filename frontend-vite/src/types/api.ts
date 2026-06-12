// src/services/api.ts
import axios from 'axios';
import { Organization, Department, User, AIInsights, DashboardStats } from '../types';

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
  getAll: (params?: { search?: string; sector?: string; country?: string }) =>
    api.get<Organization[]>('/api/v1/dashboard/organizations', { params }),
  
  getById: (id: string) => api.get<Organization>(`/api/v1/dashboard/organizations/${id}`),
  
  create: (data: Partial<Organization>) => api.post<Organization>('/api/v1/organizations/', data),
  
  update: (id: string, data: Partial<Organization>) => 
    api.put<Organization>(`/api/v1/organizations/${id}`, data),
  
  delete: (id: string) => api.delete(`/api/v1/organizations/${id}`),
  
  getDepartments: (orgId: string) => 
    api.get<Department[]>(`/api/v1/dashboard/organizations/${orgId}/departments`),
  
  getUsers: (orgId: string, params?: { skip?: number; limit?: number; search?: string }) =>
    api.get(`/api/v1/dashboard/organizations/${orgId}/users`, { params }),
  
  getAIInsights: (orgId: string) => 
    api.get<AIInsights>(`/api/v1/dashboard/organizations/${orgId}/ai-insights`),
  
  bulkUploadUsers: (orgId: string, file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return api.post(`/api/v1/dashboard/organizations/${orgId}/users/bulk-upload`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

export const departmentService = {
  getAll: () => api.get<Department[]>('/api/v1/departments/'),
  getById: (id: string) => api.get<Department>(`/api/v1/departments/${id}`),
  create: (data: Partial<Department>) => api.post<Department>('/api/v1/departments/', data),
};

export const userService = {
  getMe: () => api.get<User>('/me'),
  getAll: () => api.get<User[]>('/api/v1/users'),
  update: (id: string, data: Partial<User>) => api.put<User>(`/api/v1/users/${id}`, data),
};

export const dashboardService = {
  getStats: () => api.get<DashboardStats>('/api/v1/dashboard/stats'),
  globalSearch: (query: string, type?: string) =>
    api.get('/api/v1/dashboard/search', { params: { query, type } }),
};

export default api;
