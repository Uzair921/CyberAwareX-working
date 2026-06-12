import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add token to requests
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Types
export interface Organization {
  id: string;
  name: string;
  legal_name?: string;
  sector?: string;
  hq_country?: string;
  primary_email?: string;
  website?: string;
  logo_url?: string;
  is_active: boolean;
  total_departments: number;
  total_users: number;
  created_at: string;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  description?: string;
  manager_user_id?: string;
  manager_name?: string;
  total_employees: number;
  is_active: boolean;
}

export interface User {
  id: string;
  full_name: string;
  email: string;
  username: string;
  employee_id?: string;
  designation?: string;
  department_id?: string;
  department_name?: string;
  role: string;
  is_active: boolean;
  risk_score: number;
  created_at: string;
}

// API Functions
export const organizationsAPI = {
  getAll: () => api.get<Organization[]>('/api/v1/organizations/'),
  getById: (id: string) => api.get<Organization>(`/api/v1/organizations/${id}`),
  getStats: () => api.get('/api/v2/organizations/stats'),
  create: (data: Partial<Organization>) => api.post('/api/v1/organizations/', data),
  update: (id: string, data: Partial<Organization>) => api.put(`/api/v1/organizations/${id}`, data),
  delete: (id: string) => api.delete(`/api/v1/organizations/${id}`),
};

export const departmentsAPI = {
  getAll: () => api.get<Department[]>('/api/v1/departments/'),
  getByOrg: (orgId: string) => api.get<Department[]>(`/api/v1/departments/?org_id=${orgId}`),
  create: (data: Partial<Department>) => api.post('/api/v1/departments/', data),
  update: (id: string, data: Partial<Department>) => api.put(`/api/v1/departments/${id}`, data),
  delete: (id: string) => api.delete(`/api/v1/departments/${id}`),
};

export const usersAPI = {
  getAll: () => api.get<User[]>('/api/v1/users/'),
  getByOrg: (orgId: string) => api.get<User[]>(`/api/v1/users/?org_id=${orgId}`),
  getById: (id: string) => api.get<User>(`/api/v1/users/${id}`),
  create: (data: Partial<User>) => api.post('/api/v1/users/', data),
  update: (id: string, data: Partial<User>) => api.put(`/api/v1/users/${id}`, data),
  delete: (id: string) => api.delete(`/api/v1/users/${id}`),
};
