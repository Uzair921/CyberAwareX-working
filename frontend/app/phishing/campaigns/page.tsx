'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import Link from 'next/link';
import { Plus, Eye, Calendar, Target, Mail, TrendingUp, MoreVertical } from 'lucide-react';
import toast from 'react-hot-toast';

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCampaigns();
  }, []);

  const fetchCampaigns = async () => {
    try {
      const response = await api.get('/api/v1/campaigns/');
      setCampaigns(response.data.campaigns || []);
    } catch (error) {
      console.error('Failed to fetch campaigns:', error);
      toast.error('Failed to load campaigns');
    } finally {
      setLoading(false);
    }
  };

  const getStatusBadge = (status: string) => {
    const badges: Record<string, string> = {
      active: 'bg-green-500/20 text-green-500',
      completed: 'bg-purple-500/20 text-purple-500',
      scheduled: 'bg-yellow-500/20 text-yellow-500',
      draft: 'bg-gray-500/20 text-gray-500'
    };
    return badges[status] || badges.draft;
  };

  return (
    <div className="min-h-screen bg-[#0f172a]">
      <div className="max-w-[1600px] mx-auto px-6 py-8">
        <div className="flex justify-between items-center mb-8 pb-4 border-b border-[#1e293b]">
          <div>
            <h1 className="text-2xl font-semibold text-white">Campaigns</h1>
            <p className="text-sm text-[#64748b] mt-1">Manage phishing simulation campaigns</p>
          </div>
          <Link
            href="/phishing/campaigns/new"
            className="flex items-center gap-2 px-4 py-2 bg-[#3b82f6] text-white rounded-lg text-sm font-medium hover:bg-[#2563eb]"
          >
            <Plus className="w-4 h-4" />
            Create Campaign
          </Link>
        </div>

        {loading ? (
          <div className="text-center py-20 text-[#64748b]">Loading...</div>
        ) : campaigns.length === 0 ? (
          <div className="text-center py-20 border border-[#1e293b] rounded-lg bg-[#1e293b]">
            <p className="text-[#64748b]">No campaigns yet</p>
            <Link href="/phishing/campaigns/new" className="text-[#3b82f6] text-sm mt-2 inline-block">
              Create your first campaign →
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {campaigns.map((campaign: any) => (
              <div key={campaign.id} className="bg-[#1e293b] border border-[#334155] rounded-lg p-5 hover:border-[#3b82f6] transition-all">
                <div className="flex justify-between items-start mb-3">
                  <h3 className="text-white font-medium text-lg">{campaign.name}</h3>
                  <span className={`text-xs px-2 py-1 rounded-full ${getStatusBadge(campaign.status)}`}>
                    {campaign.status}
                  </span>
                </div>
                <p className="text-[#64748b] text-sm mb-4 line-clamp-2">{campaign.description || 'No description'}</p>
                
                <div className="grid grid-cols-3 gap-3 mb-4 pt-3 border-t border-[#334155]">
                  <div className="text-center">
                    <Mail className="w-4 h-4 text-[#64748b] mx-auto mb-1" />
                    <p className="text-white font-semibold">{campaign.sent_count || 0}</p>
                    <p className="text-[#64748b] text-xs">Sent</p>
                  </div>
                  <div className="text-center">
                    <Eye className="w-4 h-4 text-[#64748b] mx-auto mb-1" />
                    <p className="text-white font-semibold">{campaign.opened_count || 0}</p>
                    <p className="text-[#64748b] text-xs">Opened</p>
                  </div>
                  <div className="text-center">
                    <TrendingUp className="w-4 h-4 text-[#64748b] mx-auto mb-1" />
                    <p className="text-white font-semibold">{campaign.clicked_count || 0}</p>
                    <p className="text-[#64748b] text-xs">Clicked</p>
                  </div>
                </div>

                {campaign.scheduled_at && (
                  <div className="flex items-center gap-2 text-xs text-[#64748b] mb-4">
                    <Calendar className="w-3 h-3" />
                    <span>Scheduled: {new Date(campaign.scheduled_at).toLocaleDateString()}</span>
                  </div>
                )}

                <Link
                  href={`/phishing/campaigns/${campaign.id}`}
                  className="block text-center py-2 bg-[#0f172a] rounded-lg text-[#3b82f6] text-sm hover:bg-[#334155] transition-colors"
                >
                  View Details
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
