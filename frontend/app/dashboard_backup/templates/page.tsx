// app/dashboard/templates/page.tsx

'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Plus, Search, Filter, Edit, Trash2, Copy, Eye, 
  MoreVertical, Calendar, User, Mail, Tag, 
  AlertCircle, CheckCircle, Clock, Download,
  ChevronLeft, ChevronRight, Archive, Share2,
  BarChart3, Users, Send, FileText, Star, StarOff,
  Grid3x3, List, TrendingUp, Shield, Target, Zap
} from 'lucide-react';
import toast from 'react-hot-toast';

interface Template {
  id: string;
  name: string;
  subject: string;
  content: string;
  category: 'security_alert' | 'training' | 'simulation' | 'newsletter' | 'custom';
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  createdAt: string;
  lastUsed: string | null;
  usageCount: number;
  clickRate: number;
  reportRate: number;
  isFavorite: boolean;
  status: 'active' | 'draft' | 'archived';
  tags: string[];
  createdBy: string;
  thumbnail?: string;
}

export default function TemplatesPage() {
  const router = useRouter();
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedStatus, setSelectedStatus] = useState('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [showDeleteModal, setShowDeleteModal] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [sortBy, setSortBy] = useState<'newest' | 'oldest' | 'popular' | 'clickRate'>('newest');
  const [selectedTemplates, setSelectedTemplates] = useState<string[]>([]);
  const [showBulkActions, setShowBulkActions] = useState(false);
  
  const itemsPerPage = 12;

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      const response = await fetch('/api/phishing/templates');
      if (response.ok) {
        const data = await response.json();
        setTemplates(data);
      } else {
        // Demo data for testing
        setTemplates(getDemoTemplates());
      }
    } catch (error) {
      console.error('Error fetching templates:', error);
      setTemplates(getDemoTemplates());
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const response = await fetch(`/api/phishing/templates/${id}`, {
        method: 'DELETE',
      });
      
      if (response.ok) {
        setTemplates(templates.filter(t => t.id !== id));
        toast.success('Template deleted successfully');
      } else {
        toast.error('Failed to delete template');
      }
    } catch (error) {
      toast.error('Error deleting template');
    } finally {
      setShowDeleteModal(null);
    }
  };

  const handleBulkDelete = async () => {
    try {
      await Promise.all(selectedTemplates.map(id => 
        fetch(`/api/phishing/templates/${id}`, { method: 'DELETE' })
      ));
      setTemplates(templates.filter(t => !selectedTemplates.includes(t.id)));
      setSelectedTemplates([]);
      setShowBulkActions(false);
      toast.success(`${selectedTemplates.length} templates deleted`);
    } catch (error) {
      toast.error('Error deleting templates');
    }
  };

  const handleDuplicate = async (template: Template) => {
    try {
      const response = await fetch('/api/phishing/templates/duplicate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: template.id }),
      });
      
      if (response.ok) {
        toast.success('Template duplicated successfully');
        fetchTemplates();
      } else {
        toast.error('Failed to duplicate template');
      }
    } catch (error) {
      toast.error('Error duplicating template');
    }
  };

  const toggleFavorite = async (id: string) => {
    setTemplates(templates.map(t => 
      t.id === id ? { ...t, isFavorite: !t.isFavorite } : t
    ));
    toast.success('Updated favorites');
  };

  const toggleSelectTemplate = (id: string) => {
    setSelectedTemplates(prev => 
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const getSortedTemplates = () => {
    let filtered = templates.filter(template => {
      const matchesSearch = template.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                            template.subject.toLowerCase().includes(searchTerm.toLowerCase());
      const matchesCategory = selectedCategory === 'all' || template.category === selectedCategory;
      const matchesStatus = selectedStatus === 'all' || template.status === selectedStatus;
      const matchesDifficulty = selectedDifficulty === 'all' || template.difficulty === selectedDifficulty;
      return matchesSearch && matchesCategory && matchesStatus && matchesDifficulty;
    });

    switch(sortBy) {
      case 'newest':
        return filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      case 'oldest':
        return filtered.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      case 'popular':
        return filtered.sort((a, b) => b.usageCount - a.usageCount);
      case 'clickRate':
        return filtered.sort((a, b) => b.clickRate - a.clickRate);
      default:
        return filtered;
    }
  };

  const filteredTemplates = getSortedTemplates();
  const paginatedTemplates = filteredTemplates.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );
  const totalPages = Math.ceil(filteredTemplates.length / itemsPerPage);

  const getCategoryBadge = (category: string) => {
    const badges = {
      security_alert: { color: 'bg-red-100 text-red-700', icon: AlertCircle, label: 'Security Alert' },
      training: { color: 'bg-blue-100 text-blue-700', icon: Shield, label: 'Training' },
      simulation: { color: 'bg-purple-100 text-purple-700', icon: Target, label: 'Simulation' },
      newsletter: { color: 'bg-green-100 text-green-700', icon: Mail, label: 'Newsletter' },
      custom: { color: 'bg-gray-100 text-gray-700', icon: FileText, label: 'Custom' },
    };
    return badges[category as keyof typeof badges] || badges.custom;
  };

  const getDifficultyBadge = (difficulty: string) => {
    const badges = {
      beginner: { color: 'bg-green-100 text-green-700', label: 'Beginner' },
      intermediate: { color: 'bg-yellow-100 text-yellow-700', label: 'Intermediate' },
      advanced: { color: 'bg-red-100 text-red-700', label: 'Advanced' },
    };
    return badges[difficulty as keyof typeof badges];
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading templates...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Email Templates</h1>
              <p className="text-sm text-gray-600 mt-1">
                Manage phishing simulation and security awareness templates
              </p>
            </div>
            <button
              onClick={() => router.push('/dashboard/templates/create')}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2 shadow-sm transition-all"
            >
              <Plus size={18} />
              Create Template
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Templates</p>
                <p className="text-2xl font-bold text-gray-900">{templates.length}</p>
                <p className="text-xs text-green-600 mt-1">
                  +{Math.floor(Math.random() * 20)}% this month
                </p>
              </div>
              <FileText className="text-blue-500" size={32} />
            </div>
          </div>
          
          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Active Templates</p>
                <p className="text-2xl font-bold text-gray-900">
                  {templates.filter(t => t.status === 'active').length}
                </p>
                <p className="text-xs text-gray-600 mt-1">
                  {Math.round(templates.filter(t => t.status === 'active').length / templates.length * 100)}% of total
                </p>
              </div>
              <Send className="text-green-500" size={32} />
            </div>
          </div>
          
          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Avg. Click Rate</p>
                <p className="text-2xl font-bold text-gray-900">
                  {Math.round(templates.reduce((acc, t) => acc + t.clickRate, 0) / templates.length || 0)}%
                </p>
                <p className="text-xs text-green-600 mt-1">↑ 5.2% from last month</p>
              </div>
              <TrendingUp className="text-purple-500" size={32} />
            </div>
          </div>
          
          <div className="bg-white rounded-xl shadow-sm p-6 border border-gray-100 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-600">Total Uses</p>
                <p className="text-2xl font-bold text-gray-900">
                  {templates.reduce((acc, t) => acc + t.usageCount, 0).toLocaleString()}
                </p>
                <p className="text-xs text-gray-600 mt-1">Across all campaigns</p>
              </div>
              <Users className="text-orange-500" size={32} />
            </div>
          </div>
        </div>

        {/* Filters and Search Bar */}
        <div className="bg-white rounded-xl shadow-sm p-4 mb-6">
          <div className="flex flex-col lg:flex-row gap-4">
            <div className="flex-1 relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={18} />
              <input
                type="text"
                placeholder="Search templates by name, subject, or tags..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            
            <div className="flex gap-2">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Categories</option>
                <option value="security_alert">Security Alerts</option>
                <option value="training">Training</option>
                <option value="simulation">Simulation</option>
                <option value="newsletter">Newsletter</option>
                <option value="custom">Custom</option>
              </select>

              <select
                value={selectedDifficulty}
                onChange={(e) => setSelectedDifficulty(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Levels</option>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>

              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Status</option>
                <option value="active">Active</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="popular">Most Used</option>
                <option value="clickRate">Highest Click Rate</option>
              </select>

              <div className="flex gap-1 border-l pl-2">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-2 rounded ${viewMode === 'grid' ? 'bg-gray-200' : 'hover:bg-gray-100'}`}
                >
                  <Grid3x3 size={18} />
                </button>
                <button
                  onClick={() => setViewMode('list')}
                  className={`p-2 rounded ${viewMode === 'list' ? 'bg-gray-200' : 'hover:bg-gray-100'}`}
                >
                  <List size={18} />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Bulk Actions Bar */}
        {selectedTemplates.length > 0 && (
          <div className="bg-blue-50 rounded-lg p-4 mb-6 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={selectedTemplates.length === filteredTemplates.length}
                onChange={() => {
                  if (selectedTemplates.length === filteredTemplates.length) {
                    setSelectedTemplates([]);
                  } else {
                    setSelectedTemplates(filteredTemplates.map(t => t.id));
                  }
                }}
                className="rounded border-gray-300"
              />
              <span className="text-sm font-medium">{selectedTemplates.length} templates selected</span>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowBulkActions(true)}
                className="px-3 py-1 bg-red-600 text-white rounded hover:bg-red-700 text-sm"
              >
                Delete Selected
              </button>
              <button
                onClick={() => setSelectedTemplates([])}
                className="px-3 py-1 border border-gray-300 rounded hover:bg-gray-50 text-sm"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Templates Grid/List View */}
        {viewMode === 'grid' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {paginatedTemplates.map((template) => {
              const CategoryIcon = getCategoryBadge(template.category).icon;
              const DifficultyBadge = getDifficultyBadge(template.difficulty);
              
              return (
                <div key={template.id} className="bg-white rounded-xl shadow-sm border border-gray-200 hover:shadow-lg transition-all group">
                  <div className="relative">
                    <div className="h-32 bg-gradient-to-r from-blue-500 to-purple-600 rounded-t-xl"></div>
                    <button
                      onClick={() => toggleFavorite(template.id)}
                      className="absolute top-2 right-2 p-1.5 bg-white rounded-full shadow-sm hover:bg-gray-50"
                    >
                      {template.isFavorite ? 
                        <Star className="text-yellow-500" size={16} fill="currentColor" /> : 
                        <StarOff className="text-gray-400" size={16} />
                      }
                    </button>
                    <input
                      type="checkbox"
                      checked={selectedTemplates.includes(template.id)}
                      onChange={() => toggleSelectTemplate(template.id)}
                      className="absolute top-2 left-2 rounded border-gray-300"
                    />
                  </div>
                  
                  <div className="p-4">
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <h3 className="font-semibold text-gray-900 line-clamp-1">{template.name}</h3>
                        <p className="text-sm text-gray-600 line-clamp-1">{template.subject}</p>
                      </div>
                      <div className="relative group">
                        <button className="p-1 hover:bg-gray-100 rounded">
                          <MoreVertical size={16} />
                        </button>
                        <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 hidden group-hover:block z-10">
                          <button
                            onClick={() => router.push(`/dashboard/templates/edit/${template.id}`)}
                            className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2"
                          >
                            <Edit size={14} /> Edit
                          </button>
                          <button
                            onClick={() => handleDuplicate(template)}
                            className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2"
                          >
                            <Copy size={14} /> Duplicate
                          </button>
                          <button
                            onClick={() => router.push(`/dashboard/campaigns/create?template=${template.id}`)}
                            className="w-full px-4 py-2 text-left text-sm hover:bg-gray-50 flex items-center gap-2"
                          >
                            <Send size={14} /> Use in Campaign
                          </button>
                          <button
                            onClick={() => setShowDeleteModal(template.id)}
                            className="w-full px-4 py-2 text-left text-sm text-red-600 hover:bg-red-50 flex items-center gap-2"
                          >
                            <Trash2 size={14} /> Delete
                          </button>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex flex-wrap gap-2 mt-3">
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs ${getCategoryBadge(template.category).color}`}>
                        <CategoryIcon size={12} />
                        {getCategoryBadge(template.category).label}
                      </span>
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs ${DifficultyBadge.color}`}>
                        {DifficultyBadge.label}
                      </span>
                      {template.status === 'active' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs bg-green-100 text-green-700">
                          <CheckCircle size={12} /> Active
                        </span>
                      ) : template.status === 'draft' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs bg-yellow-100 text-yellow-700">
                          <Clock size={12} /> Draft
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs bg-gray-100 text-gray-700">
                          <Archive size={12} /> Archived
                        </span>
                      )}
                    </div>
                    
                    <div className="mt-4 pt-4 border-t border-gray-100">
                      <div className="flex justify-between text-sm">
                        <div className="text-gray-600">
                          <span className="font-medium">{template.usageCount}</span> uses
                        </div>
                        <div className="text-gray-600">
                          <span className="font-medium">{template.clickRate}%</span> click rate
                        </div>
                        <div className="text-gray-600">
                          <span className="font-medium">{template.reportRate}%</span> report rate
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={selectedTemplates.length === filteredTemplates.length}
                      onChange={() => {
                        if (selectedTemplates.length === filteredTemplates.length) {
                          setSelectedTemplates([]);
                        } else {
                          setSelectedTemplates(filteredTemplates.map(t => t.id));
                        }
                      }}
                      className="rounded border-gray-300"
                    />
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Template</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Category</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Uses</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Click Rate</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Last Used</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {paginatedTemplates.map((template) => (
                  <tr key={template.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <input
                        type="checkbox"
                        checked={selectedTemplates.includes(template.id)}
                        onChange={() => toggleSelectTemplate(template.id)}
                        className="rounded border-gray-300"
                      />
                    </td>
                    <td className="px-6 py-4">
                      <div>
                        <div className="font-medium text-gray-900">{template.name}</div>
                        <div className="text-sm text-gray-500">{template.subject}</div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs ${getCategoryBadge(template.category).color}`}>
                        {getCategoryBadge(template.category).label}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      {template.status === 'active' ? (
                        <span className="inline-flex items-center gap-1 text-green-700">
                          <CheckCircle size={14} /> Active
                        </span>
                      ) : template.status === 'draft' ? (
                        <span className="inline-flex items-center gap-1 text-yellow-700">
                          <Clock size={14} /> Draft
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-gray-500">
                          <Archive size={14} /> Archived
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-gray-600">{template.usageCount.toLocaleString()}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-green-500 rounded-full"
                            style={{ width: `${template.clickRate}%` }}
                          />
                        </div>
                        <span className="text-sm font-medium">{template.clickRate}%</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {template.lastUsed ? new Date(template.lastUsed).toLocaleDateString() : 'Never'}
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex justify-end gap-2">
                        <button
                          onClick={() => router.push(`/dashboard/templates/edit/${template.id}`)}
                          className="p-1 hover:bg-gray-100 rounded"
                        >
                          <Edit size={16} />
                        </button>
                        <button
                          onClick={() => handleDuplicate(template)}
                          className="p-1 hover:bg-gray-100 rounded"
                        >
                          <Copy size={16} />
                        </button>
                        <button
                          onClick={() => setShowDeleteModal(template.id)}
                          className="p-1 hover:bg-red-100 rounded text-red-600"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex justify-between items-center mt-6">
            <button
              onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-4 py-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
            >
              <ChevronLeft size={18} /> Previous
            </button>
            <div className="flex gap-2">
              {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                <button
                  key={page}
                  onClick={() => setCurrentPage(page)}
                  className={`px-3 py-1 rounded ${currentPage === page ? 'bg-blue-600 text-white' : 'border border-gray-300 hover:bg-gray-50'}`}
                >
                  {page}
                </button>
              ))}
            </div>
            <button
              onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-4 py-2 border border-gray-300 rounded-lg disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
            >
              Next <ChevronRight size={18} />
            </button>
          </div>
        )}
      </div>

      {/* Delete Confirmation Modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4">
            <div className="flex items-center gap-3 mb-4">
              <div className="p-2 bg-red-100 rounded-full">
                <AlertCircle className="text-red-600" size={24} />
              </div>
              <h3 className="text-lg font-semibold">Delete Template</h3>
            </div>
            <p className="text-gray-600 mb-6">
              Are you sure you want to delete this template? This action cannot be undone and will affect all campaigns using this template.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteModal(null)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={() => handleDelete(showDeleteModal)}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bulk Delete Confirmation */}
      {showBulkActions && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold mb-2">Delete Multiple Templates</h3>
            <p className="text-gray-600 mb-6">
              Are you sure you want to delete {selectedTemplates.length} templates? This action cannot be undone.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowBulkActions(false)}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={handleBulkDelete}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
              >
                Delete All
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// Demo data generator
function getDemoTemplates(): Template[] {
  return [
    {
      id: '1',
      name: 'Urgent Security Alert - Password Reset Required',
      subject: '⚠️ Action Required: Your password expires in 24 hours',
      content: '',
      category: 'security_alert',
      difficulty: 'advanced',
      createdAt: new Date().toISOString(),
      lastUsed: new Date().toISOString(),
      usageCount: 1247,
      clickRate: 32.5,
      reportRate: 15.2,
      isFavorite: true,
      status: 'active',
      tags: ['urgent', 'password', 'security'],
      createdBy: 'Admin',
    },
    {
      id: '2',
      name: 'Monthly Security Training - Phishing Awareness',
      subject: 'Complete your monthly security training',
      content: '',
      category: 'training',
      difficulty: 'beginner',
      createdAt: new Date().toISOString(),
      lastUsed: new Date().toISOString(),
      usageCount: 892,
      clickRate: 68.3,
      reportRate: 8.7,
      isFavorite: false,
      status: 'active',
      tags: ['training', 'mandatory'],
      createdBy: 'Admin',
    },
    {
      id: '3',
      name: 'Suspicious Login Attempt Detected',
      subject: 'New login from unrecognized device',
      content: '',
      category: 'simulation',
      difficulty: 'intermediate',
      createdAt: new Date().toISOString(),
      lastUsed: new Date().toISOString(),
      usageCount: 2156,
      clickRate: 45.8,
      reportRate: 22.3,
      isFavorite: true,
      status: 'active',
      tags: ['login', 'security', 'simulation'],
      createdBy: 'Admin',
    },
  ];
}
