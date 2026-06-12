'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import EmailComposer from '@/components/email/EmailComposer';
import {
  Search, Eye, Edit, Trash2, Download, Plus, Zap, X, Loader2
} from 'lucide-react';
import toast from 'react-hot-toast';

interface Template {
  id: string;
  name: string;
  subject: string;
  category: string;
  difficulty: string;
  from_name: string;
  from_email: string;
  content: string;
  is_prebuilt: boolean;
  is_ai_generated: boolean;
  usage_count: number;
  attack_type?: string;
  created_at?: string;
}

export default function TemplatesPage() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [filteredTemplates, setFilteredTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [search, setSearch] = useState('');
  const [activeFilter, setActiveFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [sortBy, setSortBy] = useState('newest');
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<Template | null>(null);
  const [showComposer, setShowComposer] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<any>(null);
  const [showAIModal, setShowAIModal] = useState(false);
  const [organizations, setOrganizations] = useState([]);
  const [selectedOrg, setSelectedOrg] = useState('');
  const [selectedAttackType, setSelectedAttackType] = useState('email_phishing');
  const [templateCount, setTemplateCount] = useState(10);
  const [attackTypeList, setAttackTypeList] = useState<any[]>([]);

  useEffect(() => {
    fetchTemplates();
    fetchOrganizations();
    fetchAttackTypes();
  }, []);

  useEffect(() => {
    filterAndSortTemplates();
  }, [templates, search, activeFilter, categoryFilter, sortBy]);

  const fetchTemplates = async () => {
    try {
      const response = await api.get('/api/v1/templates/');
      const data = response.data.templates || [];
      setTemplates(data);
    } catch (error) {
      console.error('Failed to fetch templates:', error);
      toast.error('Failed to fetch templates');
    } finally {
      setLoading(false);
    }
  };

  const filterAndSortTemplates = () => {
    let filtered = [...templates];

    if (search) {
      filtered = filtered.filter(t =>
        t.name?.toLowerCase().includes(search.toLowerCase()) ||
        t.subject?.toLowerCase().includes(search.toLowerCase())
      );
    }

    if (activeFilter === 'prebuilt') {
      filtered = filtered.filter(t => t.is_prebuilt === true);
    } else if (activeFilter === 'custom') {
      filtered = filtered.filter(t => !t.is_prebuilt && !t.is_ai_generated);
    } else if (activeFilter === 'ai') {
      filtered = filtered.filter(t => t.is_ai_generated === true);
    }

    if (categoryFilter !== 'all') {
      filtered = filtered.filter(t => t.category === categoryFilter);
    }

    if (sortBy === 'newest') {
      filtered.sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
    } else if (sortBy === 'mostUsed') {
      filtered.sort((a, b) => (b.usage_count || 0) - (a.usage_count || 0));
    } else if (sortBy === 'name') {
      filtered.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    }

    setFilteredTemplates(filtered);
  };

  const fetchOrganizations = async () => {
    try {
      const response = await api.get('/api/v1/organizations/');
      setOrganizations(response.data);
    } catch (error) {}
  };

  const fetchAttackTypes = async () => {
    try {
      const response = await api.get('/api/v1/templates/attack-types');
      const types = response.data.attack_types || {};
      setAttackTypeList(Object.entries(types).map(([key, value]: [string, any]) => ({
        id: key,
        name: value?.name || key.replace('_', ' ').toUpperCase(),
        difficulty: value?.difficulty || 'medium'
      })));
    } catch (error) {
      setAttackTypeList([
        { id: 'email_phishing', name: 'Email Phishing', difficulty: 'easy' },
        { id: 'spear_phishing', name: 'Spear Phishing', difficulty: 'hard' },
        { id: 'whaling', name: 'Whaling', difficulty: 'expert' },
        { id: 'bec', name: 'Business Email Compromise', difficulty: 'expert' },
        { id: 'attachment_phishing', name: 'Attachment Phishing', difficulty: 'medium' }
      ]);
    }
  };

  const downloadTemplateAsEML = (template: Template) => {
    const date = new Date().toUTCString();
    const emlContent = `MIME-Version: 1.0\r
Date: ${date}\r
From: "${template.from_name}" <${template.from_email}>\r
To: [Recipients]\r
Subject: ${template.subject}\r
Content-Type: text/html; charset=utf-8\r
\r
${template.content}`;
    const blob = new Blob([emlContent], { type: 'message/rfc822' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${template.name.replace(/[^a-z0-9]/gi, '_')}.eml`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Template exported');
  };

  const handleSaveTemplate = async (data: any) => {
    try {
      if (editingTemplate?.id) {
        await api.put(`/api/v1/templates/${editingTemplate.id}`, data);
        toast.success('Template updated');
      } else {
        await api.post('/api/v1/templates/', {
          name: data.subject.substring(0, 50),
          subject: data.subject,
          content: data.content,
          from_name: data.senderName,
          from_email: data.senderEmail,
          category: 'custom',
          difficulty: 'medium',
          is_prebuilt: false,
          is_ai_generated: false
        });
        toast.success('Template saved');
      }
      setShowComposer(false);
      setEditingTemplate(null);
      fetchTemplates();
    } catch (error) {
      toast.error('Failed to save template');
    }
  };

  const handleEdit = (template: Template) => {
    setEditingTemplate(template);
    setShowComposer(true);
  };

  const handlePreview = (template: Template) => {
    setSelectedTemplate(template);
    setShowPreviewModal(true);
  };

  const generateAndSaveTemplates = async () => {
    if (!selectedOrg) {
      toast.error('Please select an organization');
      return;
    }
    setGenerating(true);
    try {
      const response = await api.post('/api/v1/templates/ai/generate-bulk', {
        organization_id: selectedOrg,
        attack_type: selectedAttackType,
        count: templateCount
      });
      if (response.data.success) {
        toast.success(`${response.data.saved_count} templates generated`);
        fetchTemplates();
        setShowAIModal(false);
      }
    } catch (error) {
      toast.error('Generation failed');
    } finally {
      setGenerating(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm('Delete this template?')) {
      try {
        await api.delete(`/api/v1/templates/${id}`);
        toast.success('Deleted');
        fetchTemplates();
      } catch (error) {
        toast.error('Delete failed');
      }
    }
  };

  const categories = ['all', 'phishing', 'whaling', 'bec', 'attachment', 'social_media'];

  return (
    <div className="min-h-screen bg-[#0f172a]">
      <div className="max-w-[1600px] mx-auto px-6 py-8">
        {/* Header */}
        <div className="flex justify-between items-center mb-8 pb-4 border-b border-[#1e293b]">
          <div>
            <h1 className="text-2xl font-semibold text-white">Email Templates</h1>
            <p className="text-sm text-[#64748b] mt-1">Manage phishing simulation templates</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => { setEditingTemplate(null); setShowComposer(true); }}
              className="flex items-center gap-2 px-4 py-2 bg-[#3b82f6] text-white rounded-lg text-sm font-medium hover:bg-[#2563eb] transition-colors"
            >
              <Plus className="w-4 h-4" />
              New Template
            </button>
            <button
              onClick={() => setShowAIModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-[#1e293b] border border-[#334155] text-white rounded-lg text-sm font-medium hover:bg-[#334155] transition-colors"
            >
              <Zap className="w-4 h-4" />
              AI Generate
            </button>
          </div>
        </div>

        {/* Stats Row */}
        <div className="flex gap-6 mb-6 text-sm">
          <div className="flex items-center gap-2">
            <span className="text-[#64748b]">Total:</span>
            <span className="text-white font-medium">{templates.length}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[#64748b]">AI Generated:</span>
            <span className="text-white font-medium">{templates.filter(t => t.is_ai_generated).length}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[#64748b]">Total Usage:</span>
            <span className="text-white font-medium">{templates.reduce((sum, t) => sum + (t.usage_count || 0), 0)}</span>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="flex flex-wrap gap-4 items-center mb-6">
          <div className="flex-1 min-w-[240px]">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-[#64748b]" />
              <input
                type="text"
                placeholder="Search templates..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 bg-[#1e293b] border border-[#334155] rounded-lg text-white text-sm focus:border-[#3b82f6] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex gap-2">
            <button
              onClick={() => setActiveFilter('all')}
              className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors ${activeFilter === 'all' ? 'bg-[#3b82f6] text-white' : 'bg-[#1e293b] text-[#64748b] border border-[#334155]'}`}
            >
              All
            </button>
            <button
              onClick={() => setActiveFilter('ai')}
              className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors ${activeFilter === 'ai' ? 'bg-[#3b82f6] text-white' : 'bg-[#1e293b] text-[#64748b] border border-[#334155]'}`}
            >
              AI
            </button>
            <button
              onClick={() => setActiveFilter('prebuilt')}
              className={`px-3 py-2 rounded-lg text-xs font-medium transition-colors ${activeFilter === 'prebuilt' ? 'bg-[#3b82f6] text-white' : 'bg-[#1e293b] text-[#64748b] border border-[#334155]'}`}
            >
              Pre-built
            </button>
          </div>

          <div className="flex gap-2">
            {categories.filter(c => c !== 'all').map(cat => (
              <button
                key={cat}
                onClick={() => setCategoryFilter(categoryFilter === cat ? 'all' : cat)}
                className={`px-3 py-2 rounded-lg text-xs capitalize transition-colors ${categoryFilter === cat ? 'bg-[#3b82f6] text-white' : 'bg-[#1e293b] text-[#64748b] border border-[#334155]'}`}
              >
                {cat.replace('_', ' ')}
              </button>
            ))}
          </div>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            className="px-3 py-2 bg-[#1e293b] border border-[#334155] rounded-lg text-white text-sm"
          >
            <option value="newest">Newest First</option>
            <option value="mostUsed">Most Used</option>
            <option value="name">Name A-Z</option>
          </select>
        </div>

        {/* Templates Grid */}
        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="w-6 h-6 animate-spin text-[#3b82f6]" />
          </div>
        ) : filteredTemplates.length === 0 ? (
          <div className="text-center py-20 border border-[#1e293b] rounded-lg bg-[#0f172a]">
            <p className="text-[#64748b]">No templates found</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredTemplates.map((template) => (
              <div
                key={template.id}
                className="bg-[#1e293b] border border-[#334155] rounded-lg p-4 hover:border-[#3b82f6] transition-all"
              >
                <div className="mb-3">
                  <h3 className="text-white font-medium text-base line-clamp-1">{template.name}</h3>
                  <p className="text-[#94a3b8] text-xs mt-2 line-clamp-2">{template.subject}</p>
                </div>
                <div className="flex items-center gap-2 mb-3 text-xs">
                  <span className="text-[#64748b] capitalize">{template.difficulty || 'medium'}</span>
                  <span className="text-[#334155]">•</span>
                  <span className="text-[#64748b] capitalize">{template.category || 'custom'}</span>
                  {template.is_ai_generated && (
                    <>
                      <span className="text-[#334155]">•</span>
                      <span className="text-[#3b82f6]">AI</span>
                    </>
                  )}
                </div>
                <div className="text-xs text-[#64748b] mb-3 truncate">
                  {template.from_name || 'Unknown'}
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-[#334155]">
                  <span className="text-xs text-[#64748b]">Used {template.usage_count || 0}x</span>
                  <div className="flex gap-2">
                    <button
                      onClick={() => handlePreview(template)}
                      className="p-1.5 rounded-md bg-[#0f172a] text-[#64748b] hover:text-white hover:bg-[#3b82f6] transition-colors"
                      title="Preview"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleEdit(template)}
                      className="p-1.5 rounded-md bg-[#0f172a] text-[#64748b] hover:text-white hover:bg-[#3b82f6] transition-colors"
                      title="Edit"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => downloadTemplateAsEML(template)}
                      className="p-1.5 rounded-md bg-[#0f172a] text-[#64748b] hover:text-white hover:bg-[#3b82f6] transition-colors"
                      title="Export"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => handleDelete(template.id)}
                      className="p-1.5 rounded-md bg-[#0f172a] text-[#64748b] hover:text-white hover:bg-red-600 transition-colors"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Results count */}
        <div className="mt-4 text-right">
          <p className="text-xs text-[#64748b]">{filteredTemplates.length} of {templates.length} templates</p>
        </div>
      </div>

      {/* AI Modal */}
      {showAIModal && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1e293b] border border-[#334155] rounded-lg w-full max-w-md">
            <div className="flex justify-between items-center p-4 border-b border-[#334155]">
              <h3 className="text-white font-medium">AI Generate Templates</h3>
              <button onClick={() => setShowAIModal(false)} className="text-[#64748b] hover:text-white">✕</button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs text-[#64748b] mb-1">Organization</label>
                <select
                  value={selectedOrg}
                  onChange={(e) => setSelectedOrg(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0f172a] border border-[#334155] rounded-lg text-white text-sm"
                >
                  <option value="">Select organization</option>
                  {organizations.map((org: any) => (
                    <option key={org.id} value={org.id}>{org.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#64748b] mb-1">Attack Type</label>
                <select
                  value={selectedAttackType}
                  onChange={(e) => setSelectedAttackType(e.target.value)}
                  className="w-full px-3 py-2 bg-[#0f172a] border border-[#334155] rounded-lg text-white text-sm"
                >
                  {attackTypeList.map((type: any) => (
                    <option key={type.id} value={type.id}>{type.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#64748b] mb-1">Count: {templateCount}</label>
                <input
                  type="range"
                  min="1"
                  max="20"
                  value={templateCount}
                  onChange={(e) => setTemplateCount(parseInt(e.target.value))}
                  className="w-full"
                />
              </div>
              <button
                onClick={generateAndSaveTemplates}
                disabled={generating || !selectedOrg}
                className="w-full py-2 bg-[#3b82f6] text-white rounded-lg text-sm font-medium disabled:opacity-50 hover:bg-[#2563eb] transition-colors"
              >
                {generating ? 'Generating...' : `Generate ${templateCount} Templates`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Preview Modal */}
      {showPreviewModal && selectedTemplate && (
        <div className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-4">
          <div className="bg-[#1e293b] border border-[#334155] rounded-lg w-full max-w-2xl max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center p-4 border-b border-[#334155] sticky top-0 bg-[#1e293b]">
              <h3 className="text-white font-medium">Template Preview</h3>
              <button onClick={() => setShowPreviewModal(false)} className="text-[#64748b] hover:text-white">✕</button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <p className="text-xs text-[#64748b] mb-1">From</p>
                <p className="text-white text-sm">{selectedTemplate.from_name} &lt;{selectedTemplate.from_email}&gt;</p>
              </div>
              <div>
                <p className="text-xs text-[#64748b] mb-1">Subject</p>
                <p className="text-white text-sm">{selectedTemplate.subject}</p>
              </div>
              <div>
                <p className="text-xs text-[#64748b] mb-2">Content</p>
                <div className="bg-[#0f172a] border border-[#334155] rounded-lg p-4 max-h-96 overflow-y-auto">
                  <div className="text-white text-sm prose prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: selectedTemplate.content || 'No content' }} />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-3">
                <button onClick={() => downloadTemplateAsEML(selectedTemplate)} className="px-4 py-2 bg-[#3b82f6] text-white rounded-lg text-sm">
                  Download
                </button>
                <button onClick={() => setShowPreviewModal(false)} className="px-4 py-2 border border-[#334155] rounded-lg text-sm text-white hover:bg-[#334155] transition-colors">
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Email Composer */}
      {showComposer && (
        <EmailComposer
          initialSubject={editingTemplate?.subject}
          initialContent={editingTemplate?.content}
          initialSenderName={editingTemplate?.from_name}
          initialSenderEmail={editingTemplate?.from_email}
          onSave={handleSaveTemplate}
          onClose={() => { setShowComposer(false); setEditingTemplate(null); }}
          title={editingTemplate ? 'Edit Template' : 'New Template'}
        />
      )}
    </div>
  );
}
