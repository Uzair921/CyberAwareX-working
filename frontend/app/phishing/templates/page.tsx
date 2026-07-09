'use client';

import { useState, useEffect } from 'react';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import { Plus, Search, Eye, Edit, Trash2, Mail, Sparkles, X } from 'lucide-react';
import toast from 'react-hot-toast';
import EmailComposer from './components/EmailComposer';

export default function TemplatesPage() {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showComposer, setShowComposer] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [previewTemplate, setPreviewTemplate] = useState(null);

  useEffect(() => {
    fetchTemplates();
  }, []);

  const fetchTemplates = async () => {
    try {
      const response = await api.get('/api/v1/templates/');
      setTemplates(response.data.templates || []);
    } catch (error) {
      toast.error('Failed to fetch templates');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this template?')) return;
    try {
      await api.delete(`/api/v1/templates/${id}`);
      toast.success('Template deleted successfully');
      fetchTemplates();
    } catch (error) {
      toast.error('Failed to delete template');
    }
  };

  const handleSaveTemplate = async (data: any) => {
    try {
      if (editingTemplate) {
        await api.put(`/api/v1/templates/${editingTemplate.id}`, data);
        toast.success('Template updated successfully');
      } else {
        await api.post('/api/v1/templates/', data);
        toast.success('Template created successfully');
      }
      setShowComposer(false);
      setEditingTemplate(null);
      fetchTemplates();
    } catch (error) {
      toast.error('Failed to save template');
    }
  };

  const handlePreview = (template: any) => {
    setPreviewTemplate(template);
  };

  const handleUseInCampaign = (template: any) => {
    toast.success(`📧 Using "${template.name}" in new campaign`);
  };

  const filteredTemplates = templates.filter((template: any) =>
    template.name?.toLowerCase().includes(search.toLowerCase()) ||
    template.subject?.toLowerCase().includes(search.toLowerCase()) ||
    template.category?.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="text-[#64748b]">Loading templates...</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-white">Email Templates</h1>
            <p className="text-[#64748b] mt-1">Manage phishing email templates</p>
          </div>
          <button
            onClick={() => {
              setEditingTemplate(null);
              setShowComposer(true);
            }}
            className="flex items-center gap-2 px-4 py-2 bg-[#3b82f6] text-white rounded-lg hover:bg-[#2563eb] transition-colors"
          >
            <Plus className="w-4 h-4" /> Create Template
          </button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#64748b]" />
          <input
            type="text"
            placeholder="Search templates..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-10 pr-4 py-2 bg-[#1e293b] border border-[#334155] rounded-lg text-white focus:outline-none focus:border-[#3b82f6]"
          />
        </div>

        {/* Templates Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTemplates.map((template: any) => (
            <div
              key={template.id}
              className="bg-[#111827] rounded-xl border border-[#334155] p-4 hover:border-[#3b82f6] transition-all"
            >
              <div className="flex items-start justify-between mb-2">
                <h3 className="text-white font-medium truncate">{template.name}</h3>
                {template.is_ai_generated && (
                  <Sparkles className="w-4 h-4 text-purple-500 flex-shrink-0 ml-2" />
                )}
              </div>
              <p className="text-[#94a3b8] text-sm mb-2 line-clamp-2">{template.subject}</p>
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <span className="text-xs px-2 py-1 rounded-full bg-blue-500/20 text-blue-500">
                  {template.category || 'general'}
                </span>
                <span className={`text-xs px-2 py-1 rounded-full ${
                  template.difficulty === 'easy' ? 'bg-green-500/20 text-green-500' :
                  template.difficulty === 'medium' ? 'bg-yellow-500/20 text-yellow-500' :
                  'bg-red-500/20 text-red-500'
                }`}>
                  {template.difficulty || 'medium'}
                </span>
                {template.is_prebuilt && (
                  <span className="text-xs px-2 py-1 rounded-full bg-purple-500/20 text-purple-500">
                    Pre-built
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between pt-3 border-t border-[#334155]">
                <span className="text-xs text-[#64748b]">
                  Used: {template.usage_count || 0}x
                </span>
                <div className="flex gap-1">
                  <button
                    onClick={() => handlePreview(template)}
                    className="p-1.5 hover:bg-[#1e293b] rounded-lg transition-colors"
                    title="Preview"
                  >
                    <Eye className="w-4 h-4 text-[#64748b] hover:text-white" />
                  </button>
                  <button
                    onClick={() => {
                      setEditingTemplate(template);
                      setShowComposer(true);
                    }}
                    className="p-1.5 hover:bg-[#1e293b] rounded-lg transition-colors"
                    title="Edit"
                    disabled={template.is_prebuilt}
                  >
                    <Edit className={`w-4 h-4 ${template.is_prebuilt ? 'text-[#334155]' : 'text-[#64748b] hover:text-white'}`} />
                  </button>
                  <button
                    onClick={() => handleUseInCampaign(template)}
                    className="p-1.5 hover:bg-[#1e293b] rounded-lg transition-colors"
                    title="Use in Campaign"
                  >
                    <Mail className="w-4 h-4 text-[#64748b] hover:text-white" />
                  </button>
                  <button
                    onClick={() => handleDelete(template.id)}
                    className="p-1.5 hover:bg-[#1e293b] rounded-lg transition-colors"
                    title="Delete"
                    disabled={template.is_prebuilt}
                  >
                    <Trash2 className={`w-4 h-4 ${template.is_prebuilt ? 'text-[#334155]' : 'text-[#64748b] hover:text-red-500'}`} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {filteredTemplates.length === 0 && (
          <div className="text-center py-12">
            <p className="text-[#64748b]">No templates found</p>
          </div>
        )}

        {/* Email Composer Modal */}
        {showComposer && (
          <EmailComposer
            initialData={editingTemplate || {}}
            onSave={handleSaveTemplate}
            onCancel={() => {
              setShowComposer(false);
              setEditingTemplate(null);
            }}
            mode={editingTemplate ? 'edit' : 'create'}
          />
        )}

        {/* Preview Modal */}
        {previewTemplate && (
          <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
            <div className="bg-[#111827] rounded-xl p-6 w-full max-w-3xl border border-[#334155] max-h-[90vh] overflow-y-auto">
              <div className="flex justify-between items-center mb-4">
                <h2 className="text-xl font-bold text-white">Preview: {previewTemplate.name}</h2>
                <button onClick={() => setPreviewTemplate(null)} className="text-[#64748b] hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="bg-white rounded-lg p-4 text-black">
                <div dangerouslySetInnerHTML={{ __html: previewTemplate.content || '<p>No content available</p>' }} />
              </div>
              <div className="flex justify-end gap-3 mt-4">
                <button
                  onClick={() => setPreviewTemplate(null)}
                  className="px-4 py-2 bg-[#334155] text-white rounded-lg hover:bg-[#475569] transition-colors"
                >
                  Close
                </button>
                <button
                  onClick={() => {
                    handleUseInCampaign(previewTemplate);
                    setPreviewTemplate(null);
                  }}
                  className="px-4 py-2 bg-[#3b82f6] text-white rounded-lg hover:bg-[#2563eb] transition-colors"
                >
                  Use in Campaign
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
