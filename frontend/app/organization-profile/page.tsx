'use client';

import { useState, useEffect } from 'react';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import {
  Building2, MapPin, Mail, FileText, Edit, X, Loader2, ShieldCheck
} from 'lucide-react';
import toast from 'react-hot-toast';

export default function OrganizationProfilePage() {
  const [org, setOrg] = useState<any>(null);
  const [features, setFeatures] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  const [showEditModal, setShowEditModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editForm, setEditForm] = useState<any>({});

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const meRes = await api.get('/api/v1/users/me');
      const orgId = meRes.data.organization_id;
      if (!orgId) {
        toast.error('No organization linked to this account');
        setLoading(false);
        return;
      }

      const orgRes = await api.get(`/api/v1/organizations/${orgId}`);
      setOrg(orgRes.data);

      try {
        const featuresRes = await api.get(`/api/v1/organizations/${orgId}/features`);
        setFeatures(featuresRes.data || []);
      } catch {
        setFeatures([]);
      }
    } catch (error) {
      console.error('Failed to fetch organization profile:', error);
      toast.error('Failed to load organization profile');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenEditModal = () => {
    setEditForm({
      name: org?.name || '',
      legal_name: org?.legal_name || '',
      sector: org?.sector || '',
      hq_country: org?.hq_country || '',
      hq_city: org?.hq_city || '',
      hq_address: org?.hq_address || '',
      primary_email: org?.primary_email || '',
      primary_phone: org?.primary_phone || '',
      website: org?.website || '',
      description: org?.description || '',
    });
    setShowEditModal(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await api.put(`/api/v1/organizations/${org.id}`, editForm);
      setOrg(res.data);
      toast.success('Organization profile updated');
      setShowEditModal(false);
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to update organization');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="text-[#64748b]">Loading organization profile...</div>
        </div>
      </Layout>
    );
  }

  if (!org) {
    return (
      <Layout>
        <div className="text-center py-12 text-[#94A3B8]">No organization found for this account.</div>
      </Layout>
    );
  }

  const tabs = [
    { id: 'overview', name: 'Overview', icon: Building2 },
    { id: 'features', name: 'Features', icon: ShieldCheck },
  ];

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <Building2 className="w-6 h-6 text-[#3b82f6]" />
              {org.name}
            </h1>
            <p className="text-[#94A3B8] mt-1">Organization Profile</p>
          </div>
          <button onClick={handleOpenEditModal} className="flex items-center gap-2 px-4 py-2 bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg text-white transition-colors">
            <Edit className="w-4 h-4" /> Edit Profile
          </button>
        </div>

        <div className="flex gap-2 border-b border-[#334155]">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 text-sm border-b-2 transition-colors ${
                activeTab === tab.id
                  ? 'border-[#3b82f6] text-white'
                  : 'border-transparent text-[#94A3B8] hover:text-white'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.name}
            </button>
          ))}
        </div>

        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#1e293b] rounded-xl border border-[#334155] p-5">
              <h3 className="text-white font-medium mb-4 flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#3b82f6]" />
                Basic Information
              </h3>
              <div className="space-y-3">
                <div className="flex justify-between py-2 border-b border-[#334155]">
                  <span className="text-[#64748b]">Organization Name</span>
                  <span className="text-white">{org.name}</span>
                </div>
                {org.legal_name && (
                  <div className="flex justify-between py-2 border-b border-[#334155]">
                    <span className="text-[#64748b]">Legal Name</span>
                    <span className="text-white">{org.legal_name}</span>
                  </div>
                )}
                <div className="flex justify-between py-2 border-b border-[#334155]">
                  <span className="text-[#64748b]">Sector</span>
                  <span className="text-white">{org.sector || '-'}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#64748b]">Created On</span>
                  <span className="text-white">
                    {org.created_at ? new Date(org.created_at).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'}
                  </span>
                </div>
              </div>
            </div>

            <div className="bg-[#1e293b] rounded-xl border border-[#334155] p-5">
              <h3 className="text-white font-medium mb-4 flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#3b82f6]" />
                Contact Information
              </h3>
              <div className="space-y-3">
                <div className="flex justify-between py-2 border-b border-[#334155]">
                  <span className="text-[#64748b]">Email</span>
                  <span className="text-white">{org.primary_email || '-'}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-[#334155]">
                  <span className="text-[#64748b]">Phone</span>
                  <span className="text-white">{org.primary_phone || '-'}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#64748b]">Website</span>
                  {org.website ? (
                    <a href={org.website} target="_blank" className="text-[#3b82f6] hover:underline">{org.website}</a>
                  ) : (
                    <span className="text-white">-</span>
                  )}
                </div>
              </div>
            </div>

            <div className="bg-[#1e293b] rounded-xl border border-[#334155] p-5">
              <h3 className="text-white font-medium mb-4 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#3b82f6]" />
                Address
              </h3>
              <div className="space-y-3">
                <div className="flex justify-between py-2 border-b border-[#334155]">
                  <span className="text-[#64748b]">Country</span>
                  <span className="text-white">{org.hq_country || '-'}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-[#334155]">
                  <span className="text-[#64748b]">City</span>
                  <span className="text-white">{org.hq_city || '-'}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#64748b]">Address</span>
                  <span className="text-white">{org.hq_address || '-'}</span>
                </div>
              </div>
            </div>

            <div className="bg-[#1e293b] rounded-xl border border-[#334155] p-5">
              <h3 className="text-white font-medium mb-4 flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#3b82f6]" />
                Description
              </h3>
              <p className="text-[#64748b]">{org.description || 'No description provided'}</p>
            </div>
          </div>
        )}

        {activeTab === 'features' && (
          <div className="bg-[#1e293b] rounded-xl border border-[#334155]">
            <div className="p-5 border-b border-[#334155]">
              <h3 className="text-white font-medium">Feature Access</h3>
              <p className="text-[#64748b] text-xs mt-1">Features and limits assigned to your organization by the platform administrator</p>
            </div>
            {features.length === 0 ? (
              <div className="text-center py-12 text-[#94A3B8]">No feature information available</div>
            ) : (
              <div className="divide-y divide-[#334155]">
                {['Organization', 'Training', 'Security', 'Reporting'].map(category => {
                  const catFeatures = features.filter((f: any) => f.feature_category === category);
                  if (catFeatures.length === 0) return null;
                  return (
                    <div key={category} className="p-4">
                      <h4 className="text-[#94a3b8] text-xs font-medium uppercase mb-3">{category}</h4>
                      <div className="space-y-3">
                        {catFeatures.map((feat: any) => (
                          <div key={feat.feature_id} className="flex items-center gap-4 p-3 bg-[#0f172a] rounded-lg">
                            <div className="flex-1">
                              <p className="text-white text-sm font-medium">{feat.feature_name}</p>
                              {feat.usage_limit && (
                                <p className="text-[#64748b] text-xs mt-0.5">
                                  Limit: {feat.usage_limit} / {feat.usage_period || 'total'}
                                  {feat.usage_count !== undefined && ` • Used: ${feat.usage_count}`}
                                </p>
                              )}
                            </div>
                            <span className={"text-xs px-3 py-1 rounded-full font-medium " + (feat.access_level === 'edit' ? 'bg-green-500/20 text-green-400' : feat.access_level === 'view' ? 'bg-blue-500/20 text-blue-400' : 'bg-[#334155] text-[#64748b]')}>
                              {feat.access_level === 'edit' ? 'Full Access' : feat.access_level === 'view' ? 'View Only' : 'No Access'}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {showEditModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-[#111827] rounded-xl w-full max-w-lg border border-[#334155] my-8">
            <div className="flex justify-between items-center p-4 border-b border-[#334155]">
              <h3 className="text-lg font-semibold text-white">Edit Organization Profile</h3>
              <button onClick={() => setShowEditModal(false)} className="text-[#64748b] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-4 space-y-3 max-h-[70vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <input type="text" placeholder="Organization Name *" value={editForm.name || ''} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white col-span-2" required />
                <input type="text" placeholder="Legal Name" value={editForm.legal_name || ''} onChange={(e) => setEditForm({ ...editForm, legal_name: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                <input type="text" placeholder="Sector" value={editForm.sector || ''} onChange={(e) => setEditForm({ ...editForm, sector: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                <input type="text" placeholder="Country" value={editForm.hq_country || ''} onChange={(e) => setEditForm({ ...editForm, hq_country: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                <input type="text" placeholder="City" value={editForm.hq_city || ''} onChange={(e) => setEditForm({ ...editForm, hq_city: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                <input type="text" placeholder="Address" value={editForm.hq_address || ''} onChange={(e) => setEditForm({ ...editForm, hq_address: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white col-span-2" />
                <input type="email" placeholder="Primary Email" value={editForm.primary_email || ''} onChange={(e) => setEditForm({ ...editForm, primary_email: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                <input type="text" placeholder="Primary Phone" value={editForm.primary_phone || ''} onChange={(e) => setEditForm({ ...editForm, primary_phone: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                <input type="text" placeholder="Website" value={editForm.website || ''} onChange={(e) => setEditForm({ ...editForm, website: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white col-span-2" />
                <textarea placeholder="Description" value={editForm.description || ''} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} rows={3} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white col-span-2" />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2 bg-[#1f2937] rounded-lg text-[#94a3b8]">Cancel</button>
                <button type="submit" disabled={saving} className="px-4 py-2 bg-[#3b82f6] rounded-lg text-white flex items-center gap-2 disabled:opacity-60">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
