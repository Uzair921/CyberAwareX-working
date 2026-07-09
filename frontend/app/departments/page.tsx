'use client';

import { useState, useEffect } from 'react';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import { Building2, Search, Plus, Eye, Edit, Trash2, Users, X, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';
import Link from 'next/link';

interface Department {
  id: string;
  name: string;
  code: string;
  description: string;
  organization_id: string;
  organization_name?: string;
  manager_name: string;
  total_employees: number;
  is_active: boolean;
  created_at: string;
}

export default function DepartmentsPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState('name_asc');
  const [viewMode, setViewMode] = useState('grid');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState({
    name: '', code: '', description: '',
    manager_name: '', manager_email: '', contact_phone: '', email: '',
  });

  useEffect(() => {
    fetchDepartments();
  }, []);

  const fetchDepartments = async () => {
    try {
      const response = await api.get('/api/v1/departments/');
      setDepartments(response.data || []);
    } catch (error) {
      console.error('Fetch error:', error);
      toast.error('Failed to fetch departments');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateDepartment = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      await api.post('/api/v1/departments/', createForm);
      toast.success('Department created successfully');
      setShowCreateModal(false);
      setCreateForm({ name: '', code: '', description: '', manager_name: '', manager_email: '', contact_phone: '', email: '' });
      fetchDepartments();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to create department');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteDepartment = async (deptId: string) => {
    if (!confirm('Delete this department?')) return;
    try {
      await api.delete(`/api/v1/departments/${deptId}`);
      toast.success('Department deleted');
      fetchDepartments();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to delete department');
    }
  };

  const filteredDepts = departments
    .filter(dept =>
      dept.name?.toLowerCase().includes(search.toLowerCase()) ||
      dept.code?.toLowerCase().includes(search.toLowerCase()) ||
      dept.organization_name?.toLowerCase().includes(search.toLowerCase())
    )
    .filter(dept => !statusFilter || (statusFilter === 'active' ? dept.is_active : !dept.is_active))
    .sort((a, b) => {
      if (sortBy === 'name_asc') return (a.name || '').localeCompare(b.name || '');
      if (sortBy === 'name_desc') return (b.name || '').localeCompare(a.name || '');
      if (sortBy === 'employees_desc') return (b.total_employees || 0) - (a.total_employees || 0);
      if (sortBy === 'newest') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      return 0;
    });

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="text-[#64748b]">Loading departments...</div>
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
            <h1 className="text-2xl font-bold text-white">Departments</h1>
            <p className="text-[#94A3B8] mt-1">Manage all departments across organizations</p>
          </div>
          <button onClick={() => setShowCreateModal(true)} className="flex items-center gap-2 px-4 py-2 bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg text-white transition-colors">
            <Plus className="w-4 h-4" /> Add Department
          </button>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
            <p className="text-xs text-[#94A3B8]">Total Departments</p>
            <p className="text-2xl font-bold text-white">{departments.length}</p>
          </div>
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
            <p className="text-xs text-[#94A3B8]">Active</p>
            <p className="text-2xl font-bold text-green-500">{departments.filter(d => d.is_active).length}</p>
          </div>
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
            <p className="text-xs text-[#94A3B8]">Total Employees</p>
            <p className="text-2xl font-bold text-blue-500">{departments.reduce((sum, d) => sum + (d.total_employees || 0), 0)}</p>
          </div>
        </div>

        {/* Search + Filters */}
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#94A3B8]" />
            <input
              type="text"
              placeholder="Search departments..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white focus:outline-none focus:border-[#3B82F6]"
            />
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white">
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white">
            <option value="name_asc">Name (A-Z)</option>
            <option value="name_desc">Name (Z-A)</option>
            <option value="employees_desc">Most Employees</option>
            <option value="newest">Newest First</option>
          </select>
          <div className="flex bg-[#1F2937] border border-[#334155] rounded-lg overflow-hidden">
            <button onClick={() => setViewMode('grid')} className={`px-3 py-2 text-sm ${viewMode === 'grid' ? 'bg-[#3B82F6] text-white' : 'text-[#94A3B8]'}`}>Grid</button>
            <button onClick={() => setViewMode('table')} className={`px-3 py-2 text-sm ${viewMode === 'table' ? 'bg-[#3B82F6] text-white' : 'text-[#94A3B8]'}`}>Table</button>
          </div>
        </div>

        {/* Departments Grid */}
        {viewMode === 'grid' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredDepts.map((dept) => (
            <div key={dept.id} className="bg-[#111827] rounded-xl p-4 border border-[#334155] hover:border-[#3B82F6] transition-all">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-[#3B82F6]/20 flex items-center justify-center">
                    <Building2 className="w-5 h-5 text-[#3B82F6]" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-white">{dept.name}</h3>
                    <p className="text-xs text-[#94A3B8]">{dept.code || 'No code'}</p>
                  </div>
                </div>
                <span className={`text-xs px-2 py-1 rounded-full ${dept.is_active ? 'bg-green-500/20 text-green-500' : 'bg-red-500/20 text-red-500'}`}>
                  {dept.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>

              <p className="text-sm text-[#94A3B8] mt-2 line-clamp-2">{dept.description || 'No description'}</p>

              <div className="mt-3 flex items-center gap-3 text-xs text-[#94A3B8]">
                <span>🏢 {dept.organization_name || 'N/A'}</span>
                {dept.manager_name && <span>👤 {dept.manager_name}</span>}
              </div>

              <div className="mt-3 pt-3 border-t border-[#334155] flex justify-end gap-2">
                <Link href={`/departments/${dept.id}`}>
                  <button className="p-1.5 hover:bg-[#1F2937] rounded-lg"><Eye className="w-4 h-4 text-[#94A3B8]" /></button>
                </Link>
                <Link href={`/departments/${dept.id}`}>
                  <button className="p-1.5 hover:bg-[#1F2937] rounded-lg"><Edit className="w-4 h-4 text-[#94A3B8]" /></button>
                </Link>
                <button onClick={() => handleDeleteDepartment(dept.id)} className="p-1.5 hover:bg-red-500/20 rounded-lg"><Trash2 className="w-4 h-4 text-red-500" /></button>
              </div>
            </div>
          ))}
        </div>
        )}

        {viewMode === 'table' && (
        <div className="bg-[#111827] rounded-xl border border-[#334155] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-[#334155] bg-[#1F2937]">
                <tr className="text-left">
                  <th className="px-6 py-3 text-xs text-[#94A3B8] uppercase">Department</th>
                  <th className="px-6 py-3 text-xs text-[#94A3B8] uppercase">Code</th>
                  <th className="px-6 py-3 text-xs text-[#94A3B8] uppercase">Manager</th>
                  <th className="px-6 py-3 text-xs text-[#94A3B8] uppercase">Employees</th>
                  <th className="px-6 py-3 text-xs text-[#94A3B8] uppercase">Status</th>
                  <th className="px-6 py-3 text-xs text-[#94A3B8] uppercase">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredDepts.map((dept) => (
                  <tr key={dept.id} className="border-b border-[#334155] hover:bg-[#1F2937]/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <Building2 className="w-4 h-4 text-[#3b82f6]" />
                        <span className="text-white font-medium">{dept.name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-[#94A3B8]">{dept.code || '-'}</td>
                    <td className="px-6 py-4 text-sm text-[#94A3B8]">{dept.manager_name || '-'}</td>
                    <td className="px-6 py-4 text-sm text-[#94A3B8]">{dept.total_employees || 0}</td>
                    <td className="px-6 py-4">
                      <span className={`text-xs px-2 py-1 rounded-full ${dept.is_active ? 'bg-green-500/20 text-green-500' : 'bg-red-500/20 text-red-500'}`}>
                        {dept.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex gap-2">
                        <Link href={`/departments/${dept.id}`}>
                          <button className="p-1 hover:bg-[#1F2937] rounded"><Eye className="w-4 h-4 text-[#94A3B8]" /></button>
                        </Link>
                        <button onClick={() => handleDeleteDepartment(dept.id)} className="p-1 hover:bg-red-500/20 rounded"><Trash2 className="w-4 h-4 text-red-500" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        )}


        {filteredDepts.length === 0 && (
          <div className="text-center py-12 text-[#94A3B8]">No departments found</div>
        )}
      </div>

      {showCreateModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#111827] rounded-xl w-full max-w-md border border-[#334155]">
            <div className="flex justify-between items-center p-4 border-b border-[#334155]">
              <h3 className="text-lg font-semibold text-white">Add Department</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-[#64748b] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateDepartment} className="p-4 space-y-4">
              <div>
                <h4 className="text-white text-sm font-medium mb-3">Department Information</h4>
                <div className="grid grid-cols-2 gap-3">
                  <input type="text" placeholder="Department Name *" value={createForm.name} onChange={(e) => setCreateForm({ ...createForm, name: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white col-span-2" required />
                  <input type="text" placeholder="Code" value={createForm.code} onChange={(e) => setCreateForm({ ...createForm, code: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white col-span-2" />
                  <textarea placeholder="Description" value={createForm.description} onChange={(e) => setCreateForm({ ...createForm, description: e.target.value })} rows={2} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white col-span-2" />
                </div>
              </div>
              <div className="border-t border-[#334155] pt-3">
                <h4 className="text-white text-sm font-medium mb-3">Contact & Management</h4>
                <div className="grid grid-cols-2 gap-3">
                  <input type="email" placeholder="Department Email" value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <input type="text" placeholder="Contact Number" value={createForm.contact_phone} onChange={(e) => setCreateForm({ ...createForm, contact_phone: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <input type="text" placeholder="Manager Name" value={createForm.manager_name} onChange={(e) => setCreateForm({ ...createForm, manager_name: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <input type="email" placeholder="Manager Email" value={createForm.manager_email} onChange={(e) => setCreateForm({ ...createForm, manager_email: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2 border-t border-[#334155]">
                <button type="button" onClick={() => setShowCreateModal(false)} className="px-4 py-2 bg-[#1f2937] rounded-lg text-[#94a3b8]">Cancel</button>
                <button type="submit" disabled={creating} className="px-4 py-2 bg-[#3b82f6] rounded-lg text-white flex items-center gap-2 disabled:opacity-60">
                  {creating && <Loader2 className="w-4 h-4 animate-spin" />}
                  Create Department
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
