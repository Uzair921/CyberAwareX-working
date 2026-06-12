'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Building2, Users, Mail, MapPin, Globe, Calendar, Edit } from 'lucide-react';
import { organizationsAPI, Organization } from '@/lib/api';
import toast from 'react-hot-toast';

export default function OrganizationDetail() {
  const { id } = useParams();
  const [org, setOrg] = useState<Organization | null>(null);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    fetchOrganization();
  }, [id]);

  const fetchOrganization = async () => {
    try {
      const response = await organizationsAPI.getById(id as string);
      setOrg(response.data);
    } catch (error) {
      toast.error('Failed to fetch organization details');
    }
  };

  if (!org) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="glass-card rounded-xl p-6">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-xl bg-gradient-to-r from-blue-500 to-cyan-500 flex items-center justify-center">
              <Building2 className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">{org.name}</h1>
              <p className="text-gray-400 mt-1">{org.sector} • {org.hq_country}</p>
            </div>
          </div>
          <button className="flex items-center gap-2 px-4 py-2 bg-gray-800 hover:bg-gray-700 rounded-lg transition-colors">
            <Edit className="w-4 h-4" />
            <span>Edit</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-gray-800">
        <div className="flex gap-6">
          {['overview', 'departments', 'users', 'branches', 'activity'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`px-4 py-2 text-sm font-medium transition-colors relative ${
                activeTab === tab
                  ? 'text-blue-500'
                  : 'text-gray-400 hover:text-gray-300'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
              {activeTab === tab && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500"></div>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Tab Content */}
      <div className="glass-card rounded-xl p-6">
        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">Company Information</h3>
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <Mail className="w-4 h-4 text-gray-400" />
                    <div>
                      <p className="text-sm text-gray-400">Email</p>
                      <p className="text-sm">{org.primary_email || 'Not provided'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Globe className="w-4 h-4 text-gray-400" />
                    <div>
                      <p className="text-sm text-gray-400">Website</p>
                      <p className="text-sm">{org.website || 'Not provided'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <MapPin className="w-4 h-4 text-gray-400" />
                    <div>
                      <p className="text-sm text-gray-400">Location</p>
                      <p className="text-sm">{org.hq_country || 'Not specified'}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Calendar className="w-4 h-4 text-gray-400" />
                    <div>
                      <p className="text-sm text-gray-400">Created</p>
                      <p className="text-sm">{new Date(org.created_at).toLocaleDateString()}</p>
                    </div>
                  </div>
                </div>
              </div>
              
              <div className="space-y-4">
                <h3 className="text-lg font-semibold">Statistics</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-gray-800/50 rounded-lg">
                    <p className="text-2xl font-bold">{org.total_departments}</p>
                    <p className="text-sm text-gray-400">Departments</p>
                  </div>
                  <div className="p-4 bg-gray-800/50 rounded-lg">
                    <p className="text-2xl font-bold">{org.total_users}</p>
                    <p className="text-sm text-gray-400">Users</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
        
        {activeTab === 'departments' && (
          <div>
            <p className="text-gray-400">Department management coming soon...</p>
          </div>
        )}
        
        {activeTab === 'users' && (
          <div>
            <p className="text-gray-400">User management coming soon...</p>
          </div>
        )}
      </div>
    </div>
  );
}
