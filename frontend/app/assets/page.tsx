'use client';

import { useState, useEffect } from 'react';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import { Server, Search, Plus, Eye, Trash2, X, Loader2, ShieldAlert, Globe, Wifi, Radar } from 'lucide-react';
import toast from 'react-hot-toast';
import Link from 'next/link';

interface Asset {
  id: string;
  name: string;
  asset_tag?: string;
  category?: string;
  asset_type?: string;
  status?: string;
  assigned_to_name?: string;
  department_id?: string;
  department_name?: string;
  ip_address?: string;
  hostname?: string;
  criticality?: string;
  exposure?: string;
  last_seen?: string;
  created_at: string;
}

const CRITICALITY_COLORS: Record<string, string> = {
  critical: 'bg-red-500/20 text-red-400 border-red-500/30',
  high: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
  medium: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  low: 'bg-green-500/20 text-green-400 border-green-500/30',
};

const EXPOSURE_LABELS: Record<string, string> = {
  internet_facing: 'Internet-Facing',
  internal: 'Internal',
  dmz: 'DMZ',
};

const STATUS_COLORS: Record<string, string> = {
  active: 'bg-green-500/20 text-green-400',
  in_repair: 'bg-yellow-500/20 text-yellow-400',
  retired: 'bg-gray-500/20 text-gray-400',
  lost: 'bg-red-500/20 text-red-400',
};

