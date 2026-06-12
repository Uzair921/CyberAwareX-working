// src/types/index.ts
export interface Organization {
  id: string;
  name: string;
  sector_category: string;
  sector_type: string;
  custom_sector?: string;
  country: string;
  is_multinational: boolean;
  domain?: string;
  address?: string;
  contact_number?: string;
  email?: string;
  alternate_email?: string;
  website?: string;
  description?: string;
  logo_url?: string;
  total_departments: number;
  total_users: number;
  is_active: boolean;
  branches?: Branch[];
}

export interface Branch {
  id: string;
  name: string;
  country: string;
  city?: string;
  address?: string;
  is_headquarters: boolean;
}

export interface Department {
  id: string;
  name: string;
  description?: string;
  code?: string;
  employee_count: number;
  manager_id?: string;
  organization_id: string;
}

export interface User {
  id: string;
  full_name: string;
  email: string;
  username: string;
  employee_id?: string;
  designation?: string;
  phone_number?: string;
  role: string;
  is_active: boolean;
  organization_id?: string;
  department_id?: string;
  branch_id?: string;
  manager_id?: string;
  profile_picture?: string;
  joining_date?: string;
}

export interface AIInsights {
  organization_name: string;
  sector: string;
  type: string;
  total_employees: number;
  total_departments: number;
  department_stats: Record<string, number>;
  role_distribution: Record<string, number>;
  key_insights: string[];
}

export interface DashboardStats {
  totalOrganizations: number;
  totalDepartments: number;
  totalUsers: number;
  activeUsers: number;
  recentOrganizations: Organization[];
  topDepartments: Department[];
}
