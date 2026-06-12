// src/pages/OrganizationDetail.tsx
import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery, useMutation } from 'react-query';
import { motion } from 'framer-motion';
import {
  ArrowLeft,
  Building2,
  Mail,
  Phone,
  MapPin,
  Globe,
  Users,
  Layers,
  TrendingUp,
  Download,
  Upload,
  Brain,
} from 'lucide-react';
import { organizationService } from '../services/api';
import Tabs from '../components/common/Tabs';
import DepartmentList from '../components/departments/DepartmentList';
import UserList from '../components/users/UserList';
import BulkUploadModal from '../components/users/BulkUploadModal';
import AIInsightsPanel from '../components/dashboard/AIInsightsPanel';
import toast from 'react-hot-toast';

const OrganizationDetail: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('overview');
  const [isBulkUploadOpen, setIsBulkUploadOpen] = useState(false);

  const { data: orgDetail, isLoading, refetch } = useQuery(
    ['organization', id],
    () => organizationService.getById(id!).then((res) => res.data),
    { enabled: !!id }
  );

  const { data: aiInsights } = useQuery(
    ['ai-insights', id],
    () => organizationService.getAIInsights(id!).then((res) => res.data),
    { enabled: !!id }
  );

  const bulkUploadMutation = useMutation(
    (file: File) => organizationService.bulkUploadUsers(id!, file),
    {
      onSuccess: () => {
        toast.success('Users uploaded successfully');
        setIsBulkUploadOpen(false);
        refetch();
      },
      onError: () => toast.error('Failed to upload users'),
    }
  );

  const tabs = [
    { id: 'overview', label: 'Overview', icon: Building2 },
    { id: 'departments', label: 'Departments', icon: Layers },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'analytics', label: 'Analytics', icon: TrendingUp },
    { id: 'ai-insights', label: 'AI Insights', icon: Brain },
  ];

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  const org = orgDetail?.organization;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-4">
          <button
            onClick={() => navigate('/organizations')}
            className="p-2 hover:bg-gray-100 rounded-lg transition"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900">{org?.name}</h1>
            <p className="text-gray-600 mt-1">
              {org?.sector_category} • {org?.sector_type}
            </p>
          </div>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={() => setIsBulkUploadOpen(true)}
            className="flex items-center space-x-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition"
          >
            <Upload className="w-4 h-4" />
            <span>Bulk Upload</span>
          </button>
          <button className="flex items-center space-x-2 px-4 py-2 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition">
            <Download className="w-4 h-4" />
            <span>Export</span>
          </button>
          <button className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition">
            Edit Organization
          </button>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm">Total Departments</p>
              <p className="text-2xl font-bold mt-1">{orgDetail?.total_departments || 0}</p>
            </div>
            <Layers className="w-8 h-8 text-blue-500" />
          </div>
        </div>
        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm">Total Employees</p>
              <p className="text-2xl font-bold mt-1">{orgDetail?.total_users || 0}</p>
            </div>
            <Users className="w-8 h-8 text-green-500" />
          </div>
        </div>
        <div className="bg-white rounded-lg shadow-sm p-6">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-gray-600 text-sm">Active Branches</p>
              <p className="text-2xl font-bold mt-1">{org?.branches?.length || 0}</p>
            </div>
            <Globe className="w-8 h-8 text-purple-500" />
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} />

      {/* Tab Content */}
      <div className="bg-white rounded-lg shadow-sm">
        {activeTab === 'overview' && (
          <div className="p-6 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="font-semibold text-gray-900 mb-4">Contact Information</h3>
                <div className="space-y-3">
                  <div className="flex items-center space-x-3">
                    <Mail className="w-4 h-4 text-gray-400" />
                    <span className="text-gray-600">{org?.email}</span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <Phone className="w-4 h-4 text-gray-400" />
                    <span className="text-gray-600">{org?.contact_number}</span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <MapPin className="w-4 h-4 text-gray-400" />
                    <span className="text-gray-600">{org?.address}</span>
                  </div>
                  <div className="flex items-center space-x-3">
                    <Globe className="w-4 h-4 text-gray-400" />
                    <a href={org?.website} className="text-primary-600 hover:underline">
                      {org?.website}
                    </a>
                  </div>
                </div>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 mb-4">Organization Details</h3>
                <div className="space-y-2">
                  <div className="flex justify-between">
                    <span className="text-gray-600">Sector:</span>
                    <span className="font-medium">{org?.sector_category}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Type:</span>
                    <span className="font-medium">{org?.sector_type}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Country:</span>
                    <span className="font-medium">{org?.country}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600">Multinational:</span>
                    <span className="font-medium">{org?.is_multinational ? 'Yes' : 'No'}</span>
                  </div>
                </div>
              </div>
            </div>
            {org?.description && (
              <div>
                <h3 className="font-semibold text-gray-900 mb-2">Description</h3>
                <p className="text-gray-600">{org.description}</p>
              </div>
            )}
          </div>
        )}

        {activeTab === 'departments' && (
          <DepartmentList organizationId={id!} departments={orgDetail?.departments || []} />
        )}

        {activeTab === 'users' && (
          <UserList organizationId={id!} />
        )}

        {activeTab === 'analytics' && (
          <div className="p-6">
            {/* Add charts and analytics here */}
            <div className="text-center text-gray-500">Analytics coming soon...</div>
          </div>
        )}

        {activeTab === 'ai-insights' && (
          <AIInsightsPanel insights={aiInsights} />
        )}
      </div>

      {/* Bulk Upload Modal */}
      <BulkUploadModal
        isOpen={isBulkUploadOpen}
        onClose={() => setIsBulkUploadOpen(false)}
        onUpload={(file) => bulkUploadMutation.mutate(file)}
        isUploading={bulkUploadMutation.isLoading}
      />
    </motion.div>
  );
};

export default OrganizationDetail;
