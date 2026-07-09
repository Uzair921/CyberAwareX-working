'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import {
  Building2, Users, Mail, Phone, Edit, ArrowLeft,
  UserPlus, Search, Eye, Trash2, X, Calendar,
  MapPin, Briefcase, Shield, UserCheck, Loader2
} from 'lucide-react';
import toast from 'react-hot-toast';
import Link from 'next/link';

export default function DepartmentDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [department, setDepartment] = useState(null);
  const [users, setUsers] = useState([]);
  const [organization, setOrganization] = useState(null);
  const [loading, setLoading] = useState(true);
  const [userSearch, setUserSearch] = useState('');
  const [showEditModal, setShowEditModal] = useState(false);
  const [formData, setFormData] = useState({});
  const [showAddEmployeeModal, setShowAddEmployeeModal] = useState(false);
  const [addingEmployee, setAddingEmployee] = useState(false);
  const [employeeForm, setEmployeeForm] = useState({ full_name: '', email: '', password: '' });

  useEffect(() => {
    if (id) {
      fetchData();
    }
  }, [id]);

  const fetchData = async () => {
    try {
      const deptRes = await api.get(`/api/v1/departments/${id}`);
      setDepartment(deptRes.data);

      const usersRes = await api.get(`/api/v1/users/?department_id=${id}`);
      setUsers(usersRes.data || []);

      if (deptRes.data.organization_id) {
        const orgRes = await api.get(`/api/v1/organizations/${deptRes.data.organization_id}`);
        setOrganization(orgRes.data);
      }
    } catch (error) {
      toast.error('Failed to fetch department details');
      router.push('/departments');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/api/v1/departments/${id}`, formData);
      toast.success('Department updated successfully');
      setShowEditModal(false);
      fetchData();
    } catch (error) {
      toast.error('Update failed');
    }
  };

  const handleAddEmployee = async (e) => {
    e.preventDefault();
    setAddingEmployee(true);
    try {
      await api.post('/api/v1/users/', { ...employeeForm, department_id: id });
      toast.success('Employee added successfully');
      setShowAddEmployeeModal(false);
      setEmployeeForm({ full_name: '', email: '', password: '' });
      fetchData();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to add employee');
    } finally {
      setAddingEmployee(false);
    }
  };

  const handleDeleteUser = async (userId, name) => {
    if (confirm(`Remove "${name}" from this department?`)) {
      try {
        await api.put(`/api/v1/users/${userId}`, { department_id: null });
        toast.success('User removed from department');
        fetchData();
      } catch (error) {
        toast.error('Failed to remove user');
      }
    }
  };

  const filteredUsers = users.filter((user: any) =>
    user.full_name?.toLowerCase().includes(userSearch.toLowerCase()) ||
    user.email?.toLowerCase().includes(userSearch.toLowerCase()) ||
    user.designation?.toLowerCase().includes(userSearch.toLowerCase())
  );

  if (loading) return <Layout><div className="text-center py-12 text-[#94A3B8]">Loading...</div></Layout>;
  if (!department) return <Layout><div className="text-center py-12 text-red-500">Department not found</div></Layout>;

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => router.back()} className="p-2 hover:bg-[#1F2937] rounded-lg">
              <ArrowLeft className="w-5 h-5 text-[#94A3B8]" />
            </button>
            <div>
              <h1 className="text-2xl font-bold text-white">{department.name}</h1>
              <p className="text-[#94A3B8] mt-1">Department Details & Employee Management</p>
            </div>
          </div>
          <button onClick={() => { setFormData(department); setShowEditModal(true); }} className="flex items-center gap-2 px-4 py-2 bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg text-white">
            <Edit className="w-4 h-4" /> Edit Department
          </button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
            <p className="text-xs text-[#94A3B8]">Department Code</p>
            <p className="text-xl font-bold text-white">{department.code || 'N/A'}</p>
          </div>
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
            <p className="text-xs text-[#94A3B8]">Total Employees</p>
            <p className="text-xl font-bold text-white">{users.length}</p>
          </div>
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
            <p className="text-xs text-[#94A3B8]">Organization</p>
            <p className="text-xl font-bold text-white">{organization?.name || 'N/A'}</p>
          </div>
          <div className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
            <p className="text-xs text-[#94A3B8]">Status</p>
            <p className="text-xl font-bold text-green-500">Active</p>
          </div>
        </div>

        {/* Department Details */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Information Card */}
          <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-[#3B82F6]" /> Department Information
            </h3>
            <div className="space-y-3">
              <div><p className="text-xs text-[#94A3B8]">Department Name</p><p className="text-sm text-white">{department.name}</p></div>
              <div><p className="text-xs text-[#94A3B8]">Code</p><p className="text-sm text-white">{department.code || 'Not specified'}</p></div>
              <div><p className="text-xs text-[#94A3B8]">Description</p><p className="text-sm text-white">{department.description || 'No description'}</p></div>
              <div><p className="text-xs text-[#94A3B8]">Organization</p><p className="text-sm text-white">{organization?.name || 'N/A'}</p></div>
            </div>
          </div>

          {/* Contact Card */}
          <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <Mail className="w-5 h-5 text-[#3B82F6]" /> Contact Information
            </h3>
            <div className="space-y-3">
              <div><p className="text-xs text-[#94A3B8]">Department Email</p><p className="text-sm text-white">{department.email || 'Not provided'}</p></div>
              <div><p className="text-xs text-[#94A3B8]">Contact Number</p><p className="text-sm text-white">{department.contact_phone || 'Not provided'}</p></div>
            </div>
          </div>

          {/* Management Card */}
          <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <UserCheck className="w-5 h-5 text-[#3B82F6]" /> Management
            </h3>
            <div className="space-y-3">
              <div><p className="text-xs text-[#94A3B8]">Manager Name</p><p className="text-sm text-white">{department.manager_name || 'Not assigned'}</p></div>
              <div><p className="text-xs text-[#94A3B8]">Manager Email</p><p className="text-sm text-white">{department.manager_email || 'Not provided'}</p></div>
            </div>
          </div>

          {/* Metadata Card */}
          <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-[#3B82F6]" /> Metadata
            </h3>
            <div className="space-y-3">
              <div><p className="text-xs text-[#94A3B8]">Created At</p><p className="text-sm text-white">{new Date(department.created_at).toLocaleString()}</p></div>
              <div><p className="text-xs text-[#94A3B8]">Last Updated</p><p className="text-sm text-white">{new Date(department.updated_at).toLocaleString()}</p></div>
              <div><p className="text-xs text-[#94A3B8]">Department ID</p><p className="text-sm text-white font-mono">{department.id}</p></div>
            </div>
          </div>
        </div>

        {/* Employees Section with Search */}
        <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
          <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
            <h3 className="text-lg font-semibold text-white flex items-center gap-2">
              <Users className="w-5 h-5 text-[#3B82F6]" /> Employees ({users.length})
            </h3>
            <div className="flex items-center gap-3 flex-1 max-w-md">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#94A3B8]" />
                <input
                  type="text"
                  placeholder="Search by name, email, or designation..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white text-sm"
                />
              </div>
              <button onClick={() => setShowAddEmployeeModal(true)} className="flex items-center gap-2 px-3 py-2 bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg text-white text-sm">
                <UserPlus className="w-4 h-4" /> Add Employee
              </button>
            </div>
          </div>

          {filteredUsers.length === 0 ? (
            <div className="text-center py-8 text-[#94A3B8]">
              {userSearch ? 'No matching employees found' : 'No employees in this department'}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {filteredUsers.map((user: any) => (
                <Link href={`/users/${user.id}`} key={user.id}>
                  <div className="flex items-center justify-between p-3 bg-[#1F2937] rounded-lg hover:bg-[#2D3748] transition-colors cursor-pointer">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] flex items-center justify-center">
                        <span className="text-sm font-bold text-white">{user.full_name?.charAt(0) || '?'}</span>
                      </div>
                      <div>
                        <p className="font-medium text-white">{user.full_name}</p>
                        <p className="text-xs text-[#94A3B8]">{user.designation || 'No designation'} • {user.email}</p>
                      </div>
                    </div>
                    <button
                      onClick={(e) => { e.preventDefault(); e.stopPropagation(); handleDeleteUser(user.id, user.full_name); }}
                      className="p-1 hover:bg-red-500/20 rounded"
                    >
                      <Trash2 className="w-3 h-3 text-red-500" />
                    </button>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Edit Modal */}
      {showEditModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#111827] rounded-xl w-full max-w-md">
            <div className="p-4 border-b border-[#334155] flex justify-between">
              <h3 className="text-lg font-semibold text-white">Edit Department</h3>
              <button onClick={() => setShowEditModal(false)}><X className="w-5 h-5 text-[#94A3B8]" /></button>
            </div>
            <form onSubmit={handleUpdate} className="p-4 space-y-3">
              <input type="text" placeholder="Department Name" value={formData.name || ''} onChange={(e) => setFormData({...formData, name: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" required />
              <input type="text" placeholder="Code" value={formData.code || ''} onChange={(e) => setFormData({...formData, code: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" />
              <textarea placeholder="Description" value={formData.description || ''} onChange={(e) => setFormData({...formData, description: e.target.value})} rows={3} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" />
              <input type="email" placeholder="Department Email" value={formData.email || ''} onChange={(e) => setFormData({...formData, email: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" />
              <input type="text" placeholder="Contact Number" value={formData.contact_phone || ''} onChange={(e) => setFormData({...formData, contact_phone: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" />
              <input type="text" placeholder="Manager Name" value={formData.manager_name || ''} onChange={(e) => setFormData({...formData, manager_name: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" />
              <input type="email" placeholder="Manager Email" value={formData.manager_email || ''} onChange={(e) => setFormData({...formData, manager_email: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" />
              <div className="flex justify-end gap-3 pt-3">
                <button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2 bg-[#1F2937] rounded-lg text-[#94A3B8]">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-[#3B82F6] rounded-lg text-white">Update</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAddEmployeeModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#111827] rounded-xl w-full max-w-md border border-[#334155]">
            <div className="flex justify-between items-center p-4 border-b border-[#334155]">
              <h3 className="text-lg font-semibold text-white">Add Employee to {department?.name}</h3>
              <button onClick={() => setShowAddEmployeeModal(false)} className="text-[#64748b] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddEmployee} className="p-4 space-y-3">
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">Full Name *</label>
                <input type="text" value={employeeForm.full_name} onChange={(e) => setEmployeeForm({ ...employeeForm, full_name: e.target.value })} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" required />
              </div>
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">Email *</label>
                <input type="email" value={employeeForm.email} onChange={(e) => setEmployeeForm({ ...employeeForm, email: e.target.value })} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" required />
              </div>
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">Password *</label>
                <input type="password" value={employeeForm.password} onChange={(e) => setEmployeeForm({ ...employeeForm, password: e.target.value })} className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" required />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowAddEmployeeModal(false)} className="px-4 py-2 bg-[#1f2937] rounded-lg text-[#94a3b8]">Cancel</button>
                <button type="submit" disabled={addingEmployee} className="px-4 py-2 bg-[#3b82f6] rounded-lg text-white flex items-center gap-2 disabled:opacity-60">
                  {addingEmployee && <Loader2 className="w-4 h-4 animate-spin" />}
                  Add Employee
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
