'use client';

import { useState, useEffect } from 'react';
import Layout from '@/components/Layout';
import { useAuth } from '@/lib/auth-context';
import { api } from '@/lib/api';
import { isSuperAdmin, isOrgAdmin } from '@/lib/permissions';
import { Building2, Users, Mail, TrendingUp, Shield, Activity, Target, BarChart3 } from 'lucide-react';

export default function DashboardPage() {
  const { user } = useAuth();
  const role = user?.role;

  const [orgStats, setOrgStats] = useState({ total_organizations: 0, active_organizations: 0 });
  const [deptStats, setDeptStats] = useState({ total_departments: 0, active_departments: 0 });
  const [userStats, setUserStats] = useState({ total_users: 0, active_users: 0, total_org_admins: 0 });
  const [apiHealthy, setApiHealthy] = useState<boolean | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 30000);
    return () => clearInterval(interval);
  }, [role]);

  const fetchDashboardData = async () => {
    try {
      const healthRes = await api.get('/health');
      setApiHealthy(healthRes.data?.status === 'healthy');
    } catch {
      setApiHealthy(false);
    }

    if (isSuperAdmin(role)) {
      try {
        const res = await api.get('/api/v1/organizations/stats');
        setOrgStats(res.data);
      } catch (error) {
        console.error('Failed to fetch organization stats:', error);
      }
    }

    if (isOrgAdmin(role)) {
      try {
        const [deptRes, userRes] = await Promise.all([
          api.get('/api/v1/departments/stats'),
          api.get('/api/v1/users/stats'),
        ]);
        setDeptStats(deptRes.data);
        setUserStats(userRes.data);
      } catch (error) {
        console.error('Failed to fetch org_admin stats:', error);
      }
    }

    setLoading(false);
  };

  const superAdminCards = [
    { title: 'Total Organizations', value: orgStats.total_organizations, icon: Building2, color: 'text-blue-500' },
    { title: 'Active Organizations', value: orgStats.active_organizations, icon: TrendingUp, color: 'text-green-500' },
  ];

  const orgAdminCards = [
    { title: 'Departments', value: deptStats.total_departments, icon: Building2, color: 'text-blue-500' },
    { title: 'Active Departments', value: deptStats.active_departments, icon: TrendingUp, color: 'text-green-500' },
    { title: 'Users', value: userStats.total_users, icon: Users, color: 'text-purple-500' },
    { title: 'Active Users', value: userStats.active_users, icon: Activity, color: 'text-orange-500' },
  ];

  const statCards = isSuperAdmin(role) ? superAdminCards : isOrgAdmin(role) ? orgAdminCards : [];

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="text-[#64748b]">Loading dashboard...</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-gray-400 mt-1">Welcome back, {user?.full_name || user?.username || 'Admin'}!</p>
        </div>

        {statCards.length > 0 && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {statCards.map((card) => (
              <div key={card.title} className="bg-[#111827] rounded-xl p-4 border border-[#334155] hover:border-[#3b82f6] transition-all">
                <div className="flex items-center justify-between mb-2">
                  <card.icon className={`w-5 h-5 ${card.color}`} />
                </div>
                <p className="text-2xl font-bold text-white">{card.value}</p>
                <p className="text-xs text-gray-400">{card.title}</p>
              </div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
            <h2 className="text-lg font-semibold text-white mb-4">System Status</h2>
            <div className="space-y-3">
              <div className={`flex items-center gap-3 p-3 rounded-lg ${apiHealthy ? 'bg-green-500/10' : 'bg-red-500/10'}`}>
                <Shield className={`w-5 h-5 ${apiHealthy ? 'text-green-500' : 'text-red-500'}`} />
                <div>
                  <p className="text-sm font-medium text-white">API Server</p>
                  <p className={`text-xs ${apiHealthy ? 'text-green-500' : 'text-red-500'}`}>
                    {apiHealthy === null ? 'Checking...' : apiHealthy ? 'Operational' : 'Unreachable'}
                  </p>
                </div>
              </div>
              <div className={`flex items-center gap-3 p-3 rounded-lg ${apiHealthy ? 'bg-green-500/10' : 'bg-red-500/10'}`}>
                <Activity className={`w-5 h-5 ${apiHealthy ? 'text-green-500' : 'text-red-500'}`} />
                <div>
                  <p className="text-sm font-medium text-white">Database</p>
                  <p className={`text-xs ${apiHealthy ? 'text-green-500' : 'text-red-500'}`}>
                    {apiHealthy === null ? 'Checking...' : apiHealthy ? 'Connected' : 'Unknown'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
            <h2 className="text-lg font-semibold text-white mb-4">Quick Actions</h2>
            <div className="grid grid-cols-2 gap-3">
              {isSuperAdmin(role) && (
                <a href="/organizations" className="p-3 bg-[#1e293b] rounded-lg hover:bg-[#2d3748] transition-colors text-left block">
                  <Building2 className="w-5 h-5 text-purple-500 mb-1" />
                  <p className="text-white text-sm font-medium">Manage Organizations</p>
                  <p className="text-[#64748b] text-xs">View, add, edit organizations</p>
                </a>
              )}
              {isOrgAdmin(role) && (
                <>
                  <a href="/users" className="p-3 bg-[#1e293b] rounded-lg hover:bg-[#2d3748] transition-colors text-left block">
                    <Users className="w-5 h-5 text-green-500 mb-1" />
                    <p className="text-white text-sm font-medium">Manage Users</p>
                    <p className="text-[#64748b] text-xs">Add or edit employees</p>
                  </a>
                  <a href="/departments" className="p-3 bg-[#1e293b] rounded-lg hover:bg-[#2d3748] transition-colors text-left block">
                    <Building2 className="w-5 h-5 text-blue-500 mb-1" />
                    <p className="text-white text-sm font-medium">Manage Departments</p>
                    <p className="text-[#64748b] text-xs">Organize your teams</p>
                  </a>
                  <a href="/phishing/campaigns" className="p-3 bg-[#1e293b] rounded-lg hover:bg-[#2d3748] transition-colors text-left block">
                    <Target className="w-5 h-5 text-orange-500 mb-1" />
                    <p className="text-white text-sm font-medium">Phishing Campaigns</p>
                    <p className="text-[#64748b] text-xs">Run security training</p>
                  </a>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
