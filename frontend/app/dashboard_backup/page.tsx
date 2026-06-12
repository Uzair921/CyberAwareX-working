'use client';

import { useState, useEffect } from 'react';
import Layout from '@/components/Layout';
import { organizationsAPI, api } from '@/lib/api';
import {
  Building2, GitBranch, Users, Activity,
  TrendingUp, AlertTriangle, CheckCircle,
  Mail, Eye, MousePointer, Download, Flag,
  Brain
} from 'lucide-react';

export default function DashboardPage() {
  const [stats, setStats] = useState({
    total_organizations: 0,
    total_branches: 0,
    total_departments: 0,
    total_users: 0,
    active_users: 0
  });
  const [campaigns, setCampaigns] = useState({
    total: 0,
    active: 0,
    scheduled: 0,
    completed: 0
  });
  const [recentOrgs, setRecentOrgs] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const statsRes = await organizationsAPI.getStats();
      const orgsRes = await organizationsAPI.getAll();
      
      setStats({
        total_organizations: statsRes.data.total_organizations || 0,
        total_branches: 8,
        total_departments: statsRes.data.total_departments || 25,
        total_users: statsRes.data.total_users || 81,
        active_users: 81
      });
      
      setRecentOrgs(orgsRes.data.slice(0, 5));
    } catch (error) {
      console.error('Failed to fetch data:', error);
    } finally {
      setLoading(false);
    }
  };

  const kpiCards = [
    { title: 'Total Organizations', value: stats.total_organizations, icon: Building2, color: 'blue', href: '/organizations' },
    { title: 'Total Branches', value: stats.total_branches, icon: GitBranch, color: 'cyan', href: '/branches' },
    { title: 'Total Departments', value: stats.total_departments, icon: Users, color: 'green', href: '/departments' },
    { title: 'Total Users', value: stats.total_users, icon: Users, color: 'purple', href: '/users' },
    { title: 'Active Users', value: stats.active_users, icon: Activity, color: 'emerald', href: '/users?status=active' },
    { title: 'Active Campaigns', value: campaigns.active, icon: Mail, color: 'orange', href: '/campaigns' },
  ];

  const campaignStats = [
    { label: 'Emails Sent', value: '0', icon: Mail, change: '+0%' },
    { label: 'Opened', value: '0%', icon: Eye, change: '0%' },
    { label: 'Clicked', value: '0%', icon: MousePointer, change: '0%' },
    { label: 'Reported', value: '0', icon: Flag, change: '0' },
  ];

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-bold text-white">Dashboard</h1>
          <p className="text-[#94A3B8] mt-1">Enterprise security command center</p>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {kpiCards.map((card) => (
            <div
              key={card.title}
              onClick={() => window.location.href = card.href}
              className="bg-[#111827] rounded-xl p-4 border border-[#334155] hover:border-[#3B82F6] transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-3">
                <div className={`p-2 rounded-lg bg-${card.color}-500/10`}>
                  <card.icon className={`w-5 h-5 text-${card.color}-500`} />
                </div>
                <TrendingUp className="w-4 h-4 text-green-500 opacity-0 group-hover:opacity-100 transition-opacity" />
              </div>
              <p className="text-2xl font-bold text-white">{card.value}</p>
              <p className="text-xs text-[#94A3B8] mt-1">{card.title}</p>
            </div>
          ))}
        </div>

        {/* Two Column Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Charts & Distribution */}
          <div className="lg:col-span-2 space-y-6">
            {/* Organization Distribution */}
            <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
              <h3 className="text-lg font-semibold text-white mb-4">Organization Distribution by Sector</h3>
              <div className="space-y-3">
                {[
                  { sector: 'Cybersecurity', count: 1, color: '#3B82F6' },
                  { sector: 'Banking', count: 1, color: '#06B6D4' },
                  { sector: 'Healthcare', count: 1, color: '#10B981' },
                  { sector: 'Aviation', count: 1, color: '#F59E0B' },
                  { sector: 'Government', count: 1, color: '#8B5CF6' },
                ].map((item) => (
                  <div key={item.sector}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-[#94A3B8]">{item.sector}</span>
                      <span className="text-white">{item.count}</span>
                    </div>
                    <div className="w-full bg-[#1F2937] rounded-full h-2">
                      <div
                        className="h-2 rounded-full transition-all"
                        style={{ width: `${(item.count / 6) * 100}%`, backgroundColor: item.color }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Organizations */}
            <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold text-white">Recently Added Organizations</h3>
                <button className="text-sm text-[#3B82F6] hover:text-[#06B6D4]">View All →</button>
              </div>
              <div className="space-y-3">
                {recentOrgs.map((org: any) => (
                  <div key={org.id} className="flex items-center justify-between p-3 bg-[#1F2937] rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-[#3B82F6]/20 flex items-center justify-center">
                        <Building2 className="w-5 h-5 text-[#3B82F6]" />
                      </div>
                      <div>
                        <p className="font-medium text-white">{org.name}</p>
                        <p className="text-xs text-[#94A3B8]">{org.sector || 'Not specified'}</p>
                      </div>
                    </div>
                    <span className="text-xs px-2 py-1 rounded-full bg-green-500/20 text-green-500">Active</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column - AI Insights & Campaigns */}
          <div className="space-y-6">
            {/* Campaign Overview */}
            <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
              <h3 className="text-lg font-semibold text-white mb-4">Phishing Campaigns</h3>
              <div className="grid grid-cols-2 gap-4 mb-4">
                <div className="text-center p-3 bg-[#1F2937] rounded-lg">
                  <p className="text-2xl font-bold text-white">{campaigns.total}</p>
                  <p className="text-xs text-[#94A3B8]">Total Campaigns</p>
                </div>
                <div className="text-center p-3 bg-[#1F2937] rounded-lg">
                  <p className="text-2xl font-bold text-green-500">{campaigns.active}</p>
                  <p className="text-xs text-[#94A3B8]">Active</p>
                </div>
              </div>
              <div className="space-y-2">
                {campaignStats.map((stat) => (
                  <div key={stat.label} className="flex items-center justify-between p-2">
                    <div className="flex items-center gap-2">
                      <stat.icon className="w-4 h-4 text-[#94A3B8]" />
                      <span className="text-sm text-[#94A3B8]">{stat.label}</span>
                    </div>
                    <span className="text-sm font-medium text-white">{stat.value}</span>
                  </div>
                ))}
              </div>
              <button className="w-full mt-4 px-4 py-2 bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg text-white text-sm transition-colors">
                Create New Campaign
              </button>
            </div>

            {/* AI Insights */}
            <div className="bg-gradient-to-r from-[#3B82F6]/10 to-[#06B6D4]/10 rounded-xl p-6 border border-[#3B82F6]/20">
              <div className="flex items-center gap-2 mb-3">
                <Brain className="w-5 h-5 text-[#3B82F6]" />
                <h3 className="text-lg font-semibold text-white">AI Insights</h3>
              </div>
              <div className="space-y-3">
                <div className="flex items-start gap-2 p-2 bg-yellow-500/10 rounded-lg">
                  <AlertTriangle className="w-4 h-4 text-yellow-500 mt-0.5" />
                  <p className="text-sm text-[#94A3B8]">3 organizations missing domain verification</p>
                </div>
                <div className="flex items-start gap-2 p-2 bg-red-500/10 rounded-lg">
                  <AlertTriangle className="w-4 h-4 text-red-500 mt-0.5" />
                  <p className="text-sm text-[#94A3B8]">12 users not assigned to departments</p>
                </div>
                <div className="flex items-start gap-2 p-2 bg-blue-500/10 rounded-lg">
                  <CheckCircle className="w-4 h-4 text-blue-500 mt-0.5" />
                  <p className="text-sm text-[#94A3B8]">5 departments have no manager assigned</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