export default function AssetsPage() {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [criticalityFilter, setCriticalityFilter] = useState('');
  const [exposureFilter, setExposureFilter] = useState('');
  const [stats, setStats] = useState<any>(null);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showDiscoverModal, setShowDiscoverModal] = useState(false);
  const [discovering, setDiscovering] = useState(false);
  const [discoverForm, setDiscoverForm] = useState({
    ip_range: '', ssh_username: '', ssh_password: '', snmp_community: 'public',
  });
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '', category: '', asset_type: '', status: 'active', assigned_to_name: '',
    serial_number: '', vendor: '', location: '',
    ip_address: '', hostname: '', mac_address: '', os_name: '', os_version: '',
    criticality: 'medium', exposure: 'internal',
  });

  useEffect(() => {
    fetchAssets();
    fetchStats();
  }, [search, categoryFilter, statusFilter, criticalityFilter, exposureFilter]);

  const fetchAssets = async () => {
    try {
      const params: any = {};
      if (search) params.search = search;
      if (categoryFilter) params.category = categoryFilter;
      if (statusFilter) params.status = statusFilter;
      if (criticalityFilter) params.criticality = criticalityFilter;
      if (exposureFilter) params.exposure = exposureFilter;
      const res = await api.get('/api/v1/assets/', { params });
      setAssets(res.data || []);
    } catch (error) {
      console.error('Failed to fetch assets:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchStats = async () => {
    try {
      const res = await api.get('/api/v1/assets/stats');
      setStats(res.data);
    } catch (error) {
      console.error('Failed to fetch asset stats:', error);
    }
  };

  const handleCreateAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await api.post('/api/v1/assets/', createForm);
      toast.success('Asset created successfully');
      setShowCreateModal(false);
      setCreateForm({
        name: '', category: '', asset_type: '', status: 'active', assigned_to_name: '',
        serial_number: '', vendor: '', location: '',
        ip_address: '', hostname: '', mac_address: '', os_name: '', os_version: '',
        criticality: 'medium', exposure: 'internal',
      });
      fetchAssets();
      fetchStats();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to create asset');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteAsset = async (assetId: string) => {
    if (!confirm('Delete this asset?')) return;
    try {
      await api.delete(`/api/v1/assets/${assetId}`);
      toast.success('Asset deleted');
      fetchAssets();
      fetchStats();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to delete asset');
    }
  };

  const handleDiscover = async (e: React.FormEvent) => {
    e.preventDefault();
    setDiscovering(true);
    try {
      const payload: any = { ip_range: discoverForm.ip_range };
      if (discoverForm.ssh_username) payload.ssh_username = discoverForm.ssh_username;
      if (discoverForm.ssh_password) payload.ssh_password = discoverForm.ssh_password;
      if (discoverForm.snmp_community) payload.snmp_community = discoverForm.snmp_community;

      const res = await api.post('/api/v1/assets/discover', payload);
      toast.success(`Scan complete: ${res.data.hosts_found} hosts found (${res.data.created} new, ${res.data.updated} updated)`);
      setShowDiscoverModal(false);
      setDiscoverForm({ ip_range: '', ssh_username: '', ssh_password: '', snmp_community: 'public' });
      fetchAssets();
      fetchStats();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Discovery scan failed');
    } finally {
      setDiscovering(false);
    }
  };

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Asset Inventory</h1>
            <p className="text-[#94A3B8] mt-1">Track hardware, software, and infrastructure assets</p>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => setShowDiscoverModal(true)} className="flex items-center gap-2 px-4 py-2 bg-[#1f2937] border border-[#334155] hover:border-[#3b82f6] rounded-lg text-white transition-colors">
              <Radar className="w-4 h-4" /> Discover Assets
            </button>
            <button onClick={() => setShowCreateModal(true)} className="flex items-center gap-2 px-4 py-2 bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg text-white transition-colors">
              <Plus className="w-4 h-4" /> Add Asset
            </button>
          </div>
        </div>

        {stats && (
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
            <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
              <p className="text-2xl font-bold text-white">{stats.total_assets}</p>
              <p className="text-xs text-[#64748b]">Total Assets</p>
            </div>
            <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
              <p className="text-2xl font-bold text-green-400">{stats.active}</p>
              <p className="text-xs text-[#64748b]">Active</p>
            </div>
            <div className="bg-[#111827] rounded-xl p-4 border border-red-500/30">
              <p className="text-2xl font-bold text-red-400">{stats.criticality?.critical || 0}</p>
              <p className="text-xs text-[#64748b]">Critical</p>
            </div>
            <div className="bg-[#111827] rounded-xl p-4 border border-orange-500/30">
              <p className="text-2xl font-bold text-orange-400">{stats.exposure?.internet_facing || 0}</p>
              <p className="text-xs text-[#64748b]">Internet-Facing</p>
            </div>
            <div className="bg-[#111827] rounded-xl p-4 border border-yellow-500/30">
              <p className="text-2xl font-bold text-yellow-400">{stats.stale_assets || 0}</p>
              <p className="text-xs text-[#64748b]">Stale (30d+)</p>
            </div>
            <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
              <p className="text-2xl font-bold text-gray-400">{stats.retired + stats.lost}</p>
              <p className="text-xs text-[#64748b]">Retired/Lost</p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748b]" />
            <input
              type="text"
              placeholder="Search by name, tag, serial, assigned to..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white"
            />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white">
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="in_repair">In Repair</option>
            <option value="retired">Retired</option>
            <option value="lost">Lost</option>
          </select>
          <select value={criticalityFilter} onChange={(e) => setCriticalityFilter(e.target.value)} className="px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white">
            <option value="">All Criticality</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
          <select value={exposureFilter} onChange={(e) => setExposureFilter(e.target.value)} className="px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white">
            <option value="">All Exposure</option>
            <option value="internet_facing">Internet-Facing</option>
            <option value="internal">Internal</option>
            <option value="dmz">DMZ</option>
          </select>
        </div>

        {loading ? (
          <div className="text-center py-12 text-[#94A3B8]">Loading assets...</div>
        ) : assets.length === 0 ? (
          <div className="text-center py-12 text-[#94A3B8]">No assets found. Click "Add Asset" to create one.</div>
        ) : (
          <div className="bg-[#111827] rounded-xl border border-[#334155] overflow-hidden">
            <table className="w-full">
              <thead className="bg-[#1a2332] border-b border-[#334155]">
                <tr>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[#94A3B8]">Name</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[#94A3B8]">Type</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[#94A3B8]">IP / Hostname</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[#94A3B8]">Criticality</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[#94A3B8]">Exposure</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[#94A3B8]">Status</th>
                  <th className="text-left px-4 py-3 text-xs font-medium text-[#94A3B8]">Assigned To</th>
                  <th className="text-right px-4 py-3 text-xs font-medium text-[#94A3B8]">Actions</th>
                </tr>
              </thead>
              <tbody>
                {assets.map((asset) => (
                  <tr key={asset.id} className="border-b border-[#1f2937] hover:bg-[#1a2332] transition-colors">
                    <td className="px-4 py-3">
                      <p className="text-white text-sm font-medium">{asset.name}</p>
                      {asset.asset_tag && <p className="text-[#64748b] text-xs">{asset.asset_tag}</p>}
                    </td>
                    <td className="px-4 py-3 text-sm text-[#94A3B8]">{asset.asset_type || asset.category || '—'}</td>
                    <td className="px-4 py-3 text-sm text-[#94A3B8]">
                      {asset.ip_address || asset.hostname ? (
                        <>
                          <p>{asset.ip_address || '—'}</p>
                          <p className="text-xs text-[#64748b]">{asset.hostname}</p>
                        </>
                      ) : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-1 rounded border ${CRITICALITY_COLORS[asset.criticality || 'medium']}`}>
                        {asset.criticality || 'medium'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-[#94A3B8]">
                      {asset.exposure === 'internet_facing' && <span className="flex items-center gap-1 text-orange-400"><Globe className="w-3 h-3" /> {EXPOSURE_LABELS[asset.exposure]}</span>}
                      {asset.exposure === 'internal' && <span className="flex items-center gap-1"><Wifi className="w-3 h-3" /> Internal</span>}
                      {asset.exposure === 'dmz' && <span className="flex items-center gap-1 text-yellow-400"><ShieldAlert className="w-3 h-3" /> DMZ</span>}
                      {!asset.exposure && '—'}
                    </td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-1 rounded ${STATUS_COLORS[asset.status || 'active']}`}>
                        {asset.status || 'active'}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-[#94A3B8]">{asset.assigned_to_name || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-2">
                        <Link href={`/assets/${asset.id}`} className="p-1.5 hover:bg-[#1f2937] rounded text-[#94A3B8] hover:text-white">
                          <Eye className="w-4 h-4" />
                        </Link>
                        <button onClick={() => handleDeleteAsset(asset.id)} className="p-1.5 hover:bg-[#1f2937] rounded text-[#94A3B8] hover:text-red-400">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {showCreateModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-[#111827] rounded-xl w-full max-w-2xl border border-[#334155] my-8">
            <div className="flex justify-between items-center p-4 border-b border-[#334155]">
              <h3 className="text-lg font-semibold text-white">Add Asset</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-[#64748b] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateAsset} className="p-4 space-y-4 max-h-[70vh] overflow-y-auto">
              <div>
                <h4 className="text-white font-medium mb-2 text-sm">Basic Info</h4>
                <div className="grid grid-cols-2 gap-3">
                  <input type="text" placeholder="Asset Name *" value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white col-span-2" required />
                  <input type="text" placeholder="Category (e.g. Server, License)" value={createForm.category} onChange={(e) => setCreateForm({ ...createForm, category: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <input type="text" placeholder="Type (e.g. Laptop, Firewall)" value={createForm.asset_type} onChange={(e) => setCreateForm({ ...createForm, asset_type: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <select value={createForm.status} onChange={(e) => setCreateForm({ ...createForm, status: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white">
                    <option value="active">Active</option>
                    <option value="in_repair">In Repair</option>
                    <option value="retired">Retired</option>
                    <option value="lost">Lost</option>
                  </select>
                  <input type="text" placeholder="Assigned To (name)" value={createForm.assigned_to_name} onChange={(e) => setCreateForm({ ...createForm, assigned_to_name: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <input type="text" placeholder="Serial Number" value={createForm.serial_number} onChange={(e) => setCreateForm({ ...createForm, serial_number: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <input type="text" placeholder="Vendor" value={createForm.vendor} onChange={(e) => setCreateForm({ ...createForm, vendor: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <input type="text" placeholder="Location" value={createForm.location} onChange={(e) => setCreateForm({ ...createForm, location: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                </div>
              </div>
              <div className="border-t border-[#334155] pt-3">
                <h4 className="text-white font-medium mb-2 text-sm">Network & System (SOC)</h4>
                <div className="grid grid-cols-2 gap-3">
                  <input type="text" placeholder="IP Address" value={createForm.ip_address} onChange={(e) => setCreateForm({ ...createForm, ip_address: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <input type="text" placeholder="Hostname" value={createForm.hostname} onChange={(e) => setCreateForm({ ...createForm, hostname: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <input type="text" placeholder="MAC Address" value={createForm.mac_address} onChange={(e) => setCreateForm({ ...createForm, mac_address: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <input type="text" placeholder="OS Name (e.g. Ubuntu)" value={createForm.os_name} onChange={(e) => setCreateForm({ ...createForm, os_name: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <input type="text" placeholder="OS Version" value={createForm.os_version} onChange={(e) => setCreateForm({ ...createForm, os_version: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <select value={createForm.criticality} onChange={(e) => setCreateForm({ ...createForm, criticality: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white">
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                  <select value={createForm.exposure} onChange={(e) => setCreateForm({ ...createForm, exposure: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white col-span-2">
                    <option value="internal">Internal</option>
                    <option value="internet_facing">Internet-Facing</option>
                    <option value="dmz">DMZ</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowCreateModal(false)} className="px-4 py-2 bg-[#1f2937] rounded-lg text-[#94a3b8]">Cancel</button>
                <button type="submit" disabled={creating} className="px-4 py-2 bg-[#3b82f6] rounded-lg text-white flex items-center gap-2 disabled:opacity-60">
                  {creating && <Loader2 className="w-4 h-4 animate-spin" />}
                  Create Asset
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showDiscoverModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-[#111827] rounded-xl w-full max-w-lg border border-[#334155] my-8">
            <div className="flex justify-between items-center p-4 border-b border-[#334155]">
              <h3 className="text-lg font-semibold text-white flex items-center gap-2"><Radar className="w-5 h-5 text-[#3b82f6]" /> Discover Assets</h3>
              <button onClick={() => setShowDiscoverModal(false)} className="text-[#64748b] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleDiscover} className="p-4 space-y-3">
              <p className="text-[#94a3b8] text-sm">Scans a network range for live hosts and identifies Windows / Linux / Network Devices via port fingerprinting, SNMP, and SSH.</p>
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">IP Range *</label>
                <input type="text" placeholder="e.g. 192.168.1.0/24 or 192.168.1.10" value={discoverForm.ip_range} onChange={(e) => setDiscoverForm({ ...discoverForm, ip_range: e.target.value })} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" required />
              </div>
              <div className="border-t border-[#334155] pt-3">
                <p className="text-xs text-[#64748b] mb-2">Optional: SSH credentials (for deeper Linux host info)</p>
                <div className="grid grid-cols-2 gap-3">
                  <input type="text" placeholder="SSH Username" value={discoverForm.ssh_username} onChange={(e) => setDiscoverForm({ ...discoverForm, ssh_username: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <input type="password" placeholder="SSH Password" value={discoverForm.ssh_password} onChange={(e) => setDiscoverForm({ ...discoverForm, ssh_password: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                </div>
              </div>
              <div className="border-t border-[#334155] pt-3">
                <p className="text-xs text-[#64748b] mb-2">Optional: SNMP community string (for network devices)</p>
                <input type="text" placeholder="public" value={discoverForm.snmp_community} onChange={(e) => setDiscoverForm({ ...discoverForm, snmp_community: e.target.value })} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowDiscoverModal(false)} className="px-4 py-2 bg-[#1f2937] rounded-lg text-[#94a3b8]">Cancel</button>
                <button type="submit" disabled={discovering} className="px-4 py-2 bg-[#3b82f6] rounded-lg text-white flex items-center gap-2 disabled:opacity-60">
                  {discovering && <Loader2 className="w-4 h-4 animate-spin" />}
                  {discovering ? 'Scanning...' : 'Start Scan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
