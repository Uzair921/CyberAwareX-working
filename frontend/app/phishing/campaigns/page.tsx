'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Plus, Target, Calendar, Eye } from 'lucide-react';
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
      toast.error('Failed to fetch campaigns');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="flex items-center justify-center h-64"><div className="text-[#64748b]">Loading...</div></div>;
  }

  return (
    <div className="p-6">
      <div className="flex justify-between items-center mb-6">
        <div><h1 className="text-2xl font-bold text-white">Campaigns</h1><p className="text-[#64748b] mt-1">Manage phishing campaigns</p></div>
        <button className="flex items-center gap-2 px-4 py-2 bg-[#3b82f6] text-white rounded-lg hover:bg-[#2563eb]">
          <Plus className="w-4 h-4" /> Create Campaign
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {campaigns.map((campaign: any) => (
          <div key={campaign.id} className="bg-[#1e293b] rounded-xl border border-[#334155] p-4 hover:border-[#3b82f6] transition-all">
            <div className="flex items-start justify-between mb-2">
              <h3 className="text-white font-medium">{campaign.name}</h3>
              <span className={`text-xs px-2 py-1 rounded-full ${campaign.status === 'active' ? 'bg-green-500/20 text-green-500' : campaign.status === 'completed' ? 'bg-blue-500/20 text-blue-500' : 'bg-yellow-500/20 text-yellow-500'}`}>
                {campaign.status}
              </span>
            </div>
            <p className="text-[#64748b] text-sm mb-2">{campaign.description}</p>
            <div className="flex items-center justify-between pt-3 border-t border-[#334155]">
              <div className="flex items-center gap-4 text-xs text-[#64748b]">
                <span>📧 {campaign.sent_count || 0}</span>
                <span>👁️ {campaign.opened_count || 0}</span>
                <span>👆 {campaign.clicked_count || 0}</span>
              </div>
              <button className="p-1.5 hover:bg-[#0f172a] rounded-lg"><Eye className="w-4 h-4 text-[#64748b]" /></button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
