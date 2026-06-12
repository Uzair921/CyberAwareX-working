// src/pages/Dashboard.tsx
import React from 'react';
import { useQuery } from 'react-query';
import { motion } from 'framer-motion';
import {
  Building2,
  Users,
  Layers,
  TrendingUp,
  Activity,
  Briefcase,
} from 'lucide-react';
import { dashboardService } from '../services/api';
import StatsCard from '../components/dashboard/StatsCard';
import RecentOrganizations from '../components/dashboard/RecentOrganizations';
import ActivityFeed from '../components/dashboard/ActivityFeed';
import AIInsightsWidget from '../components/dashboard/AIInsightsWidget';
import OrganizationChart from '../components/dashboard/OrganizationChart';

const Dashboard: React.FC = () => {
  const { data: stats, isLoading } = useQuery('dashboardStats', () =>
    dashboardService.getStats().then((res) => res.data)
  );

  const statsCards = [
    {
      title: 'Total Organizations',
      value: stats?.totalOrganizations || 0,
      icon: Building2,
      color: 'bg-blue-500',
      trend: '+12%',
    },
    {
      title: 'Total Departments',
      value: stats?.totalDepartments || 0,
      icon: Layers,
      color: 'bg-green-500',
      trend: '+8%',
    },
    {
      title: 'Total Users',
      value: stats?.totalUsers || 0,
      icon: Users,
      color: 'bg-purple-500',
      trend: '+23%',
    },
    {
      title: 'Active Users',
      value: stats?.activeUsers || 0,
      icon: Activity,
      color: 'bg-orange-500',
      trend: '+5%',
    },
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
          <p className="text-gray-600 mt-2">
            Welcome back! Here's what's happening with your organizations today.
          </p>
        </div>
        <div className="flex space-x-3">
          <button className="px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition">
            Download Report
          </button>
          <button className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition">
            + New Organization
          </button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {statsCards.map((stat, index) => (
          <StatsCard key={index} {...stat} />
        ))}
      </div>

      {/* Charts and Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <OrganizationChart />
        </div>
        <div className="lg:col-span-1">
          <AIInsightsWidget />
        </div>
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <RecentOrganizations organizations={stats?.recentOrganizations || []} />
        <ActivityFeed />
      </div>
    </motion.div>
  );
};

export default Dashboard;
