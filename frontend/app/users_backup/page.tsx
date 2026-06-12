'use client';

import { useState, useEffect } from 'react';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import { 
  Users, Search, Plus, Eye, Edit, Trash2, Filter, Download, X, 
  Upload, FileText, CheckCircle, AlertCircle, Loader2
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';

export default function UsersPage() {
  const router = useRouter();
  const [users, setUsers] = useState([]);
  const [organizations, setOrganizations] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [showFilters, setShowFilters] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState(null);
  const [importPreview, setImportPreview] = useState([]);
  const [importing, setImporting] = useState(false);
  const [filters, setFilters] = useState({ role: '', status: '', organization_id: '' });
  
  const [formData, setFormData] = useState({
    full_name: '',
    username: '',
    email: '',
    employee_id: '',
    secondary_email: '',
    mobile_number: '',
    office_phone: '',
    phone_extension: '',
    organization_id: '',
    department_id: '',
    branch_id: '',
    designation: '',
    manager_id: '',
    joining_date: '',
    status: 'active',
    location: '',
    notes: '',
    tags: '',
    role: 'user',
    is_active: true
  });

  useEffect(() => {
    fetchUsers();
    fetchOrganizations();
    fetchDepartments();
    fetchBranches();
  }, []);

  const fetchUsers = async () => {
    try {
      const response = await api.get('/api/v1/users/');
      setUsers(response.data);
    } catch (error) {
      toast.error('Failed to fetch users');
    } finally {
      setLoading(false);
    }
  };

  const fetchOrganizations = async () => {
    try {
      const response = await api.get('/api/v1/organizations/');
      setOrganizations(response.data);
    } catch (error) {}
  };

  const fetchDepartments = async () => {
    try {
      const response = await api.get('/api/v1/departments/');
      setDepartments(response.data);
    } catch (error) {}
  };

  const fetchBranches = async () => {
    try {
      const response = await api.get('/api/v1/branches/');
      setBranches(response.data);
    } catch (error) {}
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const username = formData.username || formData.email.split('@')[0];
      const submitData = { ...formData, username };
      
      if (editingUser) {
        await api.put(`/api/v1/users/${editingUser.id}`, submitData);
        toast.success('User updated successfully');
      } else {
        await api.post('/api/v1/users/', submitData);
        toast.success('User created successfully');
      }
      setShowModal(false);
      setEditingUser(null);
      setFormData({
        full_name: '', username: '', email: '', employee_id: '', secondary_email: '',
        mobile_number: '', office_phone: '', phone_extension: '', organization_id: '',
        department_id: '', branch_id: '', designation: '', manager_id: '', joining_date: '',
        status: 'active', location: '', notes: '', tags: '', role: 'user', is_active: true
      });
      fetchUsers();
    } catch (error) { 
      toast.error(error.response?.data?.detail || 'Operation failed'); 
    }
  };

  const handleDelete = async (id, name) => {
    if (confirm(`Delete user "${name}"?`)) {
      try { await api.delete(`/api/v1/users/${id}`); toast.success('Deleted'); fetchUsers(); } 
      catch (error) { toast.error('Failed'); }
    }
  };

  const handleExport = () => {
    const csvData = filteredUsers.map((user) => ({
      'Full Name': user.full_name,
      'Email': user.email,
      'Employee ID': user.employee_id || '',
      'Designation': user.designation || '',
      'Department': getDepartmentName(user.department_id),
      'Mobile': user.mobile_number || '',
      'Role': user.role,
      'Status': user.is_active ? 'Active' : 'Inactive'
    }));
    
    if (csvData.length === 0) { toast.error('No data to export'); return; }
    
    const headers = Object.keys(csvData[0]);
    const csv = [headers, ...csvData.map(row => headers.map(h => row[h]).join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `users_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Export completed');
  };

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportFile(file);
    
    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target?.result;
      const lines = (text as string).split('\n').slice(0, 6);
      const preview = lines.map(line => line.split(','));
      setImportPreview(preview);
    };
    reader.readAsText(file);
  };

  const handleImport = async () => {
    if (!importFile) {
      toast.error('Please select a file');
      return;
    }
    
    setImporting(true);
    const formData = new FormData();
    formData.append('file', importFile);
    
    try {
      const token = localStorage.getItem('token');
      const response = await fetch('http://192.168.100.100:8000/api/v1/users/bulk-import', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
        },
        body: formData,
      });
      
      const result = await response.json();
      
      if (!response.ok) {
        throw new Error(result.detail || 'Import failed');
      }
      
      toast.success(`Import completed: ${result.success} users imported, ${result.failed} failed`);
      setShowImportModal(false);
      setImportFile(null);
      setImportPreview([]);
      fetchUsers();
    } catch (error) {
      console.error('Import error:', error);
      toast.error(error.message || 'Import failed');
    } finally {
      setImporting(false);
    }
  };

  const getDepartmentName = (deptId) => departments.find(d => d.id === deptId)?.name || '-';
  const getOrganizationName = (orgId) => organizations.find(o => o.id === orgId)?.name || '-';
  
  const getManagersForOrg = () => {
    return users.filter(u => 
      u.organization_id === formData.organization_id && 
      (u.role === 'manager' || u.role === 'org_admin' || u.role === 'super_admin') &&
      u.id !== editingUser?.id
    );
  };

  const getDepartmentsForOrg = () => {
    return departments.filter(d => d.organization_id === formData.organization_id);
  };

  const getBranchesForOrg = () => {
    return branches.filter(b => b.organization_id === formData.organization_id);
  };

  const applyFilters = () => {
    let filtered = [...users];
    if (filters.role && filters.role !== 'all') filtered = filtered.filter(u => u.role === filters.role);
    if (filters.status && filters.status !== 'all') filtered = filtered.filter(u => filters.status === 'active' ? u.is_active : !u.is_active);
    if (filters.organization_id) filtered = filtered.filter(u => u.organization_id === filters.organization_id);
    return filtered;
  };

  const filteredUsers = applyFilters().filter(user =>
    user.full_name?.toLowerCase().includes(search.toLowerCase()) ||
    user.email?.toLowerCase().includes(search.toLowerCase()) ||
    user.designation?.toLowerCase().includes(search.toLowerCase()) ||
    user.employee_id?.toLowerCase().includes(search.toLowerCase())
  );

  const statuses = ['active', 'inactive', 'on_leave', 'terminated'];
  const roles = ['user', 'manager', 'org_admin', 'super_admin'];

  return (
    <Layout>
      <div className="space-y-6">
        <div className="flex items-center justify-between">
          <div><h1 className="text-2xl font-bold text-white">Users</h1><p className="text-[#94A3B8] mt-1">Manage all users across organizations</p></div>
          <div className="flex gap-3">
            <button onClick={() => setShowImportModal(true)} className="flex items-center gap-2 px-4 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-[#94A3B8] hover:text-white transition-colors"><Upload className="w-4 h-4" />Bulk Import</button>
            <button onClick={() => { setEditingUser(null); setFormData({ full_name: '', username: '', email: '', employee_id: '', secondary_email: '', mobile_number: '', office_phone: '', phone_extension: '', organization_id: '', department_id: '', branch_id: '', designation: '', manager_id: '', joining_date: '', status: 'active', location: '', notes: '', tags: '', role: 'user', is_active: true }); setShowModal(true); }} className="flex items-center gap-2 px-4 py-2 bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg text-white"><Plus className="w-4 h-4" />Add User</button>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]"><p className="text-xs text-[#94A3B8]">Total Users</p><p className="text-2xl font-bold text-white">{users.length}</p></div>
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]"><p className="text-xs text-[#94A3B8]">Active</p><p className="text-2xl font-bold text-green-500">{users.filter(u => u.is_active).length}</p></div>
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]"><p className="text-xs text-[#94A3B8]">Managers</p><p className="text-2xl font-bold text-blue-500">{users.filter(u => u.role === 'manager').length}</p></div>
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]"><p className="text-xs text-[#94A3B8]">Organizations</p><p className="text-2xl font-bold text-white">{new Set(users.map(u => u.organization_id)).size}</p></div>
        </div>

        {/* Search and Filters */}
        <div className="flex flex-wrap gap-4">
          <div className="flex-1 min-w-[200px]"><div className="relative"><Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#94A3B8]" /><input type="text" placeholder="Search by name, email, designation, employee ID..." value={search} onChange={(e) => setSearch(e.target.value)} className="w-full pl-10 pr-4 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div></div>
          <button onClick={() => setShowFilters(!showFilters)} className={`flex items-center gap-2 px-4 py-2 border rounded-lg ${showFilters ? 'bg-[#3B82F6] text-white' : 'bg-[#1F2937] text-[#94A3B8] hover:text-white'}`}><Filter className="w-4 h-4" />Filter</button>
          <button onClick={handleExport} className="flex items-center gap-2 px-4 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-[#94A3B8] hover:text-white"><Download className="w-4 h-4" />Export</button>
        </div>

        {/* Filter Panel */}
        {showFilters && (<div className="bg-[#1F2937] rounded-lg p-4 border border-[#334155]"><div className="grid grid-cols-1 md:grid-cols-3 gap-4"><div><label className="block text-xs text-[#94A3B8] mb-1">Role</label><select value={filters.role} onChange={(e) => setFilters({...filters, role: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white"><option value="all">All Roles</option>{roles.map(r => <option key={r} value={r}>{r.replace('_', ' ')}</option>)}</select></div><div><label className="block text-xs text-[#94A3B8] mb-1">Status</label><select value={filters.status} onChange={(e) => setFilters({...filters, status: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white"><option value="all">All</option><option value="active">Active</option><option value="inactive">Inactive</option></select></div><div><label className="block text-xs text-[#94A3B8] mb-1">Organization</label><select value={filters.organization_id} onChange={(e) => setFilters({...filters, organization_id: e.target.value})} className="w-full px-3 py-2 bg-[#111827] border border-[#334155] rounded-lg text-white"><option value="">All</option>{organizations.map(org => <option key={org.id} value={org.id}>{org.name}</option>)}</select></div></div><button onClick={() => setFilters({ role: '', status: '', organization_id: '' })} className="mt-3 text-sm text-[#3B82F6]">Clear Filters</button></div>)}

        {/* Results Count */}
        <div className="text-sm text-[#94A3B8]">Showing {filteredUsers.length} of {users.length} users</div>

        {/* Users Table */}
        {loading ? <div className="text-center py-12 text-[#94A3B8]">Loading...</div> : (
          <div className="bg-[#111827] rounded-xl border border-[#334155] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="border-b border-[#334155] bg-[#1F2937]"><tr className="text-left"><th className="px-6 py-3 text-xs text-[#94A3B8]">User</th><th className="px-6 py-3 text-xs text-[#94A3B8]">Employee ID</th><th className="px-6 py-3 text-xs text-[#94A3B8]">Email</th><th className="px-6 py-3 text-xs text-[#94A3B8]">Department</th><th className="px-6 py-3 text-xs text-[#94A3B8]">Designation</th><th className="px-6 py-3 text-xs text-[#94A3B8]">Mobile</th><th className="px-6 py-3 text-xs text-[#94A3B8]">Role</th><th className="px-6 py-3 text-xs text-[#94A3B8]">Status</th><th className="px-6 py-3 text-xs text-[#94A3B8]">Actions</th></tr></thead>
                <tbody>{filteredUsers.map(user => (<tr key={user.id} className="border-b border-[#334155] hover:bg-[#1F2937]/50 transition-colors cursor-pointer" onClick={() => router.push(`/users/${user.id}`)}><td className="px-6 py-4"><div className="flex items-center gap-2"><div className="w-8 h-8 rounded-full bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] flex items-center justify-center"><span className="text-xs font-bold text-white">{user.full_name?.charAt(0)}</span></div><span className="text-white">{user.full_name}</span></div></td><td className="px-6 py-4 text-sm text-[#94A3B8]">{user.employee_id || '-'}</td><td className="px-6 py-4 text-sm text-[#94A3B8]">{user.email}</td><td className="px-6 py-4 text-sm text-[#94A3B8]">{getDepartmentName(user.department_id)}</td
><td className="px-6 py-4 text-sm text-[#94A3B8]">{user.designation || '-'}</td><td className="px-6 py-4 text-sm text-[#94A3B8]">{user.mobile_number || '-'}</td><td className="px-6 py-4"><span className="text-xs px-2 py-1 rounded-full bg-purple-500/20 text-purple-500">{user.role}</span></td><td className="px-6 py-4"><span className={`text-xs px-2 py-1 rounded-full ${user.is_active ? 'bg-green-500/20 text-green-500' : 'bg-red-500/20 text-red-500'}`}>{user.is_active ? 'Active' : 'Inactive'}</span></td><td className="px-6 py-4" onClick={(e) => e.stopPropagation()}><div className="flex gap-2"><button onClick={() => { setEditingUser(user); setFormData(user); setShowModal(true); }} className="p-1 hover:bg-[#1F2937] rounded"><Edit className="w-4 h-4 text-[#94A3B8]" /></button><button onClick={() => handleDelete(user.id, user.full_name)} className="p-1 hover:bg-red-500/20 rounded"><Trash2 className="w-4 h-4 text-red-500" /></button></div></td></tr>))}</tbody>
              </table>
            </div>
          </div>
        )}

        {/* Bulk Import Modal */}
        {showImportModal && (
          <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 overflow-y-auto">
            <div className="bg-[#111827] rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-[#111827] border-b border-[#334155] p-4 flex justify-between">
                <h3 className="text-lg font-semibold text-white">Bulk Import Users</h3>
                <button onClick={() => setShowImportModal(false)}><X className="w-5 h-5 text-[#94A3B8]" /></button>
              </div>
              <div className="p-4 space-y-4">
                <div className="border-2 border-dashed border-[#334155] rounded-lg p-8 text-center">
                  <Upload className="w-12 h-12 text-[#94A3B8] mx-auto mb-3" />
                  <p className="text-[#94A3B8] mb-2">Upload CSV, Excel, or TXT file</p>
                  <p className="text-xs text-[#94A3B8] mb-4">Supported formats: .csv, .xlsx, .xls, .txt</p>
                  <input type="file" accept=".csv,.xlsx,.xls,.txt" onChange={handleFileUpload} className="hidden" id="importFile" />
                  <label htmlFor="importFile" className="px-4 py-2 bg-[#3B82F6] rounded-lg text-white text-sm cursor-pointer inline-block">Choose File</label>
                  {importFile && <p className="mt-2 text-sm text-green-500">Selected: {importFile.name}</p>}
                </div>
                
                {importPreview.length > 0 && (
                  <div>
                    <p className="text-sm text-white mb-2 flex items-center gap-2"><FileText className="w-4 h-4" />Preview (first 5 rows):</p>
                    <div className="bg-[#1F2937] rounded-lg p-3 overflow-x-auto">
                      <pre className="text-xs text-[#94A3B8] whitespace-pre-wrap">{importPreview.map(row => row.join(' | ')).join('\n')}</pre>
                    </div>
                    <div className="mt-3 p-3 bg-blue-500/10 rounded-lg border border-blue-500/20">
                      <p className="text-xs text-blue-400 flex items-center gap-1"><CheckCircle className="w-3 h-3" /> Auto-mapping will detect columns: full_name, email, designation, department, organization, mobile_number, role</p>
                      <p className="text-xs text-blue-400 mt-1 flex items-center gap-1"><AlertCircle className="w-3 h-3" /> Missing fields will be marked for later completion</p>
                    </div>
                  </div>
                )}
                
                <div className="flex justify-end gap-3 pt-4 border-t border-[#334155]">
                  <button onClick={() => setShowImportModal(false)} className="px-4 py-2 bg-[#1F2937] rounded-lg text-[#94A3B8]">Cancel</button>
                  <button onClick={handleImport} disabled={!importFile || importing} className="px-4 py-2 bg-[#3B82F6] rounded-lg text-white disabled:opacity-50 flex items-center gap-2">
                    {importing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                    {importing ? 'Importing...' : 'Import Users'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
