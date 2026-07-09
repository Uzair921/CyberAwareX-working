'use client';

import { useState, useEffect } from 'react';
import Layout from '@/components/Layout';
import { api, API_BASE_URL } from '@/lib/api';
import { PRESET_SECTORS, PRESET_COUNTRIES } from '@/lib/constants';
import ComboBox from '@/components/ComboBox';
import { Building2, Plus, Search, Eye, Edit, Trash2, MapPin, Mail, Globe, Users, CheckCircle, X, Loader2, Power } from 'lucide-react';
import toast from 'react-hot-toast';
import Link from 'next/link';

interface Organization {
  id: string;
  name: string;
  legal_name?: string;
  display_name?: string;
  entity_type?: string;
  sector?: string;
  custom_sector?: string;
  classification_type?: string;
  hq_country?: string;
  hq_city?: string;
  hq_address?: string;
  primary_email?: string;
  secondary_email?: string;
  primary_phone?: string;
  mobile?: string;
  website?: string;
  is_multinational: boolean;
  established_year?: number;
  is_active: boolean;
  description?: string;
  notes?: string;
  total_departments?: number;
  total_users?: number;
  total_branches?: number;
  created_at: string;
}

export default function OrganizationsPage() {
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [sectorFilter, setSectorFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '', legal_name: '', sector: '', hq_country: '', hq_city: '', hq_address: '',
    primary_email: '', primary_phone: '', website: '', established_year: '',
  });

  useEffect(() => {
    fetchOrganizations();
  }, []);

  const fetchOrganizations = async () => {
    try {
      const response = await api.get('/api/v1/organizations/');
      setOrganizations(response.data || []);
    } catch (error) {
      console.error('Fetch error:', error);
      toast.error('Failed to fetch organizations');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateOrganization = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const payload: any = { ...createForm };
      if (payload.established_year) {
        payload.established_year = parseInt(payload.established_year, 10);
      } else {
        delete payload.established_year;
      }
      await api.post('/api/v1/organizations/', payload);
      toast.success('Organization created successfully');
      setShowCreateModal(false);
      setCreateForm({
        name: '', legal_name: '', sector: '', hq_country: '', hq_city: '', hq_address: '',
        primary_email: '', primary_phone: '', website: '', established_year: '',
      });
      fetchOrganizations();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to create organization');
    } finally {
      setCreating(false);
    }
  };

  const handleToggleActive = async (org: any) => {
    try {
      await api.put(`/api/v1/organizations/${org.id}`, { is_active: !org.is_active });
      toast.success(`Organization ${org.is_active ? 'deactivated' : 'activated'}`);
      fetchOrganizations();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to update status');
    }
  };

  const handleDeleteOrg = async (org: any) => {
    if (!confirm(`Permanently delete "${org.name}"? This will also delete all its departments, users, and data. This cannot be undone.`)) return;
    try {
      await api.delete(`/api/v1/organizations/${org.id}`);
      toast.success('Organization deleted');
      fetchOrganizations();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to delete organization');
    }
  };

  const filteredOrgs = organizations.filter(org => {
    const matchesSearch =
      org.name?.toLowerCase().includes(search.toLowerCase()) ||
      org.sector?.toLowerCase().includes(search.toLowerCase()) ||
      org.hq_country?.toLowerCase().includes(search.toLowerCase());
    const matchesSector = !sectorFilter || org.sector === sectorFilter;
    const matchesStatus = !statusFilter || (statusFilter === 'active' ? org.is_active : !org.is_active);
    return matchesSearch && matchesSector && matchesStatus;
  }).sort((a, b) => (a.name || '').localeCompare(b.name || ''));

  const uniqueSectors = Array.from(new Set(organizations.map((o) => o.sector).filter(Boolean)));

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="text-[#64748b]">Loading organizations...</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Organizations</h1>
            <p className="text-[#94A3B8] mt-1">Manage all organizations in your security platform</p>
          </div>
          <button onClick={() => setShowCreateModal(true)} className="flex items-center gap-2 px-4 py-2 bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg text-white transition-colors">
            <Plus className="w-4 h-4" /> Add Organization
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
            <p className="text-xs text-[#94A3B8]">Total Orgs</p>
            <p className="text-2xl font-bold text-white">{organizations.length}</p>
          </div>
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
            <p className="text-xs text-[#94A3B8]">Active</p>
            <p className="text-2xl font-bold text-green-500">{organizations.filter(o => o.is_active).length}</p>
          </div>
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
            <p className="text-xs text-[#94A3B8]">Multinational</p>
            <p className="text-2xl font-bold text-[#06B6D4]">{organizations.filter(o => o.is_multinational).length}</p>
          </div>
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
            <p className="text-xs text-[#94A3B8]">Total Users</p>
            <p className="text-2xl font-bold text-white">{organizations.reduce((sum, o) => sum + (o.total_users || 0), 0)}</p>
          </div>
        </div>

        {/* Search & Filters */}
        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#94A3B8]" />
            <input
              type="text"
              placeholder="Search organizations..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white focus:outline-none focus:border-[#3B82F6]"
            />
          </div>
          <select
            value={sectorFilter}
            onChange={(e) => setSectorFilter(e.target.value)}
            className="px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white focus:outline-none focus:border-[#3B82F6]"
          >
            <option value="">All Sectors</option>
            {uniqueSectors.map((s: any) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white focus:outline-none focus:border-[#3B82F6]"
          >
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>

        {/* Organizations Table */}
        <div className="bg-[#111827] rounded-xl border border-[#334155] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-[#334155] bg-[#1F2937]">
                <tr className="text-left">
                  <th className="px-6 py-3 text-xs text-[#94A3B8] uppercase">Organization</th>
                  <th className="px-6 py-3 text-xs text-[#94A3B8] uppercase">Sector</th>
                  <th className="px-6 py-3 text-xs text-[#94A3B8] uppercase">Country</th>
                  <th className="px-6 py-3 text-xs text-[#94A3B8] uppercase">Users</th>
                  <th className="px-6 py-3 text-xs text-[#94A3B8] uppercase">Depts</th>
                  <th className="px-6 py-3 text-xs text-[#94A3B8] uppercase">Status</th>
                  <th className="px-6 py-3 text-xs text-[#94A3B8] uppercase">Created</th>
                  <th className="px-6 py-3 text-xs text-[#94A3B8] uppercase">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrgs.map((org) => (
                  <tr key={org.id} className="border-b border-[#334155] hover:bg-[#1F2937]/50 transition-colors">
                    <td className="px-6 py-4">
                      <Link href={`/organizations/${org.id}`} className="flex items-center gap-3 group">
                        <div className="w-8 h-8 rounded-lg bg-[#3B82F6]/20 flex items-center justify-center overflow-hidden">
                          {org.logo_url ? (
                            <img src={`${API_BASE_URL}${org.logo_url}`} alt={org.name} className="w-full h-full object-cover" />
                          ) : (
                            <Building2 className="w-4 h-4 text-[#3B82F6]" />
                          )}
                        </div>
                        <span className="text-white font-medium group-hover:text-[#3B82F6]">{org.name}</span>
                      </Link>
                    </td>
                    <td className="px-6 py-4 text-sm text-[#94A3B8]">{org.sector || '-'}</td>
                    <td className="px-6 py-4 text-sm text-[#94A3B8]">{org.hq_country || '-'}</td>
                    <td className="px-6 py-4 text-sm text-white">{org.total_users || 0}</td>
                    <td className="px-6 py-4 text-sm text-white">{org.total_departments || 0}</td>
                    <td className="px-6 py-4">
                      <span className={`text-xs px-2 py-1 rounded-full ${org.is_active ? 'bg-green-500/20 text-green-500' : 'bg-red-500/20 text-red-500'}`}>
                        {org.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-[#94A3B8]">
                      {org.created_at ? new Date(org.created_at).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '-'}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex gap-2">
                        <Link href={`/organizations/${org.id}`}>
                          <button className="p-1 hover:bg-[#1F2937] rounded"><Eye className="w-4 h-4 text-[#94A3B8]" /></button>
                        </Link>
                        <Link href={`/organizations/${org.id}`}>
                          <button className="p-1 hover:bg-[#1F2937] rounded"><Edit className="w-4 h-4 text-[#94A3B8]" /></button>
                        </Link>
                        <button
                          onClick={() => handleToggleActive(org)}
                          title={org.is_active ? 'Deactivate' : 'Activate'}
                          className="p-1 hover:bg-[#1F2937] rounded"
                        >
                          <Power className={`w-4 h-4 ${org.is_active ? 'text-yellow-500' : 'text-green-500'}`} />
                        </button>
                        <button
                          onClick={() => handleDeleteOrg(org)}
                          title="Delete"
                          className="p-1 hover:bg-[#1F2937] rounded"
                        >
                          <Trash2 className="w-4 h-4 text-red-500" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {filteredOrgs.length === 0 && (
          <div className="text-center py-12 text-[#94A3B8]">No organizations found</div>
        )}
      </div>

      {showCreateModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-[#111827] rounded-xl w-full max-w-2xl border border-[#334155] my-8">
            <div className="flex justify-between items-center p-4 border-b border-[#334155]">
              <h3 className="text-lg font-semibold text-white">Add Organization</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-[#64748b] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateOrganization} className="p-4 space-y-4 max-h-[70vh] overflow-y-auto">
              <div>
                <h4 className="text-white font-medium mb-2 text-sm">Organization Details</h4>
                <div className="grid grid-cols-2 gap-3">
                  <input type="text" placeholder="Organization Name *" value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white col-span-2" required />
                  <input type="text" placeholder="Legal Name" value={createForm.legal_name} onChange={(e) => setCreateForm({ ...createForm, legal_name: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <ComboBox value={createForm.sector} onChange={(v) => setCreateForm({ ...createForm, sector: v })} options={PRESET_SECTORS} placeholder="Sector (select or type your own)" className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <ComboBox value={createForm.hq_country} onChange={(v) => setCreateForm({ ...createForm, hq_country: v })} options={PRESET_COUNTRIES} placeholder="Country (select or type your own)" className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <input type="text" placeholder="City" value={createForm.hq_city} onChange={(e) => setCreateForm({ ...createForm, hq_city: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <input type="text" placeholder="Address" value={createForm.hq_address} onChange={(e) => setCreateForm({ ...createForm, hq_address: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white col-span-2" />
                  <input type="email" placeholder="Primary Email" value={createForm.primary_email} onChange={(e) => setCreateForm({ ...createForm, primary_email: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <input type="text" placeholder="Primary Phone" value={createForm.primary_phone} onChange={(e) => setCreateForm({ ...createForm, primary_phone: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <input type="text" placeholder="Website" value={createForm.website} onChange={(e) => setCreateForm({ ...createForm, website: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <input type="number" placeholder="Established Year" value={createForm.established_year} onChange={(e) => setCreateForm({ ...createForm, established_year: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                </div>
              </div>
              <div className="border-t border-[#334155] pt-3">
                <p className="text-[#64748b] text-xs">You can add one or more organization admins after creating the organization, from the organization's detail page.</p>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowCreateModal(false)} className="px-4 py-2 bg-[#1f2937] rounded-lg text-[#94a3b8]">Cancel</button>
                <button type="submit" disabled={creating} className="px-4 py-2 bg-[#3b82f6] rounded-lg text-white flex items-center gap-2 disabled:opacity-60">
                  {creating && <Loader2 className="w-4 h-4 animate-spin" />}
                  Create Organization
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
