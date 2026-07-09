'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Layout from '@/components/Layout';
import { api, API_BASE_URL } from '@/lib/api';
import { PRESET_SECTORS, PRESET_COUNTRIES } from '@/lib/constants';
import ComboBox from '@/components/ComboBox';
import {
  Building2, MapPin, Mail, Phone, Globe, Calendar,
  Users, GitBranch, Briefcase, ArrowLeft, Edit,
  Trash2, Link as LinkIcon, FileText, Tag,
  Award, Target, Shield, AlertCircle, CheckCircle,
  CreditCard, Home, Clock, UserCheck, BarChart3,
  Plus, Search, X
} from 'lucide-react';
import toast from 'react-hot-toast';
import Link from 'next/link';

export default function OrganizationDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [org, setOrg] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [features, setFeatures] = useState<any[]>([]);
  const [savingFeatures, setSavingFeatures] = useState(false);
  const [admins, setAdmins] = useState<any[]>([]);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [showAdminModal, setShowAdminModal] = useState(false);
  const [savingAdmin, setSavingAdmin] = useState(false);
  const [editingAdminId, setEditingAdminId] = useState<string | null>(null);
  const [adminForm, setAdminForm] = useState({ full_name: '', email: '', password: '' });
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [showUserModal, setShowUserModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    name: '', legal_name: '', sector: '', hq_country: '', hq_city: '', hq_address: '',
    primary_email: '', primary_phone: '', website: '',
  });
  const [deptForm, setDeptForm] = useState({ name: '', description: '', organization_id: '' });
  const [userForm, setUserForm] = useState({ full_name: '', email: '', role: 'user' });

  useEffect(() => {
    if (id) {
      fetchData();
    }
  }, [id]);

  const fetchData = async () => {
    try {
      const orgRes = await api.get(`/api/v1/organizations/${id}`);
      setOrg(orgRes.data);

      const featuresRes = await api.get(`/api/v1/organizations/${id}/features`);
      setFeatures(featuresRes.data || []);

      const adminsRes = await api.get(`/api/v1/organizations/${id}/admins`);
      setAdmins(adminsRes.data || []);

      try {
        const deptsRes = await api.get(`/api/v1/departments/?organization_id=${id}`);
        setDepartments(deptsRes.data || []);
      } catch { setDepartments([]); }

      try {
        const usersRes = await api.get(`/api/v1/users/?organization_id=${id}`);
        setUsers(usersRes.data || []);
      } catch { setUsers([]); }
    } catch (error) {
      console.error('Failed to fetch:', error);
      toast.error('Failed to load organization details');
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
    });
    setShowEditModal(true);
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    setSavingEdit(true);
    try {
      const res = await api.put(`/api/v1/organizations/${id}`, editForm);
      setOrg(res.data);
      toast.success('Organization updated successfully');
      setShowEditModal(false);
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to update organization');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleAddDepartment = async (e) => {
    e.preventDefault();
    try {
      await api.post('/api/v1/departments/', { ...deptForm, organization_id: id });
      toast.success('Department added');
      setShowDeptModal(false);
      setDeptForm({ name: '', description: '', organization_id: '' });
      fetchData();
    } catch (error) {
      toast.error('Failed to add department');
    }
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    try {
      const username = userForm.email.split('@')[0];
      await api.post('/api/v1/users/', { ...userForm, username, organization_id: id, password: 'changeme123' });
      toast.success('User added');
      setShowUserModal(false);
      setUserForm({ full_name: '', email: '', role: 'user' });
      fetchData();
    } catch (error) {
      toast.error('Failed to add user');
    }
  };

  const handleDeleteDepartment = async (deptId) => {
    if (confirm('Delete this department?')) {
      try {
        await api.delete(`/api/v1/departments/${deptId}`);
        toast.success('Department deleted');
        fetchData();
      } catch (error) {
        toast.error('Failed to delete');
      }
    }
  };

  const handleDeleteUser = async (userId) => {
    if (confirm('Delete this user?')) {
      try {
        await api.delete(`/api/v1/users/${userId}`);
        toast.success('User deleted');
        fetchData();
      } catch (error) {
        toast.error('Failed to delete');
      }
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="text-[#64748b]">Loading...</div>
        </div>
      </Layout>
    );
  }

  if (!org) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="text-[#64748b]">Organization not found</div>
        </div>
      </Layout>
    );
  }

  const handleSaveFeatures = async () => {
    setSavingFeatures(true);
    try {
      const assignments = features.map((f: any) => ({
        feature_id: f.feature_id,
        access_level: f.access_level,
        usage_limit: f.usage_limit || null,
        usage_period: f.usage_period || null,
      }));
      await api.put(`/api/v1/organizations/${id}/features`, { assignments });
      toast.success('Feature assignments saved');
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to save features');
    } finally {
      setSavingFeatures(false);
    }
  };

  const handleOpenAddAdmin = () => {
    setEditingAdminId(null);
    setAdminForm({ full_name: '', email: '', password: '' });
    setShowAdminModal(true);
  };

  const handleOpenEditAdmin = (admin: any) => {
    setEditingAdminId(admin.id);
    setAdminForm({ full_name: admin.full_name, email: admin.email, password: '' });
    setShowAdminModal(true);
  };

  const handleSaveAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAdmin(true);
    try {
      if (editingAdminId) {
        const payload: any = { full_name: adminForm.full_name, email: adminForm.email };
        if (adminForm.password) payload.password = adminForm.password;
        await api.put(`/api/v1/organizations/${id}/admins/${editingAdminId}`, payload);
        toast.success('Admin updated successfully');
      } else {
        await api.post(`/api/v1/organizations/${id}/admins/invite`, { email: adminForm.email });
        toast.success('Invitation sent to ' + adminForm.email);
      }
      setShowAdminModal(false);
      const adminsRes = await api.get(`/api/v1/organizations/${id}/admins`);
      setAdmins(adminsRes.data || []);
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to save admin');
    } finally {
      setSavingAdmin(false);
    }
  };

  const handleToggleAdminActive = async (admin: any) => {
    try {
      await api.put(`/api/v1/organizations/${id}/admins/${admin.id}`, { is_active: !admin.is_active });
      toast.success(`Admin ${admin.is_active ? 'deactivated' : 'activated'}`);
      const adminsRes = await api.get(`/api/v1/organizations/${id}/admins`);
      setAdmins(adminsRes.data || []);
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to update admin');
    }
  };

  const handleDeleteAdmin = async (admin: any) => {
    if (!confirm(`Remove admin "${admin.full_name}"? They will lose access to this organization.`)) return;
    try {
      await api.delete(`/api/v1/organizations/${id}/admins/${admin.id}`);
      toast.success('Admin removed');
      setAdmins(admins.filter((a: any) => a.id !== admin.id));
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to remove admin');
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error('Logo must be under 2MB');
      return;
    }
    setUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await api.post(`/api/v1/organizations/${id}/logo`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setOrg({ ...org, logo_url: res.data.logo_url });
      toast.success('Logo updated successfully');
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to upload logo');
    } finally {
      setUploadingLogo(false);
    }
  };

  const tabs = [
    { id: 'overview', name: 'Overview', icon: Building2 },
    { id: 'departments', name: 'Departments', icon: GitBranch, count: departments.length },
    { id: 'users', name: 'Users', icon: Users, count: users.length },
    { id: 'branches', name: 'Branches', icon: MapPin, count: 0 },
    { id: 'features', name: 'Features', icon: Shield, count: features.filter((f: any) => f.access_level !== 'none').length },
    { id: 'admins', name: 'Admins', icon: UserCheck, count: admins.length }
  ];

  return (
    <Layout>
      <div className="p-6">
        {/* Back Button */}
        <button
          onClick={() => router.back()}
          className="flex items-center gap-2 text-[#64748b] hover:text-white mb-4 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Organizations
        </button>

        {/* Header Section */}
        <div className="bg-gradient-to-r from-[#1e293b] to-[#0f172a] rounded-xl border border-[#334155] p-6 mb-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <label className="relative w-16 h-16 bg-[#3b82f6]/20 rounded-xl flex items-center justify-center overflow-hidden cursor-pointer group">
                {org.logo_url ? (
                  <img src={`${API_BASE_URL}${org.logo_url}`} alt={org.name} className="w-full h-full object-cover" />
                ) : (
                  <Building2 className="w-8 h-8 text-[#3b82f6]" />
                )}
                <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white text-[10px] text-center">
                  {uploadingLogo ? '...' : 'Change'}
                </div>
                <input type="file" accept=".png,.jpg,.jpeg,.webp,.svg" onChange={handleLogoUpload} className="hidden" disabled={uploadingLogo} />
              </label>
              <div>
                <h1 className="text-2xl font-bold text-white">{org.name}</h1>
                <div className="flex items-center gap-3 mt-1 flex-wrap">
                  <span className="text-sm text-[#64748b]">{org.sector || 'General'}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${org.is_active ? 'bg-green-500/20 text-green-500' : 'bg-red-500/20 text-red-500'}`}>
                    {org.is_active ? 'Active' : 'Inactive'}
                  </span>
                  {org.entity_type && (
                    <span className="text-xs px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-500">
                      {org.entity_type}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-4 mt-2 text-sm text-[#94a3B8]">
                  {org.hq_country && <span>📍 {org.hq_country}</span>}
                  {org.primary_email && <span>📧 {org.primary_email}</span>}
                  {org.total_users !== undefined && <span>👥 {org.total_users} Users</span>}
                  {org.total_departments !== undefined && <span>🏢 {org.total_departments} Departments</span>}
                </div>
              </div>
            </div>
            <button onClick={handleOpenEditModal} className="flex items-center gap-2 px-4 py-2 bg-[#3b82f6] text-white rounded-lg hover:bg-[#2563eb] transition-colors">
              <Edit className="w-4 h-4" /> Edit Profile
            </button>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-[#1e293b] rounded-xl p-4 border border-[#334155]">
            <div className="flex items-center gap-2 mb-2">
              <GitBranch className="w-4 h-4 text-[#3b82f6]" />
              <p className="text-[#64748b] text-sm">Departments</p>
            </div>
            <p className="text-2xl font-bold text-white">{org?.total_departments ?? 0}</p>
          </div>
          <div className="bg-[#1e293b] rounded-xl p-4 border border-[#334155]">
            <div className="flex items-center gap-2 mb-2">
              <Users className="w-4 h-4 text-[#3b82f6]" />
              <p className="text-[#64748b] text-sm">Employees</p>
            </div>
            <p className="text-2xl font-bold text-white">{org?.total_users ?? 0}</p>
          </div>
          <div className="bg-[#1e293b] rounded-xl p-4 border border-[#334155]">
            <div className="flex items-center gap-2 mb-2">
              <MapPin className="w-4 h-4 text-[#3b82f6]" />
              <p className="text-[#64748b] text-sm">Branches</p>
            </div>
            <p className="text-2xl font-bold text-white">{org?.total_branches ?? 0}</p>
          </div>
          <div className="bg-[#1e293b] rounded-xl p-4 border border-[#334155]">
            <div className="flex items-center gap-2 mb-2">
              <Calendar className="w-4 h-4 text-[#3b82f6]" />
              <p className="text-[#64748b] text-sm">Established</p>
            </div>
            <p className="text-2xl font-bold text-white">{org.established_year || '-'}</p>
          </div>
        </div>

        {/* Tabs */}
        <div className="border-b border-[#1e293b] mb-6">
          <div className="flex gap-1">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-5 py-3 text-sm font-medium transition-all ${
                  activeTab === tab.id
                    ? 'text-[#3b82f6] border-b-2 border-[#3b82f6]'
                    : 'text-[#64748b] hover:text-white'
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.name}
                {tab.count !== undefined && tab.count > 0 && (
                  <span className="text-xs px-1.5 py-0.5 rounded-full bg-[#334155]">
                    {tab.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        </div>

        {/* Overview Tab Content */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Basic Information */}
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
                  <span className="text-[#64748b]">Entity Type</span>
                  <span className="text-white capitalize">{org.entity_type || 'Company'}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-[#334155]">
                  <span className="text-[#64748b]">Sector</span>
                  <span className="text-white">{org.sector || '-'}</span>
                </div>
                <div className="flex justify-between py-2 border-b border-[#334155]">
                  <span className="text-[#64748b]">Established Year</span>
                  <span className="text-white">{org.established_year || '-'}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-[#64748b]">Created On</span>
                  <span className="text-white">
                    {org.created_at ? new Date(org.created_at).toLocaleString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-'}
                  </span>
                </div>
              </div>
            </div>

            {/* Contact Information */}
            <div className="bg-[#1e293b] rounded-xl border border-[#334155] p-5">
              <h3 className="text-white font-medium mb-4 flex items-center gap-2">
                <Mail className="w-4 h-4 text-[#3b82f6]" />
                Contact Information
              </h3>
              <div className="space-y-3">
                {org.primary_email && (
                  <div className="flex justify-between py-2 border-b border-[#334155]">
                    <span className="text-[#64748b]">Email</span>
                    <span className="text-white">{org.primary_email}</span>
                  </div>
                )}
                {org.primary_phone && (
                  <div className="flex justify-between py-2 border-b border-[#334155]">
                    <span className="text-[#64748b]">Phone</span>
                    <span className="text-white">{org.primary_phone}</span>
                  </div>
                )}
                {org.website && (
                  <div className="flex justify-between py-2">
                    <span className="text-[#64748b]">Website</span>
                    <a href={org.website} target="_blank" className="text-[#3b82f6] hover:underline">
                      {org.website}
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Address */}
            <div className="bg-[#1e293b] rounded-xl border border-[#334155] p-5">
              <h3 className="text-white font-medium mb-4 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#3b82f6]" />
                Address
              </h3>
              <div className="space-y-3">
                {org.hq_country && (
                  <div className="flex justify-between py-2 border-b border-[#334155]">
                    <span className="text-[#64748b]">Country</span>
                    <span className="text-white">{org.hq_country}</span>
                  </div>
                )}
                {org.hq_city && (
                  <div className="flex justify-between py-2 border-b border-[#334155]">
                    <span className="text-[#64748b]">City</span>
                    <span className="text-white">{org.hq_city}</span>
                  </div>
                )}
                {org.hq_address && (
                  <div className="flex justify-between py-2">
                    <span className="text-[#64748b]">Address</span>
                    <span className="text-white">{org.hq_address}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Description */}
            <div className="bg-[#1e293b] rounded-xl border border-[#334155] p-5">
              <h3 className="text-white font-medium mb-4 flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#3b82f6]" />
                Description
              </h3>
              <p className="text-[#64748b]">{org.description || 'No description provided'}</p>
            </div>
          </div>
        )}

        {/* Departments Tab - Readonly View */}
        {activeTab === 'departments' && (
          <div className="bg-[#1e293b] rounded-xl border border-[#334155]">
            <div className="p-5 border-b border-[#334155] flex justify-between items-center">
              <h3 className="text-white font-medium">Departments</h3>
              <span className="text-xs text-[#64748b]">{departments.length} departments</span>
            </div>
            {departments.length === 0 ? (
              <div className="p-8 text-center">
                <GitBranch className="w-12 h-12 text-[#64748b] mx-auto mb-3" />
                <p className="text-white">No departments assigned</p>
                <p className="text-[#64748b] text-sm mt-1">This organization has no departments yet</p>
              </div>
            ) : (
              <div className="divide-y divide-[#334155]">
                {departments.map((dept) => (
                  <div key={dept.id} className="p-4 hover:bg-[#0f172a] transition-colors">
                    <Link href={`/departments/${dept.id}`}>
                      <div>
                        <h4 className="text-white font-medium">{dept.name}</h4>
                        {dept.description && <p className="text-[#64748b] text-sm mt-1">{dept.description}</p>}
                        {dept.code && <p className="text-xs text-[#64748b] mt-1">Code: {dept.code}</p>}
                      </div>
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Users Tab - Readonly View */}
        {activeTab === 'users' && (
          <div className="bg-[#1e293b] rounded-xl border border-[#334155]">
            <div className="p-5 border-b border-[#334155] flex justify-between items-center">
              <h3 className="text-white font-medium">Users</h3>
              <span className="text-xs text-[#64748b]">{users.length} users</span>
            </div>
            {users.length === 0 ? (
              <div className="p-8 text-center">
                <Users className="w-12 h-12 text-[#64748b] mx-auto mb-3" />
                <p className="text-white">No users assigned</p>
                <p className="text-[#64748b] text-sm mt-1">This organization has no users yet</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-[#0f172a] border-b border-[#334155]">
                    <tr className="text-left text-xs text-[#64748b]">
                      <th className="px-5 py-3">Name</th>
                      <th className="px-5 py-3">Email</th>
                      <th className="px-5 py-3">Role</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#334155]">
                    {users.map((user) => (
                      <tr key={user.id} className="hover:bg-[#0f172a] transition-colors">
                        <td className="px-5 py-3">
                          <Link href={`/users/${user.id}`}>
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-full bg-[#3b82f6]/20 flex items-center justify-center text-[#3b82f6] text-sm font-medium">
                                {user.full_name?.charAt(0) || 'U'}
                              </div>
                              <span className="text-white text-sm">{user.full_name}</span>
                            </div>
                          </Link>
                        </td>
                        <td className="px-5 py-3 text-[#94a3b8] text-sm">{user.email}</td>
                        <td className="px-5 py-3">
                          <span className="text-xs px-2 py-1 rounded-full bg-purple-500/20 text-purple-500">
                            {user.role}
                          </span>
                        </td>
                        <td className="px-5 py-3">
                          <span className="text-xs px-2 py-1 rounded-full bg-green-500/20 text-green-500">
                            Active
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Branches Tab */}
        {activeTab === 'branches' && (
          <div className="bg-[#1e293b] rounded-xl border border-[#334155] p-8 text-center">
            <MapPin className="w-12 h-12 text-[#64748b] mx-auto mb-3" />
            <p className="text-white">No branches yet</p>
            <p className="text-[#64748b] text-sm mt-1">Add branches for different locations</p>
          </div>
        )}

        {/* Features Tab */}
        {activeTab === 'features' && (
          <div className="bg-[#1e293b] rounded-xl border border-[#334155]">
            <div className="p-5 border-b border-[#334155] flex justify-between items-center">
              <div>
                <h3 className="text-white font-medium">Feature Assignments</h3>
                <p className="text-[#64748b] text-xs mt-1">Control which platform features this organization can access</p>
              </div>
              <button onClick={handleSaveFeatures} disabled={savingFeatures} className="flex items-center gap-2 px-4 py-2 bg-[#3b82f6] rounded-lg text-white text-sm disabled:opacity-60">
                {savingFeatures ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
            <div className="divide-y divide-[#334155]">
              {['Organization', 'Training', 'Security', 'Reporting'].map(category => (
                <div key={category} className="p-4">
                  <h4 className="text-[#94a3b8] text-xs font-medium uppercase mb-3">{category}</h4>
                  <div className="space-y-3">
                    {features.filter((f: any) => f.feature_category === category).map((feat: any) => (
                      <div key={feat.feature_id} className="flex items-center gap-4 p-3 bg-[#0f172a] rounded-lg">
                        <div className="flex-1">
                          <p className="text-white text-sm font-medium">{feat.feature_name}</p>
                        </div>
                        <select
                          value={feat.access_level}
                          onChange={(e) => setFeatures(features.map((f: any) => f.feature_id === feat.feature_id ? { ...f, access_level: e.target.value } : f))}
                          className="px-2 py-1 bg-[#1e293b] border border-[#334155] rounded text-white text-sm"
                        >
                          <option value="none">No Access</option>
                          <option value="view">View Only</option>
                          <option value="edit">Full Edit</option>
                        </select>
                        <input
                          type="number"
                          placeholder="Limit"
                          value={feat.usage_limit || ''}
                          onChange={(e) => setFeatures(features.map((f: any) => f.feature_id === feat.feature_id ? { ...f, usage_limit: e.target.value ? parseInt(e.target.value) : null } : f))}
                          className="w-20 px-2 py-1 bg-[#1e293b] border border-[#334155] rounded text-white text-sm"
                          min="0"
                        />
                        <select
                          value={feat.usage_period || ''}
                          onChange={(e) => setFeatures(features.map((f: any) => f.feature_id === feat.feature_id ? { ...f, usage_period: e.target.value || null } : f))}
                          className="px-2 py-1 bg-[#1e293b] border border-[#334155] rounded text-white text-sm"
                        >
                          <option value="">No Limit</option>
                          <option value="daily">Daily</option>
                          <option value="monthly">Monthly</option>
                          <option value="yearly">Yearly</option>
                        </select>
                        <span className={"text-xs px-2 py-0.5 rounded " + (feat.access_level === 'edit' ? 'bg-green-500/20 text-green-400' : feat.access_level === 'view' ? 'bg-blue-500/20 text-blue-400' : 'bg-[#334155] text-[#64748b]')}>
                          {feat.access_level === 'edit' ? 'Edit' : feat.access_level === 'view' ? 'View' : 'None'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Admins Tab */}
        {activeTab === 'admins' && (
          <div className="bg-[#1e293b] rounded-xl border border-[#334155]">
            <div className="p-5 border-b border-[#334155] flex justify-between items-center">
              <div>
                <h3 className="text-white font-medium">Organization Admins</h3>
                <p className="text-[#64748b] text-xs mt-1">Manage admin accounts for this organization</p>
              </div>
              <button onClick={handleOpenAddAdmin} className="flex items-center gap-2 px-4 py-2 bg-[#3b82f6] rounded-lg text-white text-sm">
                <Plus className="w-4 h-4" /> Add Admin
              </button>
            </div>
            {admins.length === 0 ? (
              <div className="p-8 text-center">
                <UserCheck className="w-12 h-12 text-[#64748b] mx-auto mb-3" />
                <p className="text-white">No admins assigned</p>
                <p className="text-[#64748b] text-sm mt-1">Click "Add Admin" to create one</p>
              </div>
            ) : (
              <div className="divide-y divide-[#334155]">
                {admins.map((admin: any) => (
                  <div key={admin.id} className="p-4 flex items-center justify-between">
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-white font-medium">{admin.full_name}</p>
                        <span className={`text-xs px-2 py-0.5 rounded-full ${admin.is_active ? 'bg-green-500/20 text-green-500' : 'bg-red-500/20 text-red-500'}`}>
                          {admin.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                      <p className="text-[#64748b] text-sm">{admin.email}</p>
                    </div>
                    <div className="flex gap-2">
                      <button onClick={() => handleOpenEditAdmin(admin)} className="p-1 hover:bg-[#0f172a] rounded">
                        <Edit className="w-4 h-4 text-[#94a3b8]" />
                      </button>
                      <button onClick={() => handleToggleAdminActive(admin)} className="p-1 hover:bg-[#0f172a] rounded">
                        <UserCheck className={`w-4 h-4 ${admin.is_active ? 'text-yellow-500' : 'text-green-500'}`} />
                      </button>
                      <button onClick={() => handleDeleteAdmin(admin)} className="p-1 hover:bg-[#0f172a] rounded">
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Add/Edit Admin Modal */}
        {showAdminModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
            <div className="bg-[#1e293b] rounded-xl w-full max-w-md border border-[#334155]">
              <div className="flex justify-between items-center p-4 border-b border-[#334155]">
                <h3 className="text-white font-medium">{editingAdminId ? 'Edit Admin' : 'Invite Admin'}</h3>
                <button onClick={() => setShowAdminModal(false)} className="text-[#64748b] hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleSaveAdmin} className="p-5 space-y-4">
                {!editingAdminId && (
                  <p className="text-[#64748b] text-xs">An invitation email will be sent with a link for them to create their own account and password.</p>
                )}
                {editingAdminId && (
                  <input type="text" placeholder="Full Name" value={adminForm.full_name} onChange={(e) => setAdminForm({ ...adminForm, full_name: e.target.value })} className="w-full px-3 py-2 bg-[#0f172a] border border-[#334155] rounded-lg text-white" required />
                )}
                <input type="email" placeholder="Email" value={adminForm.email} onChange={(e) => setAdminForm({ ...adminForm, email: e.target.value })} className="w-full px-3 py-2 bg-[#0f172a] border border-[#334155] rounded-lg text-white" required />
                {editingAdminId && (
                  <input type="password" placeholder="New Password (leave blank to keep current)" value={adminForm.password} onChange={(e) => setAdminForm({ ...adminForm, password: e.target.value })} className="w-full px-3 py-2 bg-[#0f172a] border border-[#334155] rounded-lg text-white" />
                )}
                <div className="flex gap-3">
                  <button type="button" onClick={() => setShowAdminModal(false)} className="flex-1 py-2 border border-[#334155] rounded-lg text-white">Cancel</button>
                  <button type="submit" disabled={savingAdmin} className="flex-1 py-2 bg-[#3b82f6] rounded-lg text-white disabled:opacity-60">
                    {savingAdmin ? 'Saving...' : (editingAdminId ? 'Save Changes' : 'Send Invite')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Add Department Modal */}
        {showDeptModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
            <div className="bg-[#1e293b] rounded-xl w-full max-w-md border border-[#334155]">
              <div className="flex justify-between items-center p-4 border-b border-[#334155]">
                <h3 className="text-white font-medium">Add Department</h3>
                <button onClick={() => setShowDeptModal(false)} className="text-[#64748b] hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleAddDepartment} className="p-5 space-y-4">
                <input
                  type="text"
                  placeholder="Department Name *"
                  value={deptForm.name}
                  onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0f172a] border border-[#334155] rounded-lg text-white"
                  required
                />
                <textarea
                  placeholder="Description"
                  value={deptForm.description}
                  onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 bg-[#0f172a] border border-[#334155] rounded-lg text-white"
                />
                <div className="flex gap-3">
                  <button type="button" onClick={() => setShowDeptModal(false)} className="flex-1 py-2 border border-[#334155] rounded-lg text-white">Cancel</button>
                  <button type="submit" className="flex-1 py-2 bg-[#3b82f6] text-white rounded-lg">Add</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Add User Modal */}
        {showUserModal && (
          <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
            <div className="bg-[#1e293b] rounded-xl w-full max-w-md border border-[#334155]">
              <div className="flex justify-between items-center p-4 border-b border-[#334155]">
                <h3 className="text-white font-medium">Add User</h3>
                <button onClick={() => setShowUserModal(false)} className="text-[#64748b] hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form onSubmit={handleAddUser} className="p-5 space-y-4">
                <input
                  type="text"
                  placeholder="Full Name *"
                  value={userForm.full_name}
                  onChange={(e) => setUserForm({ ...userForm, full_name: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0f172a] border border-[#334155] rounded-lg text-white"
                  required
                />
                <input
                  type="email"
                  placeholder="Email *"
                  value={userForm.email}
                  onChange={(e) => setUserForm({ ...userForm, email: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0f172a] border border-[#334155] rounded-lg text-white"
                  required
                />
                <select
                  value={userForm.role}
                  onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                  className="w-full px-3 py-2 bg-[#0f172a] border border-[#334155] rounded-lg text-white"
                >
                  <option value="user">User</option>
                  <option value="admin">Admin</option>
                </select>
                <div className="flex gap-3">
                  <button type="button" onClick={() => setShowUserModal(false)} className="flex-1 py-2 border border-[#334155] rounded-lg text-white">Cancel</button>
                  <button type="submit" className="flex-1 py-2 bg-[#3b82f6] text-white rounded-lg">Add</button>
                </div>
              </form>
            </div>
          </div>
        )}

      {showEditModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-[#111827] rounded-xl w-full max-w-2xl border border-[#334155] my-8">
            <div className="flex justify-between items-center p-4 border-b border-[#334155]">
              <h3 className="text-lg font-semibold text-white">Edit Organization</h3>
              <button onClick={() => setShowEditModal(false)} className="text-[#64748b] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveEdit} className="p-4 space-y-4 max-h-[70vh] overflow-y-auto">
              <div className="grid grid-cols-2 gap-3">
                <input type="text" placeholder="Organization Name *" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white col-span-2" required />
                <input type="text" placeholder="Legal Name" value={editForm.legal_name} onChange={(e) => setEditForm({ ...editForm, legal_name: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                <ComboBox value={editForm.sector} onChange={(v) => setEditForm({ ...editForm, sector: v })} options={PRESET_SECTORS} placeholder="Sector (select or type your own)" className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                <ComboBox value={editForm.hq_country} onChange={(v) => setEditForm({ ...editForm, hq_country: v })} options={PRESET_COUNTRIES} placeholder="Country (select or type your own)" className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                <input type="text" placeholder="City" value={editForm.hq_city} onChange={(e) => setEditForm({ ...editForm, hq_city: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                <input type="text" placeholder="Address" value={editForm.hq_address} onChange={(e) => setEditForm({ ...editForm, hq_address: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white col-span-2" />
                <input type="email" placeholder="Primary Email" value={editForm.primary_email} onChange={(e) => setEditForm({ ...editForm, primary_email: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                <input type="text" placeholder="Primary Phone" value={editForm.primary_phone} onChange={(e) => setEditForm({ ...editForm, primary_phone: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white" />
                <input type="text" placeholder="Website" value={editForm.website} onChange={(e) => setEditForm({ ...editForm, website: e.target.value })} className="px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white col-span-2" />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2 bg-[#1f2937] rounded-lg text-[#94a3b8]">Cancel</button>
                <button type="submit" disabled={savingEdit} className="px-4 py-2 bg-[#3b82f6] rounded-lg text-white disabled:opacity-60">
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      </div>
    </Layout>
  );
}
