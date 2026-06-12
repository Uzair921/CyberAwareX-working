'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import {
  User, Mail, Phone, Briefcase, Calendar, MapPin,
  Shield, Edit, ArrowLeft, Building2, Users,
  Tag, FileText, CheckCircle, AlertCircle,
  Download, Upload, MoreVertical
} from 'lucide-react';
import toast from 'react-hot-toast';
import Link from 'next/link';

export default function UserProfilePage() {
  const { id } = useParams();
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showEditModal, setShowEditModal] = useState(false);
  const [formData, setFormData] = useState({});

  useEffect(() => {
    fetchUser();
  }, [id]);

  const fetchUser = async () => {
    try {
      const response = await api.get(`/api/v1/users/${id}`);
      setUser(response.data);
      setFormData(response.data);
    } catch (error) {
      toast.error('Failed to fetch user details');
      router.push('/users');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await api.put(`/api/v1/users/${id}`, formData);
      toast.success('User updated successfully');
      setShowEditModal(false);
      fetchUser();
    } catch (error) {
      toast.error('Update failed');
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64 text-[#94A3B8]">Loading...</div>
      </Layout>
    );
  }

  if (!user) return null;

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <button onClick={() => router.back()} className="p-2 hover:bg-[#1F2937] rounded-lg transition-colors">
              <ArrowLeft className="w-5 h-5 text-[#94A3B8]" />
            </button>
            <div>
              <h1 className="text-2xl font-bold text-white">Employee Profile</h1>
              <p className="text-[#94A3B8] mt-1">View and manage employee information</p>
            </div>
          </div>
          <button onClick={() => setShowEditModal(true)} className="flex items-center gap-2 px-4 py-2 bg-[#3B82F6] hover:bg-[#2563EB] rounded-lg text-white">
            <Edit className="w-4 h-4" /> Edit Profile
          </button>
        </div>

        {/* Profile Header */}
        <div className="bg-gradient-to-r from-[#111827] to-[#1F2937] rounded-xl p-6 border border-[#334155]">
          <div className="flex items-center gap-6">
            <div className="w-24 h-24 rounded-full bg-gradient-to-r from-[#3B82F6] to-[#06B6D4] flex items-center justify-center">
              <span className="text-3xl font-bold text-white">{user.full_name?.charAt(0) || user.username?.charAt(0)}</span>
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="text-2xl font-bold text-white">{user.full_name}</h2>
                <span className="text-xs px-2 py-1 rounded-full bg-purple-500/20 text-purple-500">{user.role}</span>
                <span className={`text-xs px-2 py-1 rounded-full ${user.is_active ? 'bg-green-500/20 text-green-500' : 'bg-red-500/20 text-red-500'}`}>
                  {user.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>
              <p className="text-[#94A3B8] mt-1">{user.designation || 'No designation'}</p>
              <div className="flex items-center gap-4 mt-2 text-sm text-[#94A3B8] flex-wrap">
                <div className="flex items-center gap-1"><Mail className="w-3 h-3" />{user.email}</div>
                {user.mobile_number && <div className="flex items-center gap-1"><Phone className="w-3 h-3" />{user.mobile_number}</div>}
                <div className="flex items-center gap-1"><Building2 className="w-3 h-3" />{user.organization_name || 'N/A'}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Profile Details Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Personal Information */}
          <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2"><User className="w-5 h-5 text-[#3B82F6]" />Personal Information</h3>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-xs text-[#94A3B8]">Full Name</p><p className="text-sm text-white">{user.full_name}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Username</p><p className="text-sm text-white">{user.username}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Employee ID</p><p className="text-sm text-white">{user.employee_id || '-'}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Status</p><p className="text-sm text-white">{user.status || 'active'}</p></div>
              </div>
            </div>
          </div>

          {/* Contact Information */}
          <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2"><Phone className="w-5 h-5 text-[#3B82F6]" />Contact Information</h3>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-xs text-[#94A3B8]">Email</p><p className="text-sm text-white">{user.email}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Secondary Email</p><p className="text-sm text-white">{user.secondary_email || '-'}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Mobile Number</p><p className="text-sm text-white">{user.mobile_number || '-'}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Office Phone</p><p className="text-sm text-white">{user.office_phone || '-'}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Phone Extension</p><p className="text-sm text-white">{user.phone_extension || '-'}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Location</p><p className="text-sm text-white">{user.location || '-'}</p></div>
              </div>
            </div>
          </div>

          {/* Employment Details */}
          <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2"><Briefcase className="w-5 h-5 text-[#3B82F6]" />Employment Details</h3>
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-4">
                <div><p className="text-xs text-[#94A3B8]">Organization</p><p className="text-sm text-white">{user.organization_name || '-'}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Department</p><p className="text-sm text-white">{user.department_name || '-'}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Branch</p><p className="text-sm text-white">{user.branch_name || '-'}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Designation</p><p className="text-sm text-white">{user.designation || '-'}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Reporting Manager</p><p className="text-sm text-white">{user.manager_name || '-'}</p></div>
                <div><p className="text-xs text-[#94A3B8]">Joining Date</p><p className="text-sm text-white">{user.joining_date ? new Date(user.joining_date).toLocaleDateString() : '-'}</p></div>
              </div>
            </div>
          </div>

          {/* Additional Information */}
          <div className="bg-[#111827] rounded-xl p-6 border border-[#334155]">
            <h3 className="text-lg font-semibold text-white mb-4 flex items-center gap-2"><Tag className="w-5 h-5 text-[#3B82F6]" />Additional Information</h3>
            <div className="space-y-3">
              <div><p className="text-xs text-[#94A3B8]">Tags</p><p className="text-sm text-white">{user.tags || '-'}</p></div>
              <div><p className="text-xs text-[#94A3B8]">Notes</p><p className="text-sm text-white">{user.notes || '-'}</p></div>
              <div><p className="text-xs text-[#94A3B8]">Role</p><p className="text-sm text-white capitalize">{user.role}</p></div>
              <div><p className="text-xs text-[#94A3B8]">Member Since</p><p className="text-sm text-white">{new Date(user.created_at).toLocaleDateString()}</p></div>
            </div>
          </div>
        </div>

        {/* Edit Modal */}
        {showEditModal && (
          <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 overflow-y-auto">
            <div className="bg-[#111827] rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <div className="sticky top-0 bg-[#111827] border-b border-[#334155] p-4 flex justify-between">
                <h3 className="text-lg font-semibold text-white">Edit Employee</h3>
                <button onClick={() => setShowEditModal(false)}><X className="w-5 h-5 text-[#94A3B8]" /></button>
              </div>
              <form onSubmit={handleUpdate} className="p-4 space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div><label className="block text-xs text-[#94A3B8] mb-1">Full Name</label><input type="text" value={formData.full_name || ''} onChange={(e) => setFormData({ ...formData, full_name: e.target.value })} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
                  <div><label className="block text-xs text-[#94A3B8] mb-1">Email</label><input type="email" value={formData.email || ''} onChange={(e) => setFormData({ ...formData, email: e.target.value })} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
                  <div><label className="block text-xs text-[#94A3B8] mb-1">Mobile Number</label><input type="text" value={formData.mobile_number || ''} onChange={(e) => setFormData({ ...formData, mobile_number: e.target.value })} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
                  <div><label className="block text-xs text-[#94A3B8] mb-1">Designation</label><input type="text" value={formData.designation || ''} onChange={(e) => setFormData({ ...formData, designation: e.target.value })} className="w-full px-3 py-2 bg-[#1F2937] border border-[#334155] rounded-lg text-white" /></div>
                </div>
                <div className="flex justify-end gap-3 pt-4"><button type="button" onClick={() => setShowEditModal(false)} className="px-4 py-2 bg-[#1F2937] rounded-lg text-[#94A3B8]">Cancel</button><button type="submit" className="px-4 py-2 bg-[#3B82F6] rounded-lg text-white">Update</button></div>
              </form>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
