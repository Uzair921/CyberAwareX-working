'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';
import { api } from '@/lib/api';
import { Building2, Users, Mail, TrendingUp, Shield, Activity } from 'lucide-react';

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    total_organizations: 0,
    total_departments: 0,
    total_users: 0,
    active_campaigns: 0
  });

  useEffect(() => {
    fetchStats();
  }, []);

  const fetchStats = async () => {
    try {
      const response = await api.get('/api/v2/organizations/stats');
      setStats(response.data);
    } catch (error) {
      console.error('Failed to fetch stats:', error);
    }
  };

  const statCards = [
    { title: 'Organizations', value: stats.total_organizations, icon: Building2, color: 'blue' },
    { title: 'Departments', value: stats.total_departments, icon: Building2, color: 'green' },
    { title: 'Users', value: stats.total_users, icon: Users, color: 'purple' },
    { title: 'Active Campaigns', value: stats.active_campaigns, icon: Mail, color: 'orange' },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-white">Dashboard</h1>
        <p className="text-gray-400 mt-1">Welcome back, {user?.full_name || user?.username}!</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => (
          <div key={card.title} className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
            <div className="flex items-center justify-between mb-2">
              <card.icon className={`w-5 h-5 text-${card.color}-500`} />
              <TrendingUp className="w-4 h-4 text-green-500" />
            </div>
            <p className="text-2xl font-bold text-white">{card.value}</p>
            <p className="text-xs text-gray-400">{card.title}</p>
          </div>
        ))}
      </div>

      <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
        <h2 className="text-lg font-semibold text-white mb-4">System Status</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="flex items-center gap-3 p-3 bg-green-500/10 rounded-lg">
            <Shield className="w-5 h-5 text-green-500" />
            <div>
              <p className="text-sm font-medium text-white">API Server</p>
              <p className="text-xs text-green-500">Operational</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 bg-green-500/10 rounded-lg">
            <Activity className="w-5 h-5 text-green-500" />
            <div>
              <p className="text-sm font-medium text-white">Database</p>
              <p className="text-xs text-green-500">Connected</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 bg-blue-500/10 rounded-lg">
            <Mail className="w-5 h-5 text-blue-500" />
            <div>
              <p className="text-sm font-medium text-white">Email Service</p>
              <p className="text-xs text-blue-500">Ready</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
