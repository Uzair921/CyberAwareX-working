'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import { ArrowLeft, Trash2, Save, Loader2, Server, Globe, Wifi, ShieldAlert } from 'lucide-react';
import toast from 'react-hot-toast';
import Link from 'next/link';

interface Department {
  id: string;
  name: string;
}

export default function AssetDetailPage() {
  const { id } = useParams();
  const router = useRouter();

  const [asset, setAsset] = useState<any>(null);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState<any>({});

  useEffect(() => {
    if (id) {
      fetchAsset();
      fetchDepartments();
    }
  }, [id]);

  const fetchAsset = async () => {
    try {
      const res = await api.get(`/api/v1/assets/${id}`);
      setAsset(res.data);
      setFormData(res.data);
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to load asset');
      router.push('/assets');
    } finally {
      setLoading(false);
    }
  };

  const fetchDepartments = async () => {
    try {
      const res = await api.get('/api/v1/departments/');
      setDepartments(res.data || []);
    } catch (error) {
      console.error('Failed to fetch departments:', error);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: any = {
        name: formData.name,
        department_id: formData.department_id || null,
        asset_tag: formData.asset_tag,
        category: formData.category,
        asset_type: formData.asset_type,
        status: formData.status,
        assigned_to_name: formData.assigned_to_name,
        serial_number: formData.serial_number,
        vendor: formData.vendor,
        location: formData.location,
        notes: formData.notes,
        ip_address: formData.ip_address,
        hostname: formData.hostname,
        mac_address: formData.mac_address,
        os_name: formData.os_name,
        os_version: formData.os_version,
        criticality: formData.criticality,
        exposure: formData.exposure,
      };
      const res = await api.put(`/api/v1/assets/${id}`, payload);
      setAsset(res.data);
      toast.success('Asset updated successfully');
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to update asset');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!confirm('Delete this asset? This cannot be undone.')) return;
    try {
      await api.delete(`/api/v1/assets/${id}`);
      toast.success('Asset deleted');
      router.push('/assets');
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to delete asset');
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="text-[#64748b]">Loading asset...</div>
        </div>
      </Layout>
    );
  }

  if (!asset) return null;

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link href="/assets" className="p-2 hover:bg-[#1f2937] rounded-lg text-[#94A3B8]">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <h1 className="text-2xl font-bold text-white flex items-center gap-2">
                <Server className="w-6 h-6 text-[#3b82f6]" />
                {asset.name}
              </h1>
              <p className="text-[#94A3B8] mt-1">
                {asset.asset_tag ? `Tag: ${asset.asset_tag}` : 'No asset tag'}
                {asset.department_name ? ` • ${asset.department_name}` : ''}
              </p>
            </div>
          </div>
          <button onClick={handleDelete} className="flex items-center gap-2 px-4 py-2 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 rounded-lg text-red-400 transition-colors">
            <Trash2 className="w-4 h-4" /> Delete Asset
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
            <p className="text-xs text-[#64748b] mb-1">Criticality</p>
            <p className="text-lg font-semibold text-white capitalize">{asset.criticality || 'medium'}</p>
          </div>
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
            <p className="text-xs text-[#64748b] mb-1">Exposure</p>
            <p className="text-lg font-semibold text-white flex items-center gap-1">
              {asset.exposure === 'internet_facing' && <><Globe className="w-4 h-4 text-orange-400" /> Internet-Facing</>}
              {asset.exposure === 'internal' && <><Wifi className="w-4 h-4" /> Internal</>}
              {asset.exposure === 'dmz' && <><ShieldAlert className="w-4 h-4 text-yellow-400" /> DMZ</>}
            </p>
          </div>
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
            <p className="text-xs text-[#64748b] mb-1">Status</p>
            <p className="text-lg font-semibold text-white capitalize">{asset.status || 'active'}</p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-6">
          <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
            <h3 className="text-white font-medium mb-4">Basic Info</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">Asset Name</label>
                <input type="text" value={formData.name || ''} onChange={(e) => setFormData({ ...formData, name: e.target.value })} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" required />
              </div>
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">Asset Tag</label>
                <input type="text" value={formData.asset_tag || ''} onChange={(e) => setFormData({ ...formData, asset_tag: e.target.value })} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
              </div>
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">Category</label>
                <input type="text" value={formData.category || ''} onChange={(e) => setFormData({ ...formData, category: e.target.value })} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
              </div>
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">Type</label>
                <input type="text" value={formData.asset_type || ''} onChange={(e) => setFormData({ ...formData, asset_type: e.target.value })} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
              </div>
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">Department</label>
                <select value={formData.department_id || ''} onChange={(e) => setFormData({ ...formData, department_id: e.target.value })} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white">
                  <option value="">— None —</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">Status</label>
                <select value={formData.status || 'active'} onChange={(e) => setFormData({ ...formData, status: e.target.value })} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white">
                  <option value="active">Active</option>
                  <option value="in_repair">In Repair</option>
                  <option value="retired">Retired</option>
                  <option value="lost">Lost</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">Assigned To</label>
                <input type="text" value={formData.assigned_to_name || ''} onChange={(e) => setFormData({ ...formData, assigned_to_name: e.target.value })} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
              </div>
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">Serial Number</label>
                <input type="text" value={formData.serial_number || ''} onChange={(e) => setFormData({ ...formData, serial_number: e.target.value })} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
              </div>
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">Vendor</label>
                <input type="text" value={formData.vendor || ''} onChange={(e) => setFormData({ ...formData, vendor: e.target.value })} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
              </div>
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">Location</label>
                <input type="text" value={formData.location || ''} onChange={(e) => setFormData({ ...formData, location: e.target.value })} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
              </div>
            </div>
          </div>

          <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
            <h3 className="text-white font-medium mb-4">Network & System (SOC)</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">IP Address</label>
                <input type="text" value={formData.ip_address || ''} onChange={(e) => setFormData({ ...formData, ip_address: e.target.value })} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
              </div>
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">Hostname</label>
                <input type="text" value={formData.hostname || ''} onChange={(e) => setFormData({ ...formData, hostname: e.target.value })} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
              </div>
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">MAC Address</label>
                <input type="text" value={formData.mac_address || ''} onChange={(e) => setFormData({ ...formData, mac_address: e.target.value })} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
              </div>
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">OS Name</label>
                <input type="text" value={formData.os_name || ''} onChange={(e) => setFormData({ ...formData, os_name: e.target.value })} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
              </div>
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">OS Version</label>
                <input type="text" value={formData.os_version || ''} onChange={(e) => setFormData({ ...formData, os_version: e.target.value })} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
              </div>
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">Criticality</label>
                <select value={formData.criticality || 'medium'} onChange={(e) => setFormData({ ...formData, criticality: e.target.value })} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white">
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-xs text-[#94a3b8] mb-1">Exposure</label>
                <select value={formData.exposure || 'internal'} onChange={(e) => setFormData({ ...formData, exposure: e.target.value })} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white">
                  <option value="internal">Internal</option>
                  <option value="internet_facing">Internet-Facing</option>
                  <option value="dmz">DMZ</option>
                </select>
              </div>
            </div>
          </div>

          <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
            <label className="block text-xs text-[#94a3b8] mb-1">Notes</label>
            <textarea value={formData.notes || ''} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} rows={3} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
          </div>

          <div className="flex justify-end">
            <button type="submit" disabled={saving} className="flex items-center gap-2 px-6 py-2 bg-[#3b82f6] hover:bg-[#2563EB] rounded-lg text-white disabled:opacity-60">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </Layout>
  );
}
