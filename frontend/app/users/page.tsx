'use client';

import { useState, useEffect } from 'react';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import { Users, Search, Plus, Eye, Edit, Trash2, Shield, UserCheck, X, Loader2, Upload, AlertCircle, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import Link from 'next/link';

interface User {
  id: string;
  full_name: string;
  username: string;
  email: string;
  employee_id?: string;
  mobile_number?: string;
  organization_id?: string;
  organization_name?: string;
  department_id?: string;
  department_name?: string;
  designation?: string;
  role: string;
  is_active: boolean;
  created_at: string;
}

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [sortBy, setSortBy] = useState('name_asc');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [createForm, setCreateForm] = useState({
    full_name: '', email: '', password: '', role: 'user',
    employee_id: '', status: 'active', secondary_email: '', mobile_number: '',
    office_phone: '', phone_extension: '', location: '',
    department_id: '', designation: '', joining_date: '',
    tags: '', notes: '',
  });
  const [departmentsList, setDepartmentsList] = useState<any[]>([]);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importStep, setImportStep] = useState<'upload' | 'preview'>('upload');
  const [importFile, setImportFile] = useState<File | null>(null);
  const [previewData, setPreviewData] = useState<any>(null);
  const [defaultBehavior, setDefaultBehavior] = useState('unmatched_list');
  const [rowOverrides, setRowOverrides] = useState<Record<number, any>>({});
  const [previewing, setPreviewing] = useState(false);
  const [importing, setImporting] = useState(false);

  useEffect(() => {
    fetchUsers();
    fetchDepartmentsList();
  }, []);

  const fetchDepartmentsList = async () => {
    try {
      const res = await api.get('/api/v1/departments/');
      setDepartmentsList(res.data || []);
    } catch (error) {
      console.error('Failed to fetch departments:', error);
    }
  };

  const fetchUsers = async () => {
    try {
      const response = await api.get('/api/v1/users/');
      setUsers(response.data || []);
    } catch (error) {
      console.error('Fetch error:', error);
      toast.error('Failed to fetch users');
    } finally {
      setLoading(false);
    }
  };

  const handleOpenImportModal = () => {
    setImportStep('upload');
    setImportFile(null);
    setPreviewData(null);
    setRowOverrides({});
    setDefaultBehavior('unmatched_list');
    setShowImportModal(true);
  };

  const handlePreviewImport = async () => {
    if (!importFile) return;
    setPreviewing(true);
    try {
      const formData = new FormData();
      formData.append('file', importFile);
      const res = await api.post('/api/v1/users/bulk-import/preview', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPreviewData(res.data);
      setImportStep('preview');
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to parse file');
    } finally {
      setPreviewing(false);
    }
  };

  const handleRowDepartmentChange = (rowNumber: number, deptName: string) => {
    setRowOverrides({
      ...rowOverrides,
      [rowNumber]: { ...rowOverrides[rowNumber], row_number: rowNumber, department_name: deptName, department_id: null },
    });
  };

  const handleRowSkipToggle = (rowNumber: number) => {
    const current = rowOverrides[rowNumber];
    setRowOverrides({
      ...rowOverrides,
      [rowNumber]: { ...current, row_number: rowNumber, skip: !current?.skip },
    });
  };

  const handleAutoArrange = () => {
    if (!previewData) return;
    const newOverrides: Record<number, any> = {};
    previewData.rows.forEach((row: any) => {
      if (row.department_status === 'unmatched' && defaultBehavior === 'unmatched_list') {
        newOverrides[row.row_number] = { row_number: row.row_number, skip: true };
      }
    });
    setRowOverrides(newOverrides);
    toast.success('Auto-arranged based on selected default behavior');
  };

  const handleConfirmImport = async () => {
    if (!previewData) return;
    setImporting(true);
    try {
      const overrides = Object.values(rowOverrides);
      const res = await api.post('/api/v1/users/bulk-import/commit', {
        session_id: previewData.session_id,
        default_behavior: defaultBehavior,
        overrides,
      });
      toast.success(res.data.message);
      setShowImportModal(false);
      fetchUsers();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to complete import');
    } finally {
      setImporting(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const payload: any = { ...createForm };
      if (!payload.department_id) delete payload.department_id;
      if (!payload.joining_date) delete payload.joining_date;
      await api.post('/api/v1/users/', payload);
      toast.success('User created successfully');
      setShowCreateModal(false);
      setCreateForm({
        full_name: '', email: '', password: '', role: 'user',
        employee_id: '', status: 'active', secondary_email: '', mobile_number: '',
        office_phone: '', phone_extension: '', location: '',
        department_id: '', designation: '', joining_date: '',
        tags: '', notes: '',
      });
      fetchUsers();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to create user');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!confirm('Delete this user?')) return;
    try {
      await api.delete(`/api/v1/users/${userId}`);
      toast.success('User deleted');
      fetchUsers();
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to delete user');
    }
  };

  const filteredUsers = users
    .filter(user =>
      user.full_name?.toLowerCase().includes(search.toLowerCase()) ||
      user.email?.toLowerCase().includes(search.toLowerCase()) ||
      user.designation?.toLowerCase().includes(search.toLowerCase())
    )
    .filter(user => !departmentFilter || user.department_id === departmentFilter)
    .filter(user => !statusFilter || (statusFilter === 'active' ? user.is_active : !user.is_active))
    .filter(user => !roleFilter || user.role === roleFilter)
    .sort((a, b) => {
      if (sortBy === 'name_asc') return (a.full_name || '').localeCompare(b.full_name || '');
      if (sortBy === 'name_desc') return (b.full_name || '').localeCompare(a.full_name || '');
      if (sortBy === 'newest') return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      if (sortBy === 'oldest') return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
      return 0;
    });

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="text-[#64748b]">Loading users...</div>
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
            <h1 className="text-2xl font-bold text-white">Users</h1>
            <p className="text-[#94A3B8] mt-1">Manage all users across organizations</p>
          </div>
          <div className="flex gap-2">
            <button onClick={handleOpenImportModal} className="flex items-center gap-2 px-4 py-2 bg-[#1F2937] border border-[#334155] hover:border-[#3B82F6] rounded-lg text-white transition-colors">
              <Upload className="w-4 h-4" /> Bulk Import
            </button>
            <button onClick={() => setShowCreateModal(true)} className="flex items-center gap-2 px-4 py-2 bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg text-white transition-colors">
              <Plus className="w-4 h-4" /> Add User
            </button>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
            <p className="text-xs text-[#94A3B8]">Total Users</p>
            <p className="text-2xl font-bold text-white">{users.length}</p>
          </div>
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
            <p className="text-xs text-[#94A3B8]">Active</p>
            <p className="text-2xl font-bold text-green-500">{users.filter(u => u.is_active).length}</p>
          </div>
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
            <p className="text-xs text-[#94A3B8]">Org Admins</p>
            <p className="text-2xl font-bold text-blue-500">{users.filter(u => u.role === 'org_admin').length}</p>
          </div>
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
            <p className="text-xs text-[#94A3B8]">Departments</p>
            <p className="text-2xl font-bold text-white">{new Set(users.map(u => u.department_id).filter(Boolean)).size}</p>
          </div>
        </div>

        {/* Search + Filters */}
        <div className="flex flex-wrap gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#94A3B8]" />
            <input
              type="text"
              placeholder="Search users..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-10 pr-4 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white focus:outline-none focus:border-[#3B82F6]"
            />
          </div>
          <select value={departmentFilter} onChange={(e) => setDepartmentFilter(e.target.value)} className="px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white">
            <option value="">All Departments</option>
            {departmentsList.map((d: any) => (<option key={d.id} value={d.id}>{d.name}</option>))}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white">
            <option value="">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white">
            <option value="">All Roles</option>
            <option value="user">Employee</option>
            <option value="org_admin">Org Admin</option>
          </select>
          <select value={sortBy} onChange={(e) => setSortBy(e.target.value)} className="px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white">
            <option value="name_asc">Name (A-Z)</option>
            <option value="name_desc">Name (Z-A)</option>
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
          </select>
        </div>

        {/* Users Table */}
        <div className="bg-[#111827] rounded-xl border border-[#334155] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b border-[#334155] bg-[#1F2937]">
                <tr className="text-left">
                  <th className="px-6 py-3 text-xs text-[#94A3B8] uppercase">User</th>
                  <th className="px-6 py-3 text-xs text-[#94A3B8] uppercase">Email</th>
                  <th className="px-6 py-3 text-xs text-[#94A3B8] uppercase">Department</th>
                  <th className="px-6 py-3 text-xs text-[#94A3B8] uppercase">Designation</th>
                  <th className="px-6 py-3 text-xs text-[#94A3B8] uppercase">Role</th>
                  <th className="px-6 py-3 text-xs text-[#94A3B8] uppercase">Status</th>
                  <th className="px-6 py-3 text-xs text-[#94A3B8] uppercase">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.map((user) => (
                  <tr key={user.id} className="border-b border-[#334155] hover:bg-[#1F2937]/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 rounded-full bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] flex items-center justify-center">
                          <span className="text-xs font-bold text-white">{user.full_name?.charAt(0) || '?'}</span>
                        </div>
                        <span className="text-white font-medium">{user.full_name}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-[#94A3B8]">{user.email}</td>
                    <td className="px-6 py-4 text-sm text-[#94A3B8]">{user.department_name || '-'}</td>
                    <td className="px-6 py-4 text-sm text-[#94A3B8]">{user.designation || '-'}</td>
                    <td className="px-6 py-4">
                      <span className="text-xs px-2 py-1 rounded-full bg-purple-500/20 text-purple-500">{user.role === 'org_admin' ? 'Org Admin' : 'Employee'}</span>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`text-xs px-2 py-1 rounded-full ${user.is_active ? 'bg-green-500/20 text-green-500' : 'bg-red-500/20 text-red-500'}`}>
                        {user.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex gap-2">
                        <Link href={`/users/${user.id}`}>
                          <button className="p-1 hover:bg-[#1F2937] rounded"><Eye className="w-4 h-4 text-[#94A3B8]" /></button>
                        </Link>
                        <button onClick={() => handleDeleteUser(user.id)} className="p-1 hover:bg-red-500/20 rounded"><Trash2 className="w-4 h-4 text-red-500" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {filteredUsers.length === 0 && (
          <div className="text-center py-12 text-[#94A3B8]">No users found</div>
        )}
      </div>

      {showCreateModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#111827] rounded-xl w-full max-w-md border border-[#334155]">
            <div className="flex justify-between items-center p-4 border-b border-[#334155]">
              <h3 className="text-lg font-semibold text-white">Add User</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-[#64748b] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateUser} className="p-4 space-y-5 max-h-[70vh] overflow-y-auto">
              <div>
                <h4 className="text-white text-sm font-medium mb-3">Personal Information</h4>
                <div className="grid grid-cols-2 gap-3">
                  <input type="text" placeholder="Full Name *" value={createForm.full_name} onChange={(e) => setCreateForm({ ...createForm, full_name: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white col-span-2" required />
                  <input type="text" placeholder="Employee ID" value={createForm.employee_id} onChange={(e) => setCreateForm({ ...createForm, employee_id: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <select value={createForm.status} onChange={(e) => setCreateForm({ ...createForm, status: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white">
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                    <option value="on_leave">On Leave</option>
                  </select>
                  <input type="password" placeholder="Password *" value={createForm.password} onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" required />
                  <select value={createForm.role} onChange={(e) => setCreateForm({ ...createForm, role: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white">
                    <option value="user">Employee</option>
                    <option value="org_admin">Org Admin</option>
                  </select>
                </div>
              </div>
              <div className="border-t border-[#334155] pt-3">
                <h4 className="text-white text-sm font-medium mb-3">Contact Information</h4>
                <div className="grid grid-cols-2 gap-3">
                  <input type="email" placeholder="Email *" value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white col-span-2" required />
                  <input type="email" placeholder="Secondary Email" value={createForm.secondary_email} onChange={(e) => setCreateForm({ ...createForm, secondary_email: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <input type="text" placeholder="Mobile Number" value={createForm.mobile_number} onChange={(e) => setCreateForm({ ...createForm, mobile_number: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <input type="text" placeholder="Office Phone" value={createForm.office_phone} onChange={(e) => setCreateForm({ ...createForm, office_phone: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <input type="text" placeholder="Phone Extension" value={createForm.phone_extension} onChange={(e) => setCreateForm({ ...createForm, phone_extension: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <input type="text" placeholder="Location" value={createForm.location} onChange={(e) => setCreateForm({ ...createForm, location: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white col-span-2" />
                </div>
              </div>
              <div className="border-t border-[#334155] pt-3">
                <h4 className="text-white text-sm font-medium mb-3">Employment Details</h4>
                <div className="grid grid-cols-2 gap-3">
                  <select value={createForm.department_id} onChange={(e) => setCreateForm({ ...createForm, department_id: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white">
                    <option value="">— No Department —</option>
                    {departmentsList.map((d: any) => (<option key={d.id} value={d.id}>{d.name}</option>))}
                  </select>
                  <input type="text" placeholder="Designation" value={createForm.designation} onChange={(e) => setCreateForm({ ...createForm, designation: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                  <input type="date" placeholder="Joining Date" value={createForm.joining_date} onChange={(e) => setCreateForm({ ...createForm, joining_date: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white col-span-2" />
                </div>
              </div>
              <div className="border-t border-[#334155] pt-3">
                <h4 className="text-white text-sm font-medium mb-3">Additional Information</h4>
                <div className="grid grid-cols-2 gap-3">
                  <input type="text" placeholder="Tags (comma, separated)" value={createForm.tags} onChange={(e) => setCreateForm({ ...createForm, tags: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white col-span-2" />
                  <textarea placeholder="Notes" rows={2} value={createForm.notes} onChange={(e) => setCreateForm({ ...createForm, notes: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white col-span-2" />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2 border-t border-[#334155]">
                <button type="button" onClick={() => setShowCreateModal(false)} className="px-4 py-2 bg-[#1f2937] rounded-lg text-[#94a3b8]">Cancel</button>
                <button type="submit" disabled={creating} className="px-4 py-2 bg-[#3b82f6] rounded-lg text-white flex items-center gap-2 disabled:opacity-60">
                  {creating && <Loader2 className="w-4 h-4 animate-spin" />}
                  Create User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showImportModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-[#111827] rounded-xl w-full max-w-4xl border border-[#334155] my-8">
            <div className="flex justify-between items-center p-4 border-b border-[#334155]">
              <h3 className="text-lg font-semibold text-white">Bulk Import Users</h3>
              <button onClick={() => setShowImportModal(false)} className="text-[#64748b] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {importStep === 'upload' && (
              <div className="p-6 space-y-4">
                <p className="text-[#94a3b8] text-sm">
                  Upload a CSV file with columns: <strong>Full Name, Primary Email, Username, Department</strong>.
                  You will be able to review and adjust everything before anything is saved.
                </p>
                <input
                  type="file"
                  accept=".csv"
                  onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                  className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white"
                />
                <div className="flex justify-end gap-3 pt-2">
                  <button onClick={() => setShowImportModal(false)} className="px-4 py-2 bg-[#1f2937] rounded-lg text-[#94a3b8]">Cancel</button>
                  <button onClick={handlePreviewImport} disabled={!importFile || previewing} className="px-4 py-2 bg-[#3b82f6] rounded-lg text-white flex items-center gap-2 disabled:opacity-60">
                    {previewing && <Loader2 className="w-4 h-4 animate-spin" />}
                    Preview Import
                  </button>
                </div>
              </div>
            )}

            {importStep === 'preview' && previewData && (
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-[#1e293b] rounded-lg p-3">
                    <p className="text-[#64748b] text-xs">Total Rows</p>
                    <p className="text-white text-xl font-bold">{previewData.total_rows}</p>
                  </div>
                  <div className="bg-[#1e293b] rounded-lg p-3">
                    <p className="text-[#64748b] text-xs">Valid</p>
                    <p className="text-green-500 text-xl font-bold">{previewData.valid_rows}</p>
                  </div>
                  <div className="bg-[#1e293b] rounded-lg p-3">
                    <p className="text-[#64748b] text-xs">Errors</p>
                    <p className="text-red-500 text-xl font-bold">{previewData.error_rows}</p>
                  </div>
                </div>

                {previewData.unmatched_departments.length > 0 && (
                  <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-yellow-500" />
                        <p className="text-yellow-500 text-sm">
                          {previewData.unmatched_departments.length} unmatched department(s): {previewData.unmatched_departments.join(', ')}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={defaultBehavior}
                          onChange={(e) => setDefaultBehavior(e.target.value)}
                          className="px-2 py-1 bg-[#1e293b] border border-[#334155] rounded text-white text-xs"
                        >
                          <option value="auto_create">Auto-create new departments</option>
                          <option value="unmatched_list">Skip unmatched (assign later)</option>
                          <option value="manual">I'll assign manually below</option>
                        </select>
                        <button onClick={handleAutoArrange} className="px-3 py-1 bg-[#3b82f6] rounded text-white text-xs">
                          Auto-Arrange
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="border border-[#334155] rounded-lg overflow-hidden max-h-80 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#1f2937] sticky top-0">
                      <tr className="text-left">
                        <th className="px-3 py-2 text-[#94a3b8] text-xs">Row</th>
                        <th className="px-3 py-2 text-[#94a3b8] text-xs">Name</th>
                        <th className="px-3 py-2 text-[#94a3b8] text-xs">Email</th>
                        <th className="px-3 py-2 text-[#94a3b8] text-xs">Department</th>
                        <th className="px-3 py-2 text-[#94a3b8] text-xs">Status</th>
                        <th className="px-3 py-2 text-[#94a3b8] text-xs">Skip</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#334155]">
                      {previewData.rows.map((row: any) => {
                        const override = rowOverrides[row.row_number];
                        const isSkipped = override?.skip;
                        return (
                          <tr key={row.row_number} className={isSkipped ? 'opacity-40' : ''}>
                            <td className="px-3 py-2 text-[#64748b]">{row.row_number}</td>
                            <td className="px-3 py-2 text-white">{row.full_name || '-'}</td>
                            <td className="px-3 py-2 text-[#94a3b8]">{row.email || '-'}</td>
                            <td className="px-3 py-2">
                              <input
                                type="text"
                                defaultValue={override?.department_name ?? row.department_name ?? ''}
                                onChange={(e) => handleRowDepartmentChange(row.row_number, e.target.value)}
                                className="w-28 px-2 py-1 bg-[#1e293b] border border-[#334155] rounded text-white text-xs"
                              />
                            </td>
                            <td className="px-3 py-2">
                              {row.error ? (
                                <span className="text-red-400 text-xs flex items-center gap-1"><AlertCircle className="w-3 h-3" /> {row.error}</span>
                              ) : row.department_status === 'matched' ? (
                                <span className="text-green-400 text-xs flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Matched</span>
                              ) : row.department_status === 'unmatched' ? (
                                <span className="text-yellow-400 text-xs">Unmatched</span>
                              ) : (
                                <span className="text-[#64748b] text-xs">No dept</span>
                              )}
                            </td>
                            <td className="px-3 py-2">
                              <input type="checkbox" checked={!!isSkipped} onChange={() => handleRowSkipToggle(row.row_number)} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button onClick={() => setImportStep('upload')} className="px-4 py-2 bg-[#1f2937] rounded-lg text-[#94a3b8]">Back</button>
                  <button onClick={handleConfirmImport} disabled={importing} className="px-4 py-2 bg-[#3b82f6] rounded-lg text-white flex items-center gap-2 disabled:opacity-60">
                    {importing && <Loader2 className="w-4 h-4 animate-spin" />}
                    Confirm & Import
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
      {showImportModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-[#111827] rounded-xl w-full max-w-4xl border border-[#334155] my-8">
            <div className="flex justify-between items-center p-4 border-b border-[#334155]">
              <h3 className="text-lg font-semibold text-white">Bulk Import Users</h3>
              <button onClick={() => setShowImportModal(false)} className="text-[#64748b] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            {importStep === 'upload' && (
              <div className="p-6 space-y-4">
                <p className="text-[#94a3b8] text-sm">
                  Upload a CSV file with columns: <strong>Full Name, Primary Email, Username, Department</strong>.
                  You will be able to review and adjust everything before anything is saved.
                </p>
                <input
                  type="file"
                  accept=".csv"
                  onChange={(e) => setImportFile(e.target.files?.[0] || null)}
                  className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white"
                />
                <div className="flex justify-end gap-3 pt-2">
                  <button onClick={() => setShowImportModal(false)} className="px-4 py-2 bg-[#1f2937] rounded-lg text-[#94a3b8]">Cancel</button>
                  <button onClick={handlePreviewImport} disabled={!importFile || previewing} className="px-4 py-2 bg-[#3b82f6] rounded-lg text-white flex items-center gap-2 disabled:opacity-60">
                    {previewing && <Loader2 className="w-4 h-4 animate-spin" />}
                    Preview Import
                  </button>
                </div>
              </div>
            )}

            {importStep === 'preview' && previewData && (
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-[#1e293b] rounded-lg p-3">
                    <p className="text-[#64748b] text-xs">Total Rows</p>
                    <p className="text-white text-xl font-bold">{previewData.total_rows}</p>
                  </div>
                  <div className="bg-[#1e293b] rounded-lg p-3">
                    <p className="text-[#64748b] text-xs">Valid</p>
                    <p className="text-green-500 text-xl font-bold">{previewData.valid_rows}</p>
                  </div>
                  <div className="bg-[#1e293b] rounded-lg p-3">
                    <p className="text-[#64748b] text-xs">Errors</p>
                    <p className="text-red-500 text-xl font-bold">{previewData.error_rows}</p>
                  </div>
                </div>

                {previewData.unmatched_departments.length > 0 && (
                  <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-lg p-3">
                    <div className="flex items-center justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2">
                        <AlertCircle className="w-4 h-4 text-yellow-500" />
                        <p className="text-yellow-500 text-sm">
                          {previewData.unmatched_departments.length} unmatched department(s): {previewData.unmatched_departments.join(', ')}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={defaultBehavior}
                          onChange={(e) => setDefaultBehavior(e.target.value)}
                          className="px-2 py-1 bg-[#1e293b] border border-[#334155] rounded text-white text-xs"
                        >
                          <option value="auto_create">Auto-create new departments</option>
                          <option value="unmatched_list">Skip unmatched (assign later)</option>
                          <option value="manual">I'll assign manually below</option>
                        </select>
                        <button onClick={handleAutoArrange} className="px-3 py-1 bg-[#3b82f6] rounded text-white text-xs">
                          Auto-Arrange
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                <div className="border border-[#334155] rounded-lg overflow-hidden max-h-80 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#1f2937] sticky top-0">
                      <tr className="text-left">
                        <th className="px-3 py-2 text-[#94a3b8] text-xs">Row</th>
                        <th className="px-3 py-2 text-[#94a3b8] text-xs">Name</th>
                        <th className="px-3 py-2 text-[#94a3b8] text-xs">Email</th>
                        <th className="px-3 py-2 text-[#94a3b8] text-xs">Department</th>
                        <th className="px-3 py-2 text-[#94a3b8] text-xs">Status</th>
                        <th className="px-3 py-2 text-[#94a3b8] text-xs">Skip</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#334155]">
                      {previewData.rows.map((row: any) => {
                        const override = rowOverrides[row.row_number];
                        const isSkipped = override?.skip;
                        return (
                          <tr key={row.row_number} className={isSkipped ? 'opacity-40' : ''}>
                            <td className="px-3 py-2 text-[#64748b]">{row.row_number}</td>
                            <td className="px-3 py-2 text-white">{row.full_name || '-'}</td>
                            <td className="px-3 py-2 text-[#94a3b8]">{row.email || '-'}</td>
                            <td className="px-3 py-2">
                              <input
                                type="text"
                                defaultValue={override?.department_name ?? row.department_name ?? ''}
                                onChange={(e) => handleRowDepartmentChange(row.row_number, e.target.value)}
                                className="w-28 px-2 py-1 bg-[#1e293b] border border-[#334155] rounded text-white text-xs"
                              />
                            </td>
                            <td className="px-3 py-2">
                              {row.error ? (
                                <span className="text-red-400 text-xs flex items-center gap-1"><AlertCircle className="w-3 h-3" /> {row.error}</span>
                              ) : row.department_status === 'matched' ? (
                                <span className="text-green-400 text-xs flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> Matched</span>
                              ) : row.department_status === 'unmatched' ? (
                                <span className="text-yellow-400 text-xs">Unmatched</span>
                              ) : (
                                <span className="text-[#64748b] text-xs">No dept</span>
                              )}
                            </td>
                            <td className="px-3 py-2">
                              <input type="checkbox" checked={!!isSkipped} onChange={() => handleRowSkipToggle(row.row_number)} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button onClick={() => setImportStep('upload')} className="px-4 py-2 bg-[#1f2937] rounded-lg text-[#94a3b8]">Back</button>
                  <button onClick={handleConfirmImport} disabled={importing} className="px-4 py-2 bg-[#3b82f6] rounded-lg text-white flex items-center gap-2 disabled:opacity-60">
                    {importing && <Loader2 className="w-4 h-4 animate-spin" />}
                    Confirm & Import
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </Layout>
  );
}
