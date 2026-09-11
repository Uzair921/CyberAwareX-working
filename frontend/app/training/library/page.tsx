'use client';

import { useEffect, useState } from 'react';
import Layout from '@/components/Layout';
import Link from 'next/link';
import { api, API_BASE_URL } from '@/lib/api';
import toast from 'react-hot-toast';
import { Loader2, Sparkles, Upload, Trash2, ExternalLink } from 'lucide-react';

const TYPES = [
  { id: 'note', label: 'Note' },
  { id: 'summary', label: 'Summary' },
  { id: 'article', label: 'Article' },
  { id: 'paragraph', label: 'Paragraph / section' },
  { id: 'lesson', label: 'Lesson' },
  { id: 'video', label: 'Video (URL or file)' },
  { id: 'audio', label: 'Audio (URL or file)' },
  { id: 'image', label: 'Image' },
  { id: 'pdf', label: 'PDF / slides' },
];

const LEVELS = ['beginner', 'intermediate', 'advanced', 'expert'];
const PERSONAS = ['general', 'student', 'employee', 'manager', 'executive', 'it', 'security'];

function mediaUrl(path?: string | null) {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  const base =
    typeof window !== 'undefined'
      ? `${window.location.protocol}//${window.location.hostname}:8000`
      : API_BASE_URL || '';
  return `${base}${path}`;
}

