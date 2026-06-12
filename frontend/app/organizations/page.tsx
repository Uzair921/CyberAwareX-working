'use client';

import { useState, useEffect } from 'react';
import Layout from '@/components/Layout';
import { organizationsAPI } from '@/lib/api';
import {
  Building2, Plus, Search, Filter, Edit, Trash2, Eye,
  Grid3x3, Table as TableIcon, Download, X, MapPin, Mail,
  Globe, Users, GitBranch, TrendingUp, Calendar, CheckCircle,
  AlertCircle, ChevronDown, SlidersHorizontal, BarChart3, FileText
} from 'lucide-react';
import toast from 'react-hot-toast';
import Link from 'next/link';

export default function OrganizationsPage() {
  const [organizations, setOrganizations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [viewMode, setViewMode] = useState('table');
  const [showModal, setShowModal] = useState(false);
  const [editingOrg, setEditingOrg] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [groupBy, setGroupBy] = useState('');
  const [filters, setFilters] = useState({
    sector: '', status: '', entity_type: '', country: '', is_multinational: '', established_year: ''
  });
  const [customSector, setCustomSector] = useState('');
  const [showCustomSector, setShowCustomSector] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    legal_name: '',
    display_name: '',
    entity_type: 'company',
    sector: '',
    custom_sector: '',
    classification_type: 'private',
    hq_country: '',
    hq_city: '',
    hq_address: '',
    primary_email: '',
    secondary_email: '',
    primary_phone: '',
    mobile: '',
    website: '',
    is_multinational: false,
    established_year: new Date().getFullYear(),
    is_active: true,
    description: '',
    notes: ''
  });

  const sectors = [
    'IT / Software', 'Cybersecurity', 'Banking', 'Finance', 'Insurance', 'Accounting',
    'Healthcare', 'Hospital', 'Medical Devices', 'Pharmaceuticals', 'Education',
    'University / College', 'Government', 'Public Sector', 'Defense', 'Energy', 'Oil & Gas',
    'Engineering', 'Industrial / Manufacturing', 'Civil Engineering & Construction',
    'Airlines & Aviation', 'Logistics & Supply Chain', 'Transportation', 'Retail', 'E-commerce',
    'Telecom', 'Media', 'Marketing', 'Management Consulting', 'HR / Staffing', 'Legal',
    'Real Estate', 'Agriculture', 'Veterinary / Vet Management', 'Hospitality', 'Non-Profit', 'Research'
  ];

  const countries = [
    'Pakistan', 'UAE', 'United Kingdom', 'USA', 'Canada', 'Australia', 'India',
    'Saudi Arabia', 'Qatar', 'Oman', 'Bahrain', 'Kuwait', 'Germany', 'France', 'Japan', 'China'
  ];

  const entityTypes = [
    { value: 'company', label: 'Company' },
    { value: 'organization', label: 'Organization' },
    { value: 'institute', label: 'Institute' },
    { value: 'government_department', label: 'Government Department' },
    { value: 'ngo', label: 'NGO' },
    { value: 'individual', label: 'Individual' }
  ];

  const classificationTypes = [
    { value: 'private', label: 'Private' },
    { value: 'public', label: 'Public' },
    { value: 'government', label: 'Government' },
    { value: 'semi_government', label: 'Semi-Government' },
    { value: 'non_profit', label: 'Non-Profit' },
    { value: 'educational', label: 'Educational' }
  ];

  useEffect(() => { fetchOrganizations(); }, []);

  const fetchOrganizations = async () => {
    try {
      const response = await organizationsAPI.getAll();
      setOrganizations(response.data);
    } catch (error) {
      toast.error('Failed to fetch organizations');
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (org) => {
    setEditingOrg(org);
    setFormData({
      name: org.name || '',
      legal_name: org.legal_name || '',
      display_name: org.display_name || '',
      entity_type: org.entity_type || 'company',
      sector: org.sector || '',
      custom_sector: org.custom_sector || '',
      classification_type: org.classification_type || 'private',
      hq_country: org.hq_country || '',
      hq_city: org.hq_city || '',
      hq_address: org.hq_address || '',
      primary_email: org.primary_email || '',
      secondary_email: org.secondary_email || '',
      primary_phone: org.primary_phone || '',
      mobile: org.mobile || '',
      website: org.website || '',
      is_multinational: org.is_multinational || false,
      established_year: org.established_year || new Date().getFullYear(),
      is_active: org.is_active !== undefined ? org.is_active : true,
      description: org.description || '',
      notes: org.notes || ''
    });
    setShowCustomSector(false);
    setCustomSector('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    let websiteUrl = formData.website;
    if (websiteUrl && !websiteUrl.startsWith('http')) websiteUrl = 'https://' + websiteUrl;

    const submitData = {
      ...formData,
      website: websiteUrl,
      sector: showCustomSector ? customSector : formData.sector,
      custom_sector: showCustomSector ? customSector : ''
    };

    try {
      if (editingOrg) {
        await organizationsAPI.update(editingOrg.id, submitData);
        toast.success('Organization updated successfully');
      } else {
        await organizationsAPI.create(submitData);
        toast.success('Organization created successfully');
      }
      setShowModal(false);
      setEditingOrg(null);
      setFormData({
        name: '', legal_name: '', display_name: '', entity_type: 'company', sector: '',
        custom_sector: '', classification_type: 'private', hq_country: '', hq_city: '',
        hq_address: '', primary_email: '', secondary_email: '', primary_phone: '',
        mobile: '', website: '', is_multinational: false, established_year: new Date().getFullYear(),
        is_active: true, description: '', notes: ''
      });
      setCustomSector('');
      setShowCustomSector(false);
      fetchOrganizations();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Operation failed');
    }
  };

  const handleDelete = async (id, name) => {
    if (confirm(`Delete "${name}"?`)) {
      try { await organizationsAPI.delete(id); toast.success('Deleted'); fetchOrganizations(); }
      catch (error) { toast.error('Failed'); }
    }
  };

  const handleExport = () => {
    const csvData = filteredOrgs.map((org) => ({
      'Name': org.name, 'Sector': org.sector || '', 'Country': org.hq_country || '',
      'Branches': org.total_branches || 0, 'Departments': org.total_departments || 0,
      'Users': org.total_users || 0, 'Multinational': org.is_multinational ? 'Yes' : 'No',
      'Status': org.is_active ? 'Active' : 'Inactive'
    }));

    if (csvData.length === 0) { toast.error('No data to export'); return; }

    const headers = Object.keys(csvData[0]);
    const csv = [headers, ...csvData.map(row => headers.map(h => row[h]).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `organizations_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Export completed');
  };

  const applyFilters = () => {
    let filtered = [...organizations];
    if (filters.sector) filtered = filtered.filter(o => o.sector === filters.sector);
    if (filters.status) filtered = filtered.filter(o => filters.status === 'active' ? o.is_active : !o.is_active);
    if (filters.entity_type) filtered = filtered.filter(o => o.entity_type === filters.entity_type);
    if (filters.country) filtered = filtered.filter(o => o.hq_country === filters.country);
    if (filters.is_multinational) filtered = filtered.filter(o => o.is_multinational === (filters.is_multinational === 'yes'));
    if (filters.established_year) filtered = filtered.filter(o => o.established_year === parseInt(filters.established_year));
    return filtered;
  };

  const getGroupedOrgs = () => {
    let filtered = applyFilters();
    if (search) {
      filtered = filtered.filter(o =>
        o.name?.toLowerCase().includes(search.toLowerCase()) ||
        o.sector?.toLowerCase().includes(search.toLowerCase()) ||
        o.hq_country?.toLowerCase().includes(search.toLowerCase())
      );
    }

    if (groupBy === 'sector') {
      const grouped = {};
      filtered.forEach(org => { const key = org.sector || 'Other'; if (!grouped[key]) grouped[key] = []; grouped[key].push(org); });
      return Object.entries(grouped);
    } else if (groupBy === 'country') {
      const grouped = {};
      filtered.forEach(org => { const key = org.hq_country || 'Other'; if (!grouped[key]) grouped[key] = []; grouped[key].push(org); });
      return Object.entries(grouped);
    } else if (groupBy === 'status') {
      const grouped = { 'Active': [], 'Inactive': [] };
      filtered.forEach(org => { org.is_active ? grouped['Active'].push(org) : grouped['Inactive'].push(org); });
      return Object.entries(grouped);
    }
    return [['All', filtered]];
  };

  const filteredOrgs = applyFilters().filter(o =>
    o.name?.toLowerCase().includes(search.toLowerCase()) ||
    o.sector?.toLowerCase().includes(search.toLowerCase()) ||
    o.hq_country?.toLowerCase().includes(search.toLowerCase())
  );
  const groupedOrgs = getGroupedOrgs();

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="text-[#64748b]">Loading...</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="p-6 space-y-6">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-bold text-white">Organizations</h1><p className="text-[#94A3B8] mt-1">Manage all organizations in your security platform</p></div>
          <button onClick={() => { setEditingOrg(null); setShowModal(true); }} className="flex items-center gap-2 px-4 py-2 bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg text-white"><Plus className="w-4 h-4" />Add Organization</button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]"><p className="text-xs text-[#94A3B8]">Total Orgs</p><p className="text-2xl font-bold text-white">{organizations.length}</p></div>
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]"><p className="text-xs text-[#94A3B8]">Active</p><p className="text-2xl font-bold text-green-500">{organizations.filter(o => o.is_active).length}</p></div>
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]"><p className="text-xs text-[#94A3B8]">Multinational</p><p className="text-2xl font-bold text-[#06B6D4]">{organizations.filter(o => o.is_multinational).length}</p></div>
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]"><p className="text-xs text-[#94A3B8]">Total Users</p><p className="text-2xl font-bold text-white">{organizations.reduce((sum, o) => sum + (o.total_users || 0), 0)}</p></div>
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]"><p className="text-xs text-[#94A3B8]">Departments</p><p className="text-2xl font-bold text-white">{organizations.reduce((sum, o) => sum + (o.total_departments || 0), 0)}</p></div>
        </div>

        {/* Search and Filters Bar */}
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-[200px]"><div className="relative"><Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#94A3B8]" /><input type="text" placeholder="Search by name, sector, country..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full pl-10 pr-4 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div></div>
          <button onClick={() => setShowFilters(!showFilters)} className={`flex items-center gap-2 px-4 py-2 border rounded-lg ${showFilters ? 'bg-[#3B82F6] text-white' : 'bg-[#1F2937] text-[#94A3B8] hover:text-white'}`}><Filter className="w-4 h-4" />Filter</button>
          <button onClick={() => setShowAdvancedFilters(!showAdvancedFilters)} className="flex items-center gap-2 px-4 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-[#94A3B8] hover:text-white"><SlidersHorizontal className="w-4 h-4" />Advanced</button>
          <select value={groupBy} onChange={(e) => setGroupBy(e.target.value)} className="px-4 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white"><option value="">Group By</option><option value="sector">Sector</option><option value="country">Country</option><option value="status">Status</option></select>
          <button onClick={handleExport} className="flex items-center gap-2 px-4 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-[#94A3B8] hover:text-white"><Download className="w-4 h-4" />Export</button>
          <div className="flex gap-1 bg-[#1F2937] border border-[#334155] rounded-lg p-1"><button onClick={() => setViewMode('table')} className={`p-2 rounded ${viewMode === 'table' ? 'bg-[#3B82F6] text-white' : 'text-[#94A3B8]'}`}><TableIcon className="w-4 h-4" /></button><button onClick={() => setViewMode('grid')} className={`p-2 rounded ${viewMode === 'grid' ? 'bg-[#3B82F6] text-white' : 'text-[#94A3B8]'}`}><Grid3x3 className="w-4 h-4" /></button></div>
        </div>

        {/* Filter Panel */}
        {showFilters && (<div className="bg-[#1F2937] rounded-lg p-4 border border-[#334155]"><div className="grid grid-cols-2 md:grid-cols-4 gap-4"><div><label className="block text-xs text-[#94A3B8] mb-1">Sector</label><select value={filters.sector} onChange={(e) => setFilters({...filters, sector: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white"><option value="">All</option>{sectors.slice(0, 20).map(s => <option key={s} value={s}>{s}</option>)}</select></div><div><label className="block text-xs text-[#94A3B8] mb-1">Status</label><select value={filters.status} onChange={(e) => setFilters({...filters, status: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white"><option value="">All</option><option value="active">Active</option><option value="inactive">Inactive</option></select></div><div><label className="block text-xs text-[#94A3B8] mb-1">Entity Type</label><select value={filters.entity_type} onChange={(e) => setFilters({...filters, entity_type: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white"><option value="">All</option>{entityTypes.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</select></div><div><label className="block text-xs text-[#94A3B8] mb-1">Country</label><select value={filters.country} onChange={(e) => setFilters({...filters, country: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white"><option value="">All</option>{countries.map(c => <option key={c} value={c}>{c}</option>)}</select></div></div><button onClick={() => setFilters({ sector: '', status: '', entity_type: '', country: '', is_multinational: '', established_year: '' })} className="mt-3 text-sm text-[#3B82F6]">Clear Filters</button></div>)}

        {/* Advanced Filter Panel */}
        {showAdvancedFilters && (<div className="bg-[#1F2937] rounded-lg p-4 border border-[#334155]"><div className="grid grid-cols-2 md:grid-cols-3 gap-4"><div><label className="block text-xs text-[#94A3B8] mb-1">Multinational</label><select value={filters.is_multinational} onChange={(e) => setFilters({...filters, is_multinational: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white"><option value="">All</option><option value="yes">Yes</option><option value="no">No</option></select></div><div><label className="block text-xs text-[#94A3B8] mb-1">Established Year</label><select value={filters.established_year} onChange={(e) => setFilters({...filters, established_year: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white"><option value="">Any</option>{[2025,2024,2023,2022,2021,2020,2019,2018,2017,2016,2015,2010,2005,2000].map(y => <option key={y} value={y}>{y}</option>)}</select></div></div></div>)}

        {/* Results Count */}
        <div className="text-sm text-[#94A3B8]">Showing {filteredOrgs.length} of {organizations.length} organizations</div>

        {/* Organizations List */}
        {groupedOrgs.map(([groupName, groupOrgs]) => (
          <div key={groupName} className="mb-6">
            {groupBy && <h3 className="text-lg font-semibold text-white mb-3 flex items-center gap-2"><BarChart3 className="w-4 h-4 text-[#3B82F6]" />{groupName} ({groupOrgs.length})</h3>}
            {viewMode === 'table' ? (
              <div className="bg-[#111827] rounded-xl border border-[#334155] overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="border-b border-[#334155] bg-[#1F2937]"><tr className="text-left"><th className="px-6 py-3 text-xs text-[#94A3B8]">Organization</th><th className="px-6 py-3 text-xs text-[#94A3B8]">Sector</th><th className="px-6 py-3 text-xs text-[#94A3B8]">Country</th><th className="px-6 py-3 text-xs text-[#94A3B8]">Branches</th><th className="px-6 py-3 text-xs text-[#94A3B8]">Depts</th><th className="px-6 py-3 text-xs text-[#94A3B8]">Users</th><th className="px-6 py-3 text-xs text-[#94A3B8]">Multinational</th><th className="px-6 py-3 text-xs text-[#94A3B8]">Status</th><th className="px-6 py-3 text-xs text-[#94A3B8]">Actions</th></tr></thead>
                    <tbody>{groupOrgs.map(org => (<tr key={org.id} className="border-b border-[#334155] hover:bg-[#1F2937]/50 transition-colors"><td className="px-6 py-4"><Link href={`/organizations/${org.id}`} className="flex items-center gap-3 group"><div className="w-8 h-8 rounded-lg bg-[#3B82F6]/20 flex items-center justify-center"><Building2 className="w-4 h-4 text-[#3B82F6]" /></div><span className="text-white font-medium group-hover:text-[#3B82F6]">{org.name}</span></Link></td><td className="px-6 py-4 text-sm text-[#94A3B8]">{org.sector || '-'}</td><td className="px-6 py-4 text-sm text-[#94A3B8]">{org.hq_country || '-'}</td><td className="px-6 py-4 text-sm text-white">{org.total_branches || 0}</td><td className="px-6 py-4 text-sm text-white">{org.total_departments || 0}</td><td className="px-6 py-4 text-sm text-white">{org.total_users || 0}</td><td className="px-6 py-4">{org.is_multinational ? <Globe className="w-4 h-4 text-[#06B6D4]" /> : '-'}</td><td className="px-6 py-4"><span className={`text-xs px-2 py-1 rounded-full ${org.is_active ? 'bg-green-500/20 text-green-500' : 'bg-red-500/20 text-red-500'}`}>{org.is_active ? 'Active' : 'Inactive'}</span></td><td className="px-6 py-4"><div className="flex gap-2"><Link href={`/organizations/${org.id}`}><button className="p-1 hover:bg-[#1F2937] rounded"><Eye className="w-4 h-4 text-[#94A3B8]" /></button></Link><button onClick={() => handleEdit(org)} className="p-1 hover:bg-[#1F2937] rounded"><Edit className="w-4 h-4 text-[#94A3B8]" /></button><button onClick={() => handleDelete(org.id, org.name)} className="p-1 hover:bg-red-500/20 rounded"><Trash2 className="w-4 h-4 text-red-500" /></button></div></td></tr>))}</tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{groupOrgs.map(org => (<Link href={`/organizations/${org.id}`} key={org.id}><div className="bg-[#111827] rounded-xl p-4 border border-[#334155] hover:border-[#3B82F6] transition-all"><div className="flex items-start justify-between mb-3"><div className="flex items-center gap-3"><div className="w-10 h-10 rounded-lg bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] flex items-center justify-center"><Building2 className="w-5 h-5 text-white" /></div><div><h3 className="font-semibold text-white">{org.name}</h3><p className="text-xs text-[#94A3B8]">{org.sector || 'Not specified'}</p></div></div><span className={`text-xs px-2 py-1 rounded-full ${org.is_active ? 'bg-green-500/20 text-green-500' : 'bg-red-500/20 text-red-500'}`}>{org.is_active ? 'Active' : 'Inactive'}</span></div><div className="flex justify-between text-xs text-[#94A3B8] mb-2"><span>📍 {org.hq_country || 'No country'}</span><span>📧 {org.primary_email || 'No email'}</span></div><div className="flex justify-between pt-3 border-t border-[#334155] text-xs"><span className="text-white">🏢 {org.total_branches || 0} Branches</span><span className="text-white">📁 {org.total_departments || 0} Depts</span><span className="text-white">👥 {org.total_users || 0} Users</span></div></div></Link>))}</div>
            )}
          </div>
        ))}

        {/* Complete Add/Edit Organization Modal */}
        {showModal && (
          <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 overflow-y-auto">
            <div className="bg-[#111827] rounded-xl w-full max-w-3xl max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-[#111827] border-b border-[#334155] p-4 flex justify-between">
                <h3 className="text-xl font-semibold text-white">{editingOrg ? 'Edit Organization' : 'Add Organization'}</h3>
                <button onClick={() => setShowModal(false)}><X className="w-5 h-5 text-[#94A3B8]" /></button>
              </div>
              <form onSubmit={handleSubmit} className="p-6 space-y-6">
                {/* Basic Information Section */}
                <div className="bg-[#1F2937] rounded-lg p-4">
                  <h4 className="text-md font-semibold text-white mb-4 flex items-center gap-2"><Building2 className="w-4 h-4 text-[#3B82F6]" />Basic Information</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div><label className="block text-xs text-[#94A3B8] mb-1">Organization Name *</label><input type="text" required value={formData.name} onChange={(e) => setFormData({...formData, name: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white" /></div>
                    <div><label className="block text-xs text-[#94A3B8] mb-1">Legal Name</label><input type="text" value={formData.legal_name} onChange={(e) => setFormData({...formData, legal_name: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white" /></div>
                    <div><label className="block text-xs text-[#94A3B8] mb-1">Display Name</label><input type="text" value={formData.display_name} onChange={(e) => setFormData({...formData, display_name: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white" /></div>
                    <div><label className="block text-xs text-[#94A3B8] mb-1">Entity Type</label><select value={formData.entity_type} onChange={(e) => setFormData({...formData, entity_type: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white">{entityTypes.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</select></div>
                    <div><label className="block text-xs text-[#94A3B8] mb-1">Classification</label><select value={formData.classification_type} onChange={(e) => setFormData({...formData, classification_type: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white">{classificationTypes.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}</select></div>
                    <div><label className="block text-xs text-[#94A3B8] mb-1">Established Year</label><input type="number" value={formData.established_year} onChange={(e) => setFormData({...formData, established_year: parseInt(e.target.value)})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white" /></div>
                  </div>
                </div>

                {/* Sector Section */}
                <div className="bg-[#1F2937] rounded-lg p-4">
                  <h4 className="text-md font-semibold text-white mb-4 flex items-center gap-2"><TrendingUp className="w-4 h-4 text-[#3B82F6]" />Sector & Industry</h4>
                  <div className="space-y-3">
                    {!showCustomSector ? (
                      <div className="flex gap-2">
                        <select value={formData.sector} onChange={(e) => setFormData({...formData, sector: e.target.value})} className="flex-1 px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white"><option value="">Select Sector</option>{sectors.map(s => <option key={s} value={s}>{s}</option>)}</select>
                        <button type="button" onClick={() => setShowCustomSector(true)} className="px-3 py-2 bg-[#3B82F6] rounded-lg text-white text-sm whitespace-nowrap">+ Custom Sector</button>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <input type="text" placeholder="Enter custom sector name" value={customSector} onChange={(e) => setCustomSector(e.target.value)} className="flex-1 px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white" required />
                        <button type="button" onClick={() => { setShowCustomSector(false); setCustomSector(''); }} className="px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-[#94A3B8]">Cancel</button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Location Section */}
                <div className="bg-[#1F2937] rounded-lg p-4">
                  <h4 className="text-md font-semibold text-white mb-4 flex items-center gap-2"><MapPin className="w-4 h-4 text-[#3B82F6]" />Location</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div><label className="block text-xs text-[#94A3B8] mb-1">Country</label><select value={formData.hq_country} onChange={(e) => setFormData({...formData, hq_country: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white"><option value="">Select Country</option>{countries.map(c => <option key={c} value={c}>{c}</option>)}</select></div>
                    <div><label className="block text-xs text-[#94A3B8] mb-1">City</label><input type="text" value={formData.hq_city} onChange={(e) => setFormData({...formData, hq_city: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white" /></div>
                    <div className="col-span-2"><label className="block text-xs text-[#94A3B8] mb-1">Address</label><textarea rows={2} value={formData.hq_address} onChange={(e) => setFormData({...formData, hq_address: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white" /></div>
                    <div className="col-span-2"><label className="flex items-center gap-2"><input type="checkbox" checked={formData.is_multinational} onChange={(e) => setFormData({...formData, is_multinational: e.target.checked})} className="rounded border-[#334155] bg-[#111827] text-[#3B82F6]" /><span className="text-sm text-[#94A3B8]">This is a multinational organization</span></label></div>
                  </div>
                </div>

                {/* Contact Section */}
                <div className="bg-[#1F2937] rounded-lg p-4">
                  <h4 className="text-md font-semibold text-white mb-4 flex items-center gap-2"><Mail className="w-4 h-4 text-[#3B82F6]" />Contact Information</h4>
                  <div className="grid grid-cols-2 gap-4">
                    <div><label className="block text-xs text-[#94A3B8] mb-1">Primary Email</label><input type="email" value={formData.primary_email} onChange={(e) => setFormData({...formData, primary_email: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white" /></div>
                    <div><label className="block text-xs text-[#94A3B8] mb-1">Secondary Email</label><input type="email" value={formData.secondary_email} onChange={(e) => setFormData({...formData, secondary_email: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white" /></div>
                    <div><label className="block text-xs text-[#94A3B8] mb-1">Primary Phone</label><input type="text" value={formData.primary_phone} onChange={(e) => setFormData({...formData, primary_phone: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white" /></div>
                    <div><label className="block text-xs text-[#94A3B8] mb-1">Mobile Number</label><input type="text" value={formData.mobile} onChange={(e) => setFormData({...formData, mobile: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white" /></div>
                    <div className="col-span-2"><label className="block text-xs text-[#94A3B8] mb-1">Website</label><input type="text" value={formData.website} onChange={(e) => setFormData({...formData, website: e.target.value})} placeholder="example.com" className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white" /></div>
                  </div>
                </div>

                {/* Description & Notes */}
                <div className="bg-[#1F2937] rounded-lg p-4">
                  <h4 className="text-md font-semibold text-white mb-4 flex items-center gap-2"><FileText className="w-4 h-4 text-[#3B82F6]" />Additional Information</h4>
                  <div className="space-y-4">
                    <div><label className="block text-xs text-[#94A3B8] mb-1">Description</label><textarea rows={3} value={formData.description} onChange={(e) => setFormData({...formData, description: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white" placeholder="Brief description of the organization" /></div>
                    <div><label className="block text-xs text-[#94A3B8] mb-1">Notes</label><textarea rows={2} value={formData.notes} onChange={(e) => setFormData({...formData, notes: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white" placeholder="Internal notes about the organization" /></div>
                  </div>
                </div>

                {/* Status */}
                <div className="bg-[#1F2937] rounded-lg p-4">
                  <h4 className="text-md font-semibold text-white mb-4 flex items-center gap-2"><CheckCircle className="w-4 h-4 text-[#3B82F6]" />Status</h4>
                  <label className="flex items-center gap-2"><input type="checkbox" checked={formData.is_active} onChange={(e) => setFormData({...formData, is_active: e.target.checked})} className="rounded border-[#334155] bg-[#111827] text-[#3B82F6]" /><span className="text-sm text-[#94A3B8]">Organization is active</span></label>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-[#334155]">
                  <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-[#1F2937] rounded-lg text-[#94A3B8] hover:text-white">Cancel</button>
                  <button type="submit" className="px-4 py-2 bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg text-white transition-colors">{editingOrg ? 'Update Organization' : 'Create Organization'}</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
