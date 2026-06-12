'use client';

import { useState, useEffect } from 'react';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import { GitBranch, Search, Plus, Edit, Trash2, MapPin } from 'lucide-react';
import toast from 'react-hot-toast';

export default function BranchesPage() {
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    fetchBranches();
  }, []);

  const fetchBranches = async () => {
    try {
      const response = await api.get('/api/v1/branches/');
      setBranches(response.data);
    } catch (error) {
      toast.error('Failed to fetch branches');
    } finally {
      setLoading(false);
    }
  };

  const filteredBranches = branches.filter(branch =>
    branch.name?.toLowerCase().includes(search.toLowerCase()) ||
    branch.country?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-bold text-white">Branches</h1>
          <p className="text-gray-400">Manage all branch locations</p>
        </div>
        <button className="flex items-center gap-2 px-4 py-2 bg-blue-600 rounded-lg text-white">
          <Plus className="w-4 h-4" /> Add Branch
        </button>
      </div>

      <div className="flex gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-500" />
          <input
            type="text"
            placeholder="Search branches..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-gray-800 border border-gray-700 rounded-lg text-white"
          />
        </div>
      </div>

      {loading ? (
        <div className="text-center py-12 text-gray-400">Loading...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredBranches.map((branch) => (
            <div key={branch.id} className="bg-[#111827] rounded-xl p-4 border border-[#334155]">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <GitBranch className="w-4 h-4 text-blue-500" />
                  <h3 className="font-semibold text-white">{branch.name}</h3>
                </div>
                <div className="flex gap-1">
                  <button className="p-1 hover:bg-gray-700 rounded"><Edit className="w-3 h-3 text-gray-400" /></button>
                  <button className="p-1 hover:bg-red-500/20 rounded"><Trash2 className="w-3 h-3 text-red-500" /></button>
                </div>
              </div>
              <div className="flex items-center gap-1 text-sm text-gray-400 mb-2">
                <MapPin className="w-3 h-3" />
                <span>{branch.country}, {branch.city}</span>
              </div>
              <p className="text-xs text-gray-400">{branch.address || 'No address'}</p>
              {branch.branch_email && (
                <p className="text-xs text-gray-400 mt-2">{branch.branch_email}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
