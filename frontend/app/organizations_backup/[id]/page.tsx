'use client';

import { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Layout from '@/components/Layout';
import { organizationsAPI, api } from '@/lib/api';
import {
  Building2, GitBranch, Users, Edit, Plus, Upload, MapPin, Mail, Phone, Globe, Calendar, CheckCircle,
  AlertCircle, Brain, Activity, X, Eye, UserPlus, Download, Search, Filter, Trash2, Briefcase,
  IdCard, Tag, Flag, UserCheck, Clock, Shield, Image as ImageIcon, Loader2, Link as LinkIcon
} from 'lucide-react';
import toast from 'react-hot-toast';
import Link from 'next/link';

const DEPARTMENT_OPTIONS = [
  'Executive Management', 'Human Resources', 'Information Technology', 'Finance & Accounting',
  'Legal & Compliance', 'Marketing', 'Sales', 'Customer Support', 'Operations', 'Security',
  'Research & Development', 'Product Management', 'Quality Assurance', 'Administration',
  'Procurement', 'Logistics', 'Supply Chain', 'Business Development', 'Corporate Communications',
  'Internal Audit', 'Risk Management', 'Compliance', 'Training & Development', 'Facilities Management',
  'IT Security', 'Network Operations', 'Software Development', 'Data Science', 'Business Intelligence',
  'Project Management Office', 'Technical Support', 'Sales Operations', 'Partner Management',
  'Investor Relations', 'Public Relations', 'Corporate Strategy', 'Mergers & Acquisitions'
];

export default function OrganizationDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const fileInputRef = useRef(null);
  
  const [org, setOrg] = useState(null);
  const [departments, setDepartments] = useState([]);
  const [users, setUsers] = useState([]);
  const [allUsers, setAllUsers] = useState([]);
  const [branches, setBranches] = useState([]);
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [showBranchModal, setShowBranchModal] = useState(false);
  const [showUserModal, setShowUserModal] = useState(false);
  const [editingDept, setEditingDept] = useState(null);
  const [editingBranch, setEditingBranch] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [deptSearch, setDeptSearch] = useState('');
  const [branchSearch, setBranchSearch] = useState('');
  const [userSearch, setUserSearch] = useState('');
  const [selectedUser, setSelectedUser] = useState(null);
  const [showUserDetail, setShowUserDetail] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [showCustomDept, setShowCustomDept] = useState(false);
  const [customDeptName, setCustomDeptName] = useState('');
  const [showEditOrgModal, setShowEditOrgModal] = useState(false);
  const [orgForm, setOrgForm] = useState({});
  
  const [deptForm, setDeptForm] = useState({
    name: '', code: '', description: '', manager_user_id: '', manager_name: '', manager_email: '', contact_phone: '', email: ''
  });
  
  const [branchForm, setBranchForm] = useState({
    name: '', code: '', country: '', city: '', address: '', branch_email: '', branch_phone: '', timezone: '', is_active: true
  });
  
  const [userForm, setUserForm] = useState({
    full_name: '', username: '', email: '', employee_id: '', secondary_email: '',
    mobile_number: '', office_phone: '', phone_extension: '', department_id: '',
    branch_id: '', designation: '', manager_id: '', joining_date: '', status: 'active',
    location: '', notes: '', tags: '', role: 'user', is_active: true
  });

  const countries = ['Pakistan', 'UAE', 'UK', 'USA', 'Canada', 'Australia', 'India', 'Saudi Arabia', 'Qatar'];
  const sectors = ['IT / Software', 'Cybersecurity', 'Banking', 'Finance', 'Healthcare', 'Education', 'Government', 'Airlines & Aviation', 'Logistics', 'Manufacturing', 'Retail', 'Telecom', 'Energy'];

  useEffect(() => { if (id) fetchData(); }, [id]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [orgRes, deptsRes, usersRes, branchesRes, allUsersRes] = await Promise.all([
        organizationsAPI.getById(id),
        api.get('/api/v1/departments/'),
        api.get('/api/v1/users/'),
        api.get('/api/v1/branches/'),
        api.get('/api/v1/users/')
      ]);
      setOrg(orgRes.data);
      setOrgForm(orgRes.data);
      const orgDepartments = deptsRes.data?.filter(d => d.organization_id === id) || [];
      setDepartments(orgDepartments);
      setUsers(usersRes.data?.filter(u => u.organization_id === id) || []);
      setAllUsers(allUsersRes.data || []);
      setBranches(branchesRes.data?.filter(b => b.organization_id === id) || []);
    } catch (error) { 
      console.error('Fetch error:', error);
      toast.error('Failed to fetch data'); 
    } finally { 
      setLoading(false); 
    }
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) { toast.error('Please upload an image file'); return; }
    
    setUploadingLogo(true);
    const formData = new FormData();
    formData.append('logo', file);
    formData.append('organization_id', id);
    
    try {
      const response = await api.post('/api/v1/organizations/upload-logo', formData);
      setOrg({ ...org, logo_url: response.data.logo_url });
      toast.success('Logo uploaded successfully');
    } catch (error) { toast.error('Failed to upload logo'); } finally { setUploadingLogo(false); }
  };

  const handleUpdateOrganization = async (e) => {
    e.preventDefault();
    try {
      await organizationsAPI.update(id, orgForm);
      toast.success('Organization updated successfully');
      setShowEditOrgModal(false);
      fetchData();
    } catch (error) { toast.error('Update failed'); }
  };

  const handleDepartmentChange = (deptId) => {
    const selectedDept = departments.find(d => d.id === deptId);
    setUserForm({ ...userForm, department_id: deptId });
    
    if (selectedDept && selectedDept.manager_id) {
      const manager = allUsers.find(u => u.id === selectedDept.manager_id);
      if (manager) {
        setUserForm(prev => ({ ...prev, manager_id: manager.id }));
        toast.success(`Reporting manager auto-filled: ${manager.full_name}`);
      }
    }
  };

  const handleAddDepartment = async (e) => {
    e.preventDefault();
    try {
      const finalName = showCustomDept ? customDeptName : deptForm.name;
      const submitData = { ...deptForm, name: finalName, organization_id: id };
      
      if (editingDept) {
        await api.put(`/api/v1/departments/${editingDept.id}`, submitData);
        toast.success('Department updated');
      } else {
        await api.post('/api/v1/departments/', submitData);
        toast.success('Department added');
      }
      setShowDeptModal(false);
      setEditingDept(null);
      setDeptForm({ name: '', code: '', description: '', manager_user_id: '', manager_name: '', manager_email: '', contact_phone: '', email: '' });
      setCustomDeptName('');
      setShowCustomDept(false);
      fetchData();
    } catch (error) { toast.error('Operation failed'); }
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    try {
      const username = userForm.username || userForm.email.split('@')[0];
      const submitData = { ...userForm, username, organization_id: id };
      
      if (editingUser) {
        await api.put(`/api/v1/users/${editingUser.id}`, submitData);
        toast.success('Employee updated');
      } else {
        await api.post('/api/v1/users/', submitData);
        toast.success('Employee added');
      }
      setShowUserModal(false);
      setEditingUser(null);
      setUserForm({
        full_name: '', username: '', email: '', employee_id: '', secondary_email: '',
        mobile_number: '', office_phone: '', phone_extension: '', department_id: '',
        branch_id: '', designation: '', manager_id: '', joining_date: '', status: 'active',
        location: '', notes: '', tags: '', role: 'user', is_active: true
      });
      fetchData();
    } catch (error) { 
      console.error('Add user error:', error);
      toast.error('Operation failed'); 
    }
  };

  const handleAddBranch = async (e) => {
    e.preventDefault();
    try {
      if (editingBranch) await api.put(`/api/v1/branches/${editingBranch.id}`, { ...branchForm, organization_id: id });
      else await api.post('/api/v1/branches/', { ...branchForm, organization_id: id });
      toast.success(editingBranch ? 'Branch updated' : 'Branch added');
      setShowBranchModal(false);
      setEditingBranch(null);
      setBranchForm({ name: '', code: '', country: '', city: '', address: '', branch_email: '', branch_phone: '', timezone: '', is_active: true });
      fetchData();
    } catch (error) { toast.error('Operation failed'); }
  };

  const handleDeleteDepartment = async (deptId, name) => {
    if (confirm(`Delete "${name}"?`)) { try { await api.delete(`/api/v1/departments/${deptId}`); toast.success('Deleted'); fetchData(); } catch (error) { toast.error('Failed'); } }
  };

  const handleDeleteUser = async (userId, name) => {
    if (confirm(`Delete "${name}"?`)) { try { await api.delete(`/api/v1/users/${userId}`); toast.success('Deleted'); fetchData(); } catch (error) { toast.error('Failed'); } }
  };

  const handleDeleteBranch = async (branchId, name) => {
    if (confirm(`Delete "${name}"?`)) { try { await api.delete(`/api/v1/branches/${branchId}`); toast.success('Deleted'); fetchData(); } catch (error) { toast.error('Failed'); } }
  };

  const getDepartmentName = (deptId) => departments.find(d => d.id === deptId)?.name || '-';
  
  const getManagersForOrg = () => {
    return allUsers.filter(u => 
      u.organization_id === id && 
      (u.role === 'manager' || u.role === 'org_admin' || u.role === 'super_admin') &&
      u.id !== editingUser?.id
    );
  };

  const filteredDepartments = departments.filter(d => d.name.toLowerCase().includes(deptSearch.toLowerCase()));
  const filteredBranches = branches.filter(b => b.name.toLowerCase().includes(branchSearch.toLowerCase()) || b.country.toLowerCase().includes(branchSearch.toLowerCase()));
  const filteredUsers = users.filter(u => u.full_name?.toLowerCase().includes(userSearch.toLowerCase()) || u.email?.toLowerCase().includes(userSearch.toLowerCase()));

  if (loading) return <Layout><div className="text-center py-12">Loading...</div></Layout>;
  if (!org) return <Layout><div className="text-center py-12 text-red-500">Not found</div></Layout>;

  return (
    <Layout>
      <div className="space-y-6">
        {/* Hero Section with Logo and Organization Details */}
        <div className="bg-gradient-to-r from-[#111827] to-[#1F2937] rounded-xl p-6 border border-[#334155]">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-5">
              {/* Logo Upload Section */}
              <div className="relative group">
                <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-[#3B82F6] to-[#06B6D4] flex items-center justify-center overflow-hidden shadow-lg">
                  {org.logo_url ? (
                    <img src={org.logo_url} alt={org.name} className="w-full h-full object-cover" />
                  ) : (
                    <Building2 className="w-12 h-12 text-white" />
                  )}
                </div>
                <button 
                  onClick={() => fileInputRef.current?.click()} 
                  className="absolute inset-0 bg-black/60 rounded-2xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-all duration-200"
                  disabled={uploadingLogo}
                >
                  {uploadingLogo ? <Loader2 className="w-6 h-6 text-white animate-spin" /> : <ImageIcon className="w-6 h-6 text-white" />}
                </button>
                <input ref={fileInputRef} type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
              </div>
              
              {/* Organization Info */}
              <div>
                <div className="flex items-center gap-3 flex-wrap">
                  <h1 className="text-3xl font-bold text-white">{org.name}</h1>
                  <span className={`text-xs px-2 py-1 rounded-full ${org.is_active ? 'bg-green-500/20 text-green-500' : 'bg-red-500/20 text-red-500'}`}>
                    {org.is_active ? '● Active' : '● Inactive'}
                  </span>
                  {org.is_multinational && <span className="text-xs px-2 py-1 rounded-full bg-[#06B6D4]/20 text-[#06B6D4]">🌍 Multinational</span>}
                </div>
                <p className="text-[#94A3B8] mt-1">{org.sector || 'Not specified'} • {org.entity_type?.replace('_', ' ') || 'Company'}</p>
                <div className="flex flex-wrap gap-4 mt-2 text-sm text-[#94A3B8]">
                  {org.hq_country && <div className="flex items-center gap-1"><MapPin className="w-3 h-3" /> {org.hq_city ? `${org.hq_city}, ` : ''}{org.hq_country}</div>}
                  {org.primary_email && <div className="flex items-center gap-1"><Mail className="w-3 h-3" /> {org.primary_email}</div>}
                  {org.primary_phone && <div className="flex items-center gap-1"><Phone className="w-3 h-3" /> {org.primary_phone}</div>}
                  {org.website && <div className="flex items-center gap-1"><Globe className="w-3 h-3" /> <a href={org.website} target="_blank" className="text-[#3B82F6] hover:underline">{org.website}</a></div>}
                  {org.established_year && <div className="flex items-center gap-1"><Calendar className="w-3 h-3" /> Est. {org.established_year}</div>}
                </div>
                {org.hq_address && <p className="text-xs text-[#94A3B8] mt-2 flex items-center gap-1"><MapPin className="w-3 h-3" /> {org.hq_address}</p>}
              </div>
            </div>
            <button onClick={() => setShowEditOrgModal(true)} className="flex items-center gap-2 px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-[#94A3B8] hover:text-white transition-colors">
              <Edit className="w-4 h-4" /> Edit Profile
            </button>
          </div>
          
          {/* Stats Cards - Clickable Overview Cards */}
          <div className="grid grid-cols-3 gap-4 mt-6 pt-6 border-t border-[#334155]">
            <div 
              onClick={() => setActiveTab('branches')} 
              className="text-center p-4 bg-[#1F2937]/50 rounded-xl cursor-pointer hover:bg-[#1F2937] transition-all hover:scale-105 group"
            >
              <GitBranch className="w-8 h-8 text-[#06B6D4] mx-auto mb-2 opacity-70 group-hover:opacity-100" />
              <p className="text-3xl font-bold text-white">{branches.length}</p>
              <p className="text-sm text-[#94A3B8]">Branches</p>
              <p className="text-xs text-[#3B82F6] mt-1 opacity-0 group-hover:opacity-100 transition-opacity">Click to view →</p>
            </div>
            <div 
              onClick={() => setActiveTab('departments')} 
              className="text-center p-4 bg-[#1F2937]/50 rounded-xl cursor-pointer hover:bg-[#1F2937] transition-all hover:scale-105 group"
            >
              <Building2 className="w-8 h-8 text-[#3B82F6] mx-auto mb-2 opacity-70 group-hover:opacity-100" />
              <p className="text-3xl font-bold text-white">{departments.length}</p>
              <p className="text-sm text-[#94A3B8]">Departments</p>
              <p className="text-xs text-[#3B82F6] mt-1 opacity-0 group-hover:opacity-100 transition-opacity">Click to view →</p>
            </div>
            <div 
              onClick={() => setActiveTab('users')} 
              className="text-center p-4 bg-[#1F2937]/50 rounded-xl cursor-pointer hover:bg-[#1F2937] transition-all hover:scale-105 group"
            >
              <Users className="w-8 h-8 text-[#10B981] mx-auto mb-2 opacity-70 group-hover:opacity-100" />
              <p className="text-3xl font-bold text-white">{users.length}</p>
              <p className="text-sm text-[#94A3B8]">Employees</p>
              <p className="text-xs text-[#3B82F6] mt-1 opacity-0 group-hover:opacity-100 transition-opacity">Click to view →</p>
            </div>
          </div>
        </div>

        {/* Tabs Navigation */}
        <div className="border-b border-[#334155]">
          <div className="flex gap-2">
            <button onClick={() => setActiveTab('overview')} className={`px-5 py-2.5 text-sm font-medium rounded-t-lg transition-all ${activeTab === 'overview' ? 'bg-[#1F2937] text-[#3B82F6] border-t border-x border-[#334155]' : 'text-[#94A3B8] hover:text-white'}`}>📋 Overview</button>
            <button onClick={() => setActiveTab('departments')} className={`px-5 py-2.5 text-sm font-medium rounded-t-lg transition-all ${activeTab === 'departments' ? 'bg-[#1F2937] text-[#3B82F6] border-t border-x border-[#334155]' : 'text-[#94A3B8] hover:text-white'}`}>🏢 Departments ({departments.length})</button>
            <button onClick={() => setActiveTab('users')} className={`px-5 py-2.5 text-sm font-medium rounded-t-lg transition-all ${activeTab === 'users' ? 'bg-[#1F2937] text-[#3B82F6] border-t border-x border-[#334155]' : 'text-[#94A3B8] hover:text-white'}`}>👥 Employees ({users.length})</button>
            <button onClick={() => setActiveTab('branches')} className={`px-5 py-2.5 text-sm font-medium rounded-t-lg transition-all ${activeTab === 'branches' ? 'bg-[#1F2937] text-[#3B82F6] border-t border-x border-[#334155]' : 'text-[#94A3B8] hover:text-white'}`}>📍 Branches ({branches.length})</button>
          </div>
        </div>

        {/* Overview Tab - Complete Company Information */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Main Information */}
            <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2"><Building2 className="w-5 h-5 text-[#3B82F6]" /> Company Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><p className="text-xs text-[#94A3B8]">Organization Name</p><p className="text-white font-medium">{org.name}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Legal Name</p><p className="text-white">{org.legal_name || '-'}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Display Name</p><p className="text-white">{org.display_name || '-'}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Entity Type</p><p className="text-white capitalize">{org.entity_type?.replace('_', ' ') || '-'}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Classification</p><p className="text-white capitalize">{org.classification_type || '-'}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Sector</p><p className="text-white">{org.sector || '-'}{org.custom_sector && ` (${org.custom_sector})`}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Established Year</p><p className="text-white">{org.established_year || '-'}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Website</p><p className="text-white">{org.website ? <a href={org.website} target="_blank" className="text-[#3B82F6] hover:underline">{org.website}</a> : '-'}</p></div>
                <div className="col-span-2"><p className="text-xs text-[#94A3B8]">Description</p><p className="text-white">{org.description || 'No description'}</p></div>
                <div className="col-span-2"><p className="text-xs text-[#94A3B8]">Notes</p><p className="text-white">{org.notes || 'No notes'}</p></div>
              </div>
            </div>

            {/* Contact Information */}
            <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2"><Phone className="w-5 h-5 text-[#3B82F6]" /> Contact Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><p className="text-xs text-[#94A3B8]">Primary Email</p><p className="text-white">{org.primary_email || '-'}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Secondary Email</p><p className="text-white">{org.secondary_email || '-'}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Primary Phone</p><p className="text-white">{org.primary_phone || '-'}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Mobile</p><p className="text-white">{org.mobile || '-'}</p></div>
              </div>
            </div>

            {/* Address Information */}
            <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
              <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2"><MapPin className="w-5 h-5 text-[#3B82F6]" /> Address Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div><p className="text-xs text-[#94A3B8]">Headquarters Country</p><p className="text-white">{org.hq_country || '-'}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Headquarters City</p><p className="text-white">{org.hq_city || '-'}</p></div>
                <div className="col-span-2"><p className="text-xs text-[#94A3B8]">Headquarters Address</p><p className="text-white">{org.hq_address || '-'}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Multinational</p><p className="text-white">{org.is_multinational ? 'Yes' : 'No'}</p></div>
              </div>
            </div>

            {/* AI Insights */}
            <div className="bg-gradient-to-r from-[#3B82F6]/10 to-[#06B6D4]/10 rounded-xl p-6 border border-[#3B82F6]/20">
              <div className="flex items-center gap-2 mb-4"><Brain className="w-5 h-5 text-[#3B82F6]" /><h3 className="text-lg font-semibold text-white">AI Insights</h3></div>
              <div className="space-y-3">
                <div className="flex items-start gap-2 p-2 bg-yellow-500/10 rounded-lg"><AlertCircle className="w-4 h-4 text-yellow-500 mt-0.5" /><p className="text-sm text-[#94A3B8]">Complete department manager assignments for better structure</p></div>
                <div className="flex items-start gap-2 p-2 bg-blue-500/10 rounded-lg"><CheckCircle className="w-4 h-4 text-blue-500 mt-0.5" /><p className="text-sm text-[#94A3B8]">Organization structure is {Math.min(100, Math.round((departments.length + users.length + branches.length) / 30 * 100))}% complete</p></div>
                {branches.length === 0 && <div className="flex items-start gap-2 p-2 bg-orange-500/10 rounded-lg"><AlertCircle className="w-4 h-4 text-orange-500 mt-0.5" /><p className="text-sm text-[#94A3B8]">Add branches to expand your global presence</p></div>}
              </div>
            </div>
          </div>
        )}

        {/* Departments Tab */}
        {activeTab === 'departments' && (
          <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
            <div className="flex justify-between mb-4">
              <div className="flex-1 relative"><Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#94A3B8]" /><input type="text" placeholder="Search departments..." value={deptSearch} onChange={(e) => setDeptSearch(e.target.value)} className="w-full pl-10 pr-4 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
              <button onClick={() => setShowDeptModal(true)} className="ml-4 px-3 py-2 bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg text-white transition-colors flex items-center gap-2"><Plus className="w-4 h-4" /> Add Department</button>
            </div>
            {filteredDepartments.length === 0 ? (
              <div className="text-center py-12 text-[#94A3B8]">No departments yet. Click "Add Department" to create one.</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredDepartments.map(dept => (
                  <div key={dept.id} className="bg-[#1F2937] rounded-lg p-4 border border-[#334155] hover:border-[#3B82F6] transition-all cursor-pointer" onClick={() => router.push(`/departments/${dept.id}`)}>
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-semibold text-white text-lg">{dept.name}</h4>
                        <p className="text-xs text-[#94A3B8]">Code: {dept.code || 'N/A'}</p>
                        <p className="text-xs text-[#94A3B8] mt-1">👤 Manager: {dept.manager_name || 'Not assigned'}</p>
                      </div>
                      <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                        <button onClick={() => { setEditingDept(dept); setDeptForm(dept); setShowDeptModal(true); }} className="p-1.5 hover:bg-[#111827] rounded-lg"><Edit className="w-3.5 h-3.5 text-[#94A3B8]" /></button>
                        <button onClick={() => handleDeleteDepartment(dept.id, dept.name)} className="p-1.5 hover:bg-red-500/20 rounded-lg"><Trash2 className="w-3.5 h-3.5 text-red-500" /></button>
                      </div>
                    </div>
                    <div className="mt-3 pt-3 border-t border-[#334155] flex justify-between items-center">
                      <span className="text-sm text-white"><Users className="w-3.5 h-3.5 inline mr-1" /> {users.filter(u => u.department_id === dept.id).length} Employees</span>
                      <Eye className="w-4 h-4 text-[#94A3B8] hover:text-white transition-colors" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Users Tab */}
        {activeTab === 'users' && (
          <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
            <div className="flex justify-between mb-4 flex-wrap gap-3">
              <div className="flex-1 relative"><Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#94A3B8]" /><input type="text" placeholder="Search employees..." value={userSearch} onChange={(e) => setUserSearch(e.target.value)} className="w-full pl-10 pr-4 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
              <button onClick={() => setShowUserModal(true)} className="px-3 py-2 bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg text-white transition-colors flex items-center gap-2"><Plus className="w-4 h-4" /> Add Employee</button>
            </div>
            {filteredUsers.length === 0 ? (
              <div className="text-center py-12 text-[#94A3B8]">No employees yet. Click "Add Employee" to add team members.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="border-b border-[#334155] bg-[#1F2937]">
                    <tr className="text-left">
                      <th className="px-4 py-3 text-xs font-medium text-[#94A3B8]">Employee</th>
                      <th className="px-4 py-3 text-xs font-medium text-[#94A3B8]">Email</th>
                      <th className="px-4 py-3 text-xs font-medium text-[#94A3B8]">Department</th>
                      <th className="px-4 py-3 text-xs font-medium text-[#94A3B8]">Designation</th>
                      <th className="px-4 py-3 text-xs font-medium text-[#94A3B8]">Role</th>
                      <th className="px-4 py-3 text-xs font-medium text-[#94A3B8]">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.map(user => (
                      <tr key={user.id} className="border-b border-[#334155] hover:bg-[#1F2937]/50 transition-colors cursor-pointer" onClick={() => router.push(`/users/${user.id}`)}>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-8 h-8 rounded-full bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] flex items-center justify-center">
                              <span className="text-xs font-bold text-white">{user.full_name?.charAt(0) || '?'}</span>
                            </div>
                            <span className="text-sm text-white">{user.full_name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-sm text-[#94A3B8]">{user.email}</td>
                        <td className="px-4 py-3 text-sm text-[#94A3B8]">{getDepartmentName(user.department_id)}</td>
                        <td className="px-4 py-3 text-sm text-[#94A3B8]">{user.designation || '-'}</td>
                        <td className="px-4 py-3"><span className="text-xs px-2 py-1 rounded-full bg-purple-500/20 text-purple-500">{user.role}</span></td>
                        <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                          <div className="flex gap-1">
                            <button onClick={() => { setEditingUser(user); setUserForm(user); setShowUserModal(true); }} className="p-1 hover:bg-[#111827] rounded"><Edit className="w-3.5 h-3.5 text-[#94A3B8]" /></button>
                            <button onClick={() => handleDeleteUser(user.id, user.full_name)} className="p-1 hover:bg-red-500/20 rounded"><Trash2 className="w-3.5 h-3.5 text-red-500" /></button>
                          </div>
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
          <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
            <div className="flex justify-between mb-4">
              <div className="flex-1 relative"><Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#94A3B8]" /><input type="text" placeholder="Search branches..." value={branchSearch} onChange={(e) => setBranchSearch(e.target.value)} className="w-full pl-10 pr-4 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
              <button onClick={() => setShowBranchModal(true)} className="ml-4 px-3 py-2 bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg text-white transition-colors flex items-center gap-2"><Plus className="w-4 h-4" /> Add Branch</button>
            </div>
            {filteredBranches.length === 0 ? (
              <div className="text-center py-12 text-[#94A3B8]">No branches yet. Click "Add Branch" to add office locations.</div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredBranches.map(branch => (
                  <div key={branch.id} className="bg-[#1F2937] rounded-lg p-4 border border-[#334155] hover:border-[#3B82F6] transition-all">
                    <div className="flex justify-between">
                      <div>
                        <h4 className="font-semibold text-white">{branch.name}</h4>
                        <p className="text-xs text-[#94A3B8] mt-1">📍 {branch.country} • {branch.city}</p>
                      </div>
                      <div className="flex gap-1">
                        <button onClick={() => { setEditingBranch(branch); setBranchForm(branch); setShowBranchModal(true); }} className="p-1 hover:bg-[#111827] rounded"><Edit className="w-3.5 h-3.5 text-[#94A3B8]" /></button>
                        <button onClick={() => handleDeleteBranch(branch.id, branch.name)} className="p-1 hover:bg-red-500/20 rounded"><Trash2 className="w-3.5 h-3.5 text-red-500" /></button>
                      </div>
                    </div>
                    <p className="text-xs text-[#94A3B8] mt-2">{branch.address || 'No address'}</p>
                    {(branch.branch_email || branch.branch_phone) && (
                      <div className="mt-2 flex gap-3 text-xs text-[#94A3B8]">
                        {branch.branch_email && <span className="flex items-center gap-1"><Mail className="w-3 h-3" /> {branch.branch_email}</span>}
                        {branch.branch_phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {branch.branch_phone}</span>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Edit Organization Modal */}
      {showEditOrgModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-[#111827] rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-[#111827] border-b border-[#334155] p-4 flex justify-between">
              <h3 className="text-lg font-semibold text-white">Edit Organization</h3>
              <button onClick={() => setShowEditOrgModal(false)}><X className="w-5 h-5 text-[#94A3B8]" /></button>
            </div>
            <form onSubmit={handleUpdateOrganization} className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-xs text-[#94A3B8] mb-1">Organization Name</label><input type="text" value={orgForm.name || ''} onChange={(e) => setOrgForm({...orgForm, name: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
                <div><label className="block text-xs text-[#94A3B8] mb-1">Legal Name</label><input type="text" value={orgForm.legal_name || ''} onChange={(e) => setOrgForm({...orgForm, legal_name: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-xs text-[#94A3B8] mb-1">Sector</label><select value={orgForm.sector || ''} onChange={(e) => setOrgForm({...orgForm, sector: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white"><option value="">Select Sector</option>{sectors.map(s => <option key={s} value={s}>{s}</option>)}</select></div>
                <div><label className="block text-xs text-[#94A3B8] mb-1">Country</label><select value={orgForm.hq_country || ''} onChange={(e) => setOrgForm({...orgForm, hq_country: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white"><option value="">Select Country</option>{countries.map(c => <option key={c} value={c}>{c}</option>)}</select></div>
              </div>
              <div><label className="block text-xs text-[#94A3B8] mb-1">Primary Email</label><input type="email" value={orgForm.primary_email || ''} onChange={(e) => setOrgForm({...orgForm, primary_email: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
              <div><label className="block text-xs text-[#94A3B8] mb-1">Website</label><input type="text" value={orgForm.website || ''} onChange={(e) => setOrgForm({...orgForm, website: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
              <div><label className="block text-xs text-[#94A3B8] mb-1">Description</label><textarea rows={3} value={orgForm.description || ''} onChange={(e) => setOrgForm({...orgForm, description: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
              <div className="flex justify-end gap-3 pt-4 border-t border-[#334155]"><button type="button" onClick={() => setShowEditOrgModal(false)} className="px-4 py-2 bg-[#1F2937] rounded-lg text-[#94A3B8]">Cancel</button><button type="submit" className="px-4 py-2 bg-[#3B82F6] rounded-lg text-white">Update</button></div>
            </form>
          </div>
        </div>
      )}

      {/* Department Modal */}
      {showDeptModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-[#111827] rounded-xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-[#111827] border-b border-[#334155] p-4 flex justify-between">
              <h3 className="text-lg font-semibold text-white">{editingDept ? 'Edit Department' : 'Add Department'}</h3>
              <button onClick={() => setShowDeptModal(false)}><X className="w-5 h-5 text-[#94A3B8]" /></button>
            </div>
            <form onSubmit={handleAddDepartment} className="p-4 space-y-4">
              <div><label className="block text-sm text-[#94A3B8] mb-1">Department Name *</label>
                {!showCustomDept ? (
                  <div className="flex gap-2"><select value={deptForm.name} onChange={(e) => setDeptForm({...deptForm, name: e.target.value})} className="flex-1 px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" required><option value="">Select Department</option>{DEPARTMENT_OPTIONS.map(opt => <option key={opt} value={opt}>{opt}</option>)}</select><button type="button" onClick={() => setShowCustomDept(true)} className="px-3 py-2 bg-[#3B82F6] rounded-lg text-white text-sm">+ Custom</button></div>
                ) : (<div className="flex gap-2"><input type="text" placeholder="Enter custom department name" value={customDeptName} onChange={(e) => setCustomDeptName(e.target.value)} className="flex-1 px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" required /><button type="button" onClick={() => { setShowCustomDept(false); setCustomDeptName(''); }} className="px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-[#94A3B8]">Cancel</button></div>)}
              </div>
              <div className="grid grid-cols-2 gap-4"><div><label className="block text-sm text-[#94A3B8] mb-1">Department Code</label><input type="text" value={deptForm.code} onChange={(e) => setDeptForm({...deptForm, code: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" placeholder="e.g., HR, IT, FIN" /></div><div><label className="block text-sm text-[#94A3B8] mb-1">Department Email</label><input type="email" value={deptForm.email} onChange={(e) => setDeptForm({...deptForm, email: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div></div>
              <div><label className="block text-sm text-[#94A3B8] mb-1">Description</label><textarea value={deptForm.description} onChange={(e) => setDeptForm({...deptForm, description: e.target.value})} rows={3} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
              <div className="grid grid-cols-2 gap-4"><div><label className="block text-sm text-[#94A3B8] mb-1">Manager Name</label><input type="text" value={deptForm.manager_name} onChange={(e) => setDeptForm({...deptForm, manager_name: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div><div><label className="block text-sm text-[#94A3B8] mb-1">Manager Email</label><input type="email" value={deptForm.manager_email} onChange={(e) => setDeptForm({...deptForm, manager_email: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div></div>
              <div><label className="block text-sm text-[#94A3B8] mb-1">Contact Number</label><input type="text" value={deptForm.contact_phone} onChange={(e) => setDeptForm({...deptForm, contact_phone: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
              <div className="flex justify-end gap-3 pt-4 border-t border-[#334155]"><button type="button" onClick={() => setShowDeptModal(false)} className="px-4 py-2 bg-[#1F2937] rounded-lg text-[#94A3B8]">Cancel</button><button type="submit" className="px-4 py-2 bg-[#3B82F6] rounded-lg text-white">{editingDept ? 'Update' : 'Create'}</button></div>
            </form>
          </div>
        </div>
      )}

      {/* User Modal */}
      {showUserModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-[#111827] rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-[#111827] border-b border-[#334155] p-4 flex justify-between">
              <h3 className="text-lg font-semibold text-white">{editingUser ? 'Edit Employee' : 'Add Employee'}</h3>
              <button onClick={() => setShowUserModal(false)}><X className="w-5 h-5 text-[#94A3B8]" /></button>
            </div>
            <form onSubmit={handleAddUser} className="p-4 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-xs text-[#94A3B8] mb-1">Full Name *</label><input type="text" required value={userForm.full_name} onChange={(e) => setUserForm({...userForm, full_name: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
                <div><label className="block text-xs text-[#94A3B8] mb-1">Username</label><input type="text" value={userForm.username} onChange={(e) => setUserForm({...userForm, username: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" placeholder="Auto from email" /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-xs text-[#94A3B8] mb-1">Primary Email *</label><input type="email" required value={userForm.email} onChange={(e) => setUserForm({...userForm, email: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
                <div><label className="block text-xs text-[#94A3B8] mb-1">Secondary Email</label><input type="email" value={userForm.secondary_email} onChange={(e) => setUserForm({...userForm, secondary_email: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-xs text-[#94A3B8] mb-1">Employee ID</label><input type="text" value={userForm.employee_id} onChange={(e) => setUserForm({...userForm, employee_id: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
                <div><label className="block text-xs text-[#94A3B8] mb-1">Designation</label><input type="text" value={userForm.designation} onChange={(e) => setUserForm({...userForm, designation: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-xs text-[#94A3B8] mb-1">Mobile Number</label><input type="text" value={userForm.mobile_number} onChange={(e) => setUserForm({...userForm, mobile_number: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
                <div><label className="block text-xs text-[#94A3B8] mb-1">Office Phone</label><input type="text" value={userForm.office_phone} onChange={(e) => setUserForm({...userForm, office_phone: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-xs text-[#94A3B8] mb-1">Phone Extension</label><input type="text" value={userForm.phone_extension} onChange={(e) => setUserForm({...userForm, phone_extension: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
                <div><label className="block text-xs text-[#94A3B8] mb-1">Department</label>
                  <select value={userForm.department_id} onChange={(e) => handleDepartmentChange(e.target.value)} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white">
                    <option value="">Select Department</option>
                    {departments.map(d => <option key={d.id} value={d.id}>{d.name} {d.manager_name ? `(Manager: ${d.manager_name})` : ''}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-xs text-[#94A3B8] mb-1">Branch</label><select value={userForm.branch_id} onChange={(e) => setUserForm({...userForm, branch_id: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white"><option value="">Select Branch</option>{branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
                <div><label className="block text-xs text-[#94A3B8] mb-1">Reporting Manager</label>
                  <select value={userForm.manager_id} onChange={(e) => setUserForm({...userForm, manager_id: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white">
                    <option value="">Select Manager</option>
                    {getManagersForOrg().map(m => <option key={m.id} value={m.id}>{m.full_name} ({m.role})</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-xs text-[#94A3B8] mb-1">Joining Date</label><input type="date" value={userForm.joining_date} onChange={(e) => setUserForm({...userForm, joining_date: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
                <div><label className="block text-xs text-[#94A3B8] mb-1">Status</label><select value={userForm.status} onChange={(e) => setUserForm({...userForm, status: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white"><option value="active">Active</option><option value="inactive">Inactive</option><option value="on_leave">On Leave</option><option value="terminated">Terminated</option></select></div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-xs text-[#94A3B8] mb-1">Location</label><input type="text" value={userForm.location} onChange={(e) => setUserForm({...userForm, location: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
                <div><label className="block text-xs text-[#94A3B8] mb-1">Tags</label><input type="text" value={userForm.tags} onChange={(e) => setUserForm({...userForm, tags: e.target.value})} placeholder="HR, Full-time, Remote" className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
              </div>
              <div><label className="block text-xs text-[#94A3B8] mb-1">Notes</label><textarea rows={2} value={userForm.notes} onChange={(e) => setUserForm({...userForm, notes: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
              <div className="grid grid-cols-2 gap-4">
                <div><label className="block text-xs text-[#94A3B8] mb-1">Role</label><select value={userForm.role} onChange={(e) => setUserForm({...userForm, role: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white"><option value="user">User</option><option value="manager">Manager</option><option value="org_admin">Organization Admin</option><option value="super_admin">Super Admin</option></select></div>
                <div className="flex items-center pt-6"><label className="flex items-center gap-2"><input type="checkbox" checked={userForm.is_active} onChange={(e) => setUserForm({...userForm, is_active: e.target.checked})} className="rounded border-[#334155] bg-[#1F2937] text-[#3B82F6]" /><span className="text-sm text-[#94A3B8]">Active Account</span></label></div>
              </div>
              <div className="flex justify-end gap-3 pt-4 border-t border-[#334155]"><button type="button" onClick={() => setShowUserModal(false)} className="px-4 py-2 bg-[#1F2937] rounded-lg text-[#94A3B8]">Cancel</button><button type="submit" className="px-4 py-2 bg-[#3B82F6] rounded-lg text-white">{editingUser ? 'Update' : 'Create'}</button></div>
            </form>
          </div>
        </div>
      )}

      {/* Branch Modal */}
      {showBranchModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#111827] rounded-xl w-full max-w-md">
            <div className="p-4 border-b border-[#334155] flex justify-between"><h3 className="text-lg font-semibold text-white">{editingBranch ? 'Edit Branch' : 'Add Branch'}</h3><button onClick={() => setShowBranchModal(false)}><X className="w-5 h-5 text-[#94A3B8]" /></button></div>
            <form onSubmit={handleAddBranch} className="p-4 space-y-3">
              <input type="text" placeholder="Branch Name *" value={branchForm.name} onChange={(e) => setBranchForm({...branchForm, name: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" required />
              <input type="text" placeholder="Code" value={branchForm.code} onChange={(e) => setBranchForm({...branchForm, code: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" />
              <select value={branchForm.country} onChange={(e) => setBranchForm({...branchForm, country: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" required><option value="">Select Country</option>{countries.map(c => <option key={c} value={c}>{c}</option>)}</select>
              <input type="text" placeholder="City" value={branchForm.city} onChange={(e) => setBranchForm({...branchForm, city: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" />
              <textarea placeholder="Address" value={branchForm.address} onChange={(e) => setBranchForm({...branchForm, address: e.target.value})} rows={2} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" />
              <input type="email" placeholder="Email" value={branchForm.branch_email} onChange={(e) => setBranchForm({...branchForm, branch_email: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" />
              <input type="text" placeholder="Phone" value={branchForm.branch_phone} onChange={(e) => setBranchForm({...branchForm, branch_phone: e.target.value})} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" />
              <div className="flex justify-end gap-3 pt-3"><button type="button" onClick={() => setShowBranchModal(false)} className="px-4 py-2 bg-[#1F2937] rounded-lg text-[#94A3B8]">Cancel</button><button type="submit" className="px-4 py-2 bg-[#3B82F6] rounded-lg text-white">{editingBranch ? 'Update' : 'Create'}</button></div>
            </form>
          </div>
        </div>
      )}
    </Layout>
  );
}
