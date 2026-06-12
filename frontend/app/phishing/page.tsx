'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import Link from 'next/link';
import {
  Target, Mail, Eye, MousePointerClick, Activity,
  TrendingUp, Calendar, Clock, CheckCircle, AlertCircle,
  ArrowRight, BarChart3, PieChart, FileText, Sparkles
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function PhishingDashboard() {
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    completed: 0,
    scheduled: 0,
    draft: 0,
    total_sent: 0,
    total_opened: 0,
    total_clicked: 0,
    avg_open_rate: 0,
    avg_click_rate: 0
  });
  const [recentCampaigns, setRecentCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [statsRes, campaignsRes] = await Promise.all([
        api.get('/api/v1/campaigns/stats'),
        api.get('/api/v1/campaigns/?limit=5')
      ]);
      setStats(statsRes.data);
      setRecentCampaigns(campaignsRes.data.campaigns || []);
    } catch (error) {
      console.error('Failed to fetch data:', error);
      toast.error('Failed to load dashboard data');
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    { title: 'Total Campaigns', value: stats.total, icon: Target, color: 'blue' },
    { title: 'Active/Running', value: stats.active, icon: Activity, color: 'green' },
    { title: 'Completed', value: stats.completed, icon: CheckCircle, color: 'purple' },
    { title: 'Scheduled', value: stats.scheduled, icon: Calendar, color: 'yellow' },
  ];

  const getStatusBadge = (status: string) => {
    const badges: Record<string, { color: string; text: string }> = {
      active: { color: 'bg-green-500/20 text-green-500', text: 'Active' },
      completed: { color: 'bg-purple-500/20 text-purple-500', text: 'Completed' },
      scheduled: { color: 'bg-yellow-500/20 text-yellow-500', text: 'Scheduled' },
      draft: { color: 'bg-gray-500/20 text-gray-500', text: 'Draft' }
    };
    return badges[status] || badges.draft;
  };

  return (
    <div className="min-h-screen bg-[#0f172a]">
      <div className="max-w-[1600px] mx-auto px-6 py-8">
        {/* Header */}
        <div className="mb-8 pb-4 border-b border-[#1e293b]">
          <h1 className="text-2xl font-semibold text-white">Phishing Campaign Dashboard</h1>
          <p className="text-sm text-[#64748b] mt-1">Monitor and manage security awareness campaigns</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {statCards.map((card) => (
            <div key={card.title} className="bg-[#1e293b] border border-[#334155] rounded-lg p-5">
              <div className="flex items-center justify-between mb-3">
                <card.icon className={`w-5 h-5 text-${card.color}-500`} />
                <span className="text-2xl font-bold text-white">{card.value}</span>
              </div>
              <h3 className="text-[#64748b] text-sm">{card.title}</h3>
            </div>
          ))}
        </div>

        {/* Campaign Metrics */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-8">
          {/* Email Metrics */}
          <div className="bg-[#1e293b] border border-[#334155] rounded-lg p-5">
            <h3 className="text-white font-medium mb-4 flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#3b82f6]" />
              Email Statistics
            </h3>
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-[#64748b] text-sm">Emails Sent</span>
                <span className="text-white font-medium">{stats.total_sent}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#64748b] text-sm">Opened</span>
                <span className="text-white font-medium">{stats.total_opened}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#64748b] text-sm">Clicked</span>
                <span className="text-white font-medium">{stats.total_clicked}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#64748b] text-sm">Open Rate</span>
                <span className="text-white font-medium">{stats.avg_open_rate}%</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#64748b] text-sm">Click Rate</span>
                <span className="text-white font-medium">{stats.avg_click_rate}%</span>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="bg-[#1e293b] border border-[#334155] rounded-lg p-5">
            <h3 className="text-white font-medium mb-4 flex items-center gap-2">
              <Activity className="w-4 h-4 text-[#3b82f6]" />
              Quick Actions
            </h3>
            <div className="space-y-3">
              <Link
                href="/phishing/campaigns/new"
                className="flex items-center justify-between p-3 bg-[#0f172a] rounded-lg hover:bg-[#334155] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Target className="w-4 h-4 text-[#3b82f6]" />
                  <span className="text-white text-sm">Create New Campaign</span>
                </div>
                <ArrowRight className="w-4 h-4 text-[#64748b]" />
              </Link>
              <Link
                href="/phishing/templates"
                className="flex items-center justify-between p-3 bg-[#0f172a] rounded-lg hover:bg-[#334155] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <FileText className="w-4 h-4 text-[#3b82f6]" />
                  <span className="text-white text-sm">Manage Templates</span>
                </div>
                <ArrowRight className="w-4 h-4 text-[#64748b]" />
              </Link>
              <Link
                href="/phishing/ai-generator"
                className="flex items-center justify-between p-3 bg-[#0f172a] rounded-lg hover:bg-[#334155] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <Sparkles className="w-4 h-4 text-[#3b82f6]" />
                  <span className="text-white text-sm">AI Generate Templates</span>
                </div>
                <ArrowRight className="w-4 h-4 text-[#64748b]" />
              </Link>
            </div>
          </div>
        </div>

        {/* Recent Campaigns */}
        <div className="bg-[#1e293b] border border-[#334155] rounded-lg">
          <div className="p-5 border-b border-[#334155]">
            <div className="flex justify-between items-center">
              <h3 className="text-white font-medium flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#3b82f6]" />
                Recent Campaigns
              </h3>
              <Link href="/phishing/campaigns" className="text-sm text-[#3b82f6] hover:text-[#60a5fa]">
                View All →
              </Link>
            </div>
          </div>
          
          {loading ? (
            <div className="p-8 text-center text-[#64748b]">Loading...</div>
          ) : recentCampaigns.length === 0 ? (
            <div className="p-8 text-center text-[#64748b]">No campaigns yet. Create your first campaign!</div>
          ) : (
            <div className="divide-y divide-[#334155]">
              {recentCampaigns.map((campaign: any) => {
                const status = getStatusBadge(campaign.status);
                return (
                  <div key={campaign.id} className="p-5 hover:bg-[#0f172a] transition-colors">
                    <div className="flex items-center justify-between flex-wrap gap-4">
                      <div>
                        <h4 className="text-white font-medium">{campaign.name}</h4>
                        <p className="text-[#64748b] text-xs mt-1">
                          Created: {new Date(campaign.created_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-6">
                        <div className="text-center">
                          <p className="text-white font-semibold">{campaign.sent_count || 0}</p>
                          <p className="text-[#64748b] text-xs">Sent</p>
                        </div>
                        <div className="text-center">
                          <p className="text-white font-semibold">{campaign.opened_count || 0}</p>
                          <p className="text-[#64748b] text-xs">Opened</p>
                        </div>
                        <div className="text-center">
                          <p className="text-white font-semibold">{campaign.clicked_count || 0}</p>
                          <p className="text-[#64748b] text-xs">Clicked</p>
                        </div>
                        <span className={`text-xs px-2 py-1 rounded-full ${status.color}`}>
                          {status.text}
                        </span>
                        <Link
                          href={`/phishing/campaigns/${campaign.id}`}
                          className="text-[#64748b] hover:text-white"
                        >
                          <Eye className="w-4 h-4" />
                        </Link>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