export default function TrainingLibraryPage() {
  const [items, setItems] = useState<any[]>([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(false);
  const [genLoading, setGenLoading] = useState(false);
  const [uploading, setUploading] = useState(false);

  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [assetType, setAssetType] = useState('article');
  const [level, setLevel] = useState('beginner');
  const [persona, setPersona] = useState('employee');
  const [tags, setTags] = useState('');
  const [externalUrl, setExternalUrl] = useState('');
  const [fileUrl, setFileUrl] = useState('');
  const [genTopic, setGenTopic] = useState('Phishing awareness');
  const [genKind, setGenKind] = useState('article');

  const load = () =>
    api
      .get('/api/v1/training/assets/')
      .then((r) => setItems(r.data.items || []))
      .catch(() => toast.error('Failed to load library'));

  useEffect(() => {
    load();
  }, []);

  const onUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', f);
      const res = await api.post('/api/v1/training/upload/', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setFileUrl(res.data.file_url);
      if (!title) setTitle(f.name);
      // auto type hint
      if (f.type.startsWith('video')) setAssetType('video');
      else if (f.type.startsWith('audio')) setAssetType('audio');
      else if (f.type.startsWith('image')) setAssetType('image');
      else if (f.name.toLowerCase().endsWith('.pdf')) setAssetType('pdf');
      toast.success('File uploaded');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const generate = async () => {
    setGenLoading(true);
    try {
      const res = await api.post('/api/v1/training/generate/', {
        kind: genKind,
        topic: genTopic,
        level,
        persona,
      });
      const d = res.data;
      setTitle(d.title || genTopic);
      if (d.body) setBody(d.body);
      if (genKind === 'summary') setAssetType('summary');
      else if (genKind === 'lesson') setAssetType('lesson');
      else if (genKind === 'quiz') {
        toast.success('Quiz JSON generated — create under Quizzes or paste questions later');
        setBody(JSON.stringify(d.questions || [], null, 2));
        setAssetType('note');
      } else setAssetType('article');
      toast.success('Content generated — review and Save');
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Generate failed');
    } finally {
      setGenLoading(false);
    }
  };

  const create = async () => {
    if (!title.trim()) return toast.error('Title required');
    setLoading(true);
    try {
      await api.post('/api/v1/training/assets/', {
        title,
        body: body || null,
        asset_type: assetType,
        level,
        personas: [persona],
        tags: tags
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean),
        external_url: externalUrl || null,
        file_url: fileUrl || null,
        duration_minutes: assetType === 'video' ? 15 : 8,
      });
      setTitle('');
      setBody('');
      setExternalUrl('');
      setFileUrl('');
      setTags('');
      toast.success('Saved to library');
      load();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || 'Save failed');
    } finally {
      setLoading(false);
    }
  };

  const filtered = filter === 'all' ? items : items.filter((x) => x.asset_type === filter);

  return (
    <Layout>
      <div className="p-6 space-y-6 max-w-6xl">
        <div>
          <h1 className="text-2xl font-bold text-white">Content Library</h1>
          <p className="text-sm text-[#94A3B8]">
            Articles, summaries, lessons, media — write, upload, or generate, then use in courses
          </p>
        </div>

        {/* Generate */}
        <div className="rounded-xl border border-indigo-500/30 bg-[#111827] p-4 space-y-3">
          <div className="flex items-center gap-2 text-indigo-300 text-sm font-medium">
            <Sparkles className="w-4 h-4" /> Generate draft content
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={genKind}
              onChange={(e) => setGenKind(e.target.value)}
              className="bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white"
            >
              <option value="summary">Summary</option>
              <option value="article">Article</option>
              <option value="lesson">Lesson outline</option>
              <option value="quiz">Quiz questions (JSON)</option>
            </select>
            <input
              value={genTopic}
              onChange={(e) => setGenTopic(e.target.value)}
              placeholder="Topic e.g. Ransomware, MFA, CEO fraud"
              className="flex-1 min-w-[220px] bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white"
            />
            <button
              type="button"
              onClick={generate}
              disabled={genLoading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-sm disabled:opacity-50"
            >
              {genLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              Generate
            </button>
          </div>
          <p className="text-[11px] text-[#64748B]">
            Fills title + body below (Markdown with headings). Review, edit, then Save. Rule-based generator — swap for LLM later.
          </p>
        </div>

        {/* Editor */}
        <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-4 space-y-3">
          <h2 className="text-sm font-semibold text-white">Add / edit asset</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
            <select
              value={assetType}
              onChange={(e) => setAssetType(e.target.value)}
              className="bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white"
            >
              {TYPES.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            <select
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white"
            >
              {LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <select
              value={persona}
              onChange={(e) => setPersona(e.target.value)}
              className="bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white"
            >
              {PERSONAS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
            <input
              value={tags}
              onChange={(e) => setTags(e.target.value)}
              placeholder="Tags (comma)"
              className="bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white"
            />
          </div>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Title"
            className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white"
          />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={14}
            placeholder={`Write full content (Markdown supported):\n\n# Heading\n## Subheading\nParagraphs...\n- bullets\n\nFor video/audio you can leave body as description and set URL/file below.`}
            className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white font-mono leading-relaxed"
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            <input
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              placeholder="External URL (YouTube, Vimeo, article link…)"
              className="bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white"
            />
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-[#334155] text-sm text-[#E5E7EB] cursor-pointer hover:border-[#3b82f6]">
                <Upload className="w-4 h-4" />
                {uploading ? 'Uploading…' : 'Upload file'}
                <input type="file" className="hidden" onChange={onUpload} disabled={uploading} />
              </label>
              {fileUrl && (
                <span className="text-[11px] text-emerald-400 truncate max-w-[200px]" title={fileUrl}>
                  {fileUrl}
                </span>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={create}
            disabled={loading}
            className="px-4 py-2 rounded-lg bg-[#3b82f6] text-white text-sm disabled:opacity-50"
          >
            {loading ? 'Saving…' : 'Save to library'}
          </button>
        </div>

        {/* List */}
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`text-xs px-2 py-1 rounded ${filter === 'all' ? 'bg-[#3b82f6] text-white' : 'bg-[#1e293b] text-[#94A3B8]'}`}
          >
            All ({items.length})
          </button>
          {TYPES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setFilter(t.id)}
              className={`text-xs px-2 py-1 rounded ${filter === t.id ? 'bg-[#3b82f6] text-white' : 'bg-[#1e293b] text-[#94A3B8]'}`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <ul className="space-y-3">
          {filtered.map((a) => (
            <li key={a.id} className="rounded-xl border border-[#1F2937] bg-[#111827] p-4 hover:border-[#3b82f6] transition-colors">
              <div className="flex justify-between gap-3">
                <Link href={`/training/library/${a.id}`} className="min-w-0 flex-1 block">
                  <p className="text-sm text-white font-medium hover:text-[#3b82f6]">{a.title}</p>
                  <p className="text-[11px] text-[#94A3B8]">
                    {a.asset_type} · {a.level} · {(a.personas || []).join(', ')}
                    {(a.tags || []).length ? ` · ${a.tags.join(', ')}` : ''}
                  </p>
                  {a.body && (
                    <pre className="mt-2 text-xs text-[#94A3B8] whitespace-pre-wrap line-clamp-6 font-sans">
                      {a.body.slice(0, 500)}
                      {a.body.length > 500 ? '…' : ''}
                    </pre>
                  )}
                  <div className="mt-2 flex flex-wrap gap-3 text-[11px]">
                    {a.external_url && (
                      <a href={a.external_url} target="_blank" rel="noreferrer" className="text-[#3b82f6] inline-flex items-center gap-1">
                        <ExternalLink className="w-3 h-3" /> External
                      </a>
                    )}
                    {a.file_url && (
                      <a href={mediaUrl(a.file_url)} target="_blank" rel="noreferrer" className="text-emerald-400">
                        Open file
                      </a>
                    )}
                  </div>
                </Link>
                <button
                  type="button"
                  className="text-red-400 p-1 h-fit"
                  onClick={async (e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    await api.delete(`/api/v1/training/assets/${a.id}`);
                    load();
                  }}
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </li>
          ))}
          {!filtered.length && <p className="text-sm text-[#64748B]">No assets in this filter.</p>}
        </ul>
      </div>
    </Layout>
  );
}
