'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import Link from 'next/link';
import {
  Plus, Target, Loader2, Rocket, Trash2, X, CheckCircle2, Users, Building2,
  Play, RefreshCw, BarChart3, Search, Filter, Calendar, CheckSquare,
  ChevronDown, Mail, Eye, MousePointerClick, Flag, Clock, Ban,
} from 'lucide-react';

type Campaign = {
  id: string;
  name: string;
  description?: string;
  status: string;
  template_id?: string | null;
  total_recipients?: number;
  sent_count?: number;
  opened_count?: number;
  clicked_count?: number;
  reported_count?: number;
  ignored_count?: number;
  open_rate?: number;
  click_rate?: number;
  report_rate?: number;
  scheduled_at?: string | null;
  launched_at?: string | null;
  created_at?: string;
  target_departments?: string[];
  target_user_ids?: string[];
  recipients?: Recipient[];
};

type Recipient = {
  id: string;
  user_id: string;
  email?: string;
  full_name?: string;
  department_id?: string;
  status: string;
  sent_at?: string | null;
  opened_at?: string | null;
  clicked_at?: string | null;
  reported_at?: string | null;
};

type Dept = { id: string; name: string };
type Usr = { id: string; email?: string; username?: string; full_name?: string; department_id?: string };
type Tpl = { id: string; name: string; subject?: string };

const STATUS_OPTS = ['all', 'draft', 'scheduled', 'in_progress', 'completed', 'paused'] as const;

const statusColor: Record<string, string> = {
  draft: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30',
  scheduled: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
  in_progress: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  active: 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30',
  completed: 'bg-slate-500/15 text-slate-300 border-slate-500/30',
  paused: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  failed: 'bg-red-500/15 text-red-400 border-red-500/30',
};

function fmt(dt?: string | null) {
  if (!dt) return '—';
  try {
    return new Date(dt).toLocaleString();
  } catch {
    return dt;
  }
}

export default function CampaignsPage() {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const [q, setQ] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');

  const [depts, setDepts] = useState<Dept[]>([]);
  const [users, setUsers] = useState<Usr[]>([]);
  const [templates, setTemplates] = useState<Tpl[]>([]);
  const [emailConfigs, setEmailConfigs] = useState<any[]>([]);
  const [emailConfigId, setEmailConfigId] = useState('');

  useEffect(() => {
    api.get('/api/v1/email-config/')
      .then((r) => {
        const list = r.data?.configs || [];
        setEmailConfigs(list);
        const d = list.find((x: any) => x.is_default) || list[0];
        if (d) setEmailConfigId(d.id);
      })
      .catch(() => {});
  }, []);


  const [form, setForm] = useState({
    name: '',
    description: '',
    template_id: '',
        email_config_id: emailConfigId || undefined,
    department_ids: [] as string[],
    user_ids: [] as string[],
    schedule: false,
    scheduled_at: '',
  });
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');
  const [userSearch, setUserSearch] = useState('');

  // detail drawer
  const [detail, setDetail] = useState<Campaign | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [recvFilter, setRecvFilter] = useState('all');
  const [recvSearch, setRecvSearch] = useState('');

  // schedule modal
  const [scheduleFor, setScheduleFor] = useState<Campaign | null>(null);
  const [scheduleAt, setScheduleAt] = useState('');

  const load = useCallback(async () => {
    try {
      const res = await api.get('/api/v1/campaigns/');
      setCampaigns(res.data.campaigns || []);
    } catch {
      setCampaigns([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!showCreate) return;
    (async () => {
      const [d, u, t] = await Promise.allSettled([
        api.get('/api/v1/departments/'),
        api.get('/api/v1/users/?limit=300'),
        api.get('/api/v1/templates/?limit=100'),
      ]);
      if (d.status === 'fulfilled') {
        const data = d.value.data;
        setDepts(Array.isArray(data) ? data : data.departments || []);
      }
      if (u.status === 'fulfilled') {
        const data = u.value.data;
        setUsers(Array.isArray(data) ? data : data.users || data.items || []);
      }
      if (t.status === 'fulfilled') {
        const data = t.value.data;
        setTemplates(Array.isArray(data) ? data : data.templates || []);
      }
    })();
  }, [showCreate]);

  const filtered = useMemo(() => {
    let list = campaigns;
    if (statusFilter !== 'all') {
      list = list.filter((c) => c.status === statusFilter);
    }
    if (q.trim()) {
      const s = q.toLowerCase();
      list = list.filter(
        (c) =>
          c.name?.toLowerCase().includes(s) ||
          c.description?.toLowerCase().includes(s) ||
          c.status?.toLowerCase().includes(s)
      );
    }
    return list;
  }, [campaigns, statusFilter, q]);

  const filteredUsers = useMemo(() => {
    if (!userSearch.trim()) return users;
    const s = userSearch.toLowerCase();
    return users.filter(
      (u) =>
        (u.full_name || '').toLowerCase().includes(s) ||
        (u.email || '').toLowerCase().includes(s) ||
        (u.username || '').toLowerCase().includes(s)
    );
  }, [users, userSearch]);

  const selectedCount = useMemo(() => {
    const fromDept = users.filter(
      (u) => u.department_id && form.department_ids.includes(u.department_id)
    );
    return new Set([...form.user_ids, ...fromDept.map((u) => u.id)]).size;
  }, [form, users]);

  const toggleDept = (id: string) =>
    setForm((f) => ({
      ...f,
      department_ids: f.department_ids.includes(id)
        ? f.department_ids.filter((x) => x !== id)
        : [...f.department_ids, id],
    }));

  const toggleUser = (id: string) =>
    setForm((f) => ({
      ...f,
      user_ids: f.user_ids.includes(id)
        ? f.user_ids.filter((x) => x !== id)
        : [...f.user_ids, id],
    }));

  const createCampaign = async () => {
    setError('');
    if (!form.name.trim()) return setError('Name required');
    if (!form.department_ids.length && !form.user_ids.length)
      return setError('Select at least one department or user');
    if (form.schedule && !form.scheduled_at) return setError('Pick schedule datetime');

    setCreating(true);
    try {
      const body: any = {
        name: form.name.trim(),
        description: form.description,
        template_id: form.template_id || null,
        target_departments: form.department_ids,
        target_user_ids: form.user_ids,
        status: form.schedule ? 'scheduled' : 'draft',
      };
      if (form.schedule && form.scheduled_at) {
        body.scheduled_at = new Date(form.scheduled_at).toISOString();
      }
      await api.post('/api/v1/campaigns/', body);
      setShowCreate(false);
      setForm({
        name: '',
        description: '',
        template_id: '',
        department_ids: [],
        user_ids: [],
        schedule: false,
        scheduled_at: '',
      });
      await load();
    } catch (e: any) {
      setError(e?.response?.data?.detail || e?.message || 'Create failed');
    } finally {
      setCreating(false);
    }
  };

  const openDetail = async (id: string) => {
    setDetailLoading(true);
    setRecvFilter('all');
    setRecvSearch('');
    try {
      const res = await api.get(`/api/v1/campaigns/${id}`);
      setDetail(res.data);
    } catch {
      setDetail(null);
    } finally {
      setDetailLoading(false);
    }
  };

  const launch = async (id: string) => {
    setBusyId(id);
    try {
      await api.post(`/api/v1/campaigns/${id}/launch`);
      await load();
      if (detail?.id === id) openDetail(id);
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Launch failed');
    } finally {
      setBusyId(null);
    }
  };

  const complete = async (id: string) => {
    setBusyId(id);
    try {
      await api.post(`/api/v1/campaigns/${id}/complete`);
      await load();
      if (detail?.id === id) openDetail(id);
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Complete failed');
    } finally {
      setBusyId(null);
    }
  };

  const submitSchedule = async () => {
    if (!scheduleFor || !scheduleAt) return;
    setBusyId(scheduleFor.id);
    try {
      await api.post(`/api/v1/campaigns/${scheduleFor.id}/schedule`, {
        scheduled_at: new Date(scheduleAt).toISOString(),
      });
      setScheduleFor(null);
      await load();
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Schedule failed — ensure backend has /schedule');
    } finally {
      setBusyId(null);
    }
  };

  const simulate = async (id: string) => {
    setBusyId(id);
    try {
      await api.post(`/api/v1/campaigns/${id}/simulate-activity`, {
        open_pct: 45,
        click_pct: 18,
        report_pct: 10,
      });
      await load();
      if (detail?.id === id) openDetail(id);
    } catch (e: any) {
      alert(e?.response?.data?.detail || 'Simulate failed');
    } finally {
      setBusyId(null);
    }
  };

  const remove = async (id: string) => {
    if (!confirm('Delete this campaign?')) return;
    setBusyId(id);
    try {
      await api.delete(`/api/v1/campaigns/${id}`);
      if (detail?.id === id) setDetail(null);
      await load();
    } catch {
      alert('Delete failed');
    } finally {
      setBusyId(null);
    }
  };

  const detailRecipients = useMemo(() => {
    let list = detail?.recipients || [];
    if (recvFilter !== 'all') list = list.filter((r) => r.status === recvFilter);
    if (recvSearch.trim()) {
      const s = recvSearch.toLowerCase();
      list = list.filter(
        (r) =>
          (r.full_name || '').toLowerCase().includes(s) ||
          (r.email || '').toLowerCase().includes(s) ||
          (r.status || '').toLowerCase().includes(s)
      );
    }
    return list;
  }, [detail, recvFilter, recvSearch]);

  return (
    <Layout>
      <div className="p-6 space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#E5E7EB]">Campaigns</h1>
            <p className="text-[#94A3B8] mt-1 text-sm">
              Create, schedule, launch & track phishing simulations
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => load()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg border border-[#1F2937] text-[#E5E7EB]"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            <Link
              href="/phishing/results"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg border border-[#1F2937] text-[#E5E7EB]"
            >
              <BarChart3 className="w-3.5 h-3.5" /> Results
            </Link>
            <button
              onClick={() => setShowCreate(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#3B82F6] text-white rounded-lg hover:bg-[#2563EB] text-sm"
            >
              <Plus className="w-4 h-4" /> Create Campaign
            </button>
          </div>
        </div>

        {/* Search + filters */}
        <div className="flex flex-wrap gap-2 items-center">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#64748B]" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search campaigns…"
              className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-[#111827] border border-[#1F2937] text-[#E5E7EB]"
            />
          </div>
          <div className="flex items-center gap-1.5 text-xs text-[#94A3B8]">
            <Filter className="w-3.5 h-3.5" />
            {STATUS_OPTS.map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={`px-2.5 py-1 rounded-md border capitalize ${
                  statusFilter === s
                    ? 'border-[#3B82F6] bg-[#3B82F6]/15 text-[#E5E7EB]'
                    : 'border-[#1F2937] text-[#94A3B8]'
                }`}
              >
                {s.replace('_', ' ')}
              </button>
            ))}
          </div>
          <span className="text-[10px] text-[#64748B] ml-auto">
            {filtered.length} / {campaigns.length}
          </span>
        </div>

        {/* Cards */}
        {loading ? (
          <div className="flex justify-center py-20 text-[#94A3B8] gap-2">
            <Loader2 className="w-5 h-5 animate-spin" /> Loading…
          </div>
        ) : filtered.length === 0 ? (
          <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-12 text-center">
            <Target className="w-10 h-10 text-[#64748B] mx-auto mb-3" />
            <p className="text-[#E5E7EB] font-medium">No campaigns match</p>
            <button
              onClick={() => setShowCreate(true)}
              className="mt-4 px-4 py-2 text-sm rounded-lg bg-[#3B82F6] text-white"
            >
              Create Campaign
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filtered.map((c) => (
              <div
                key={c.id}
                className="bg-[#111827] rounded-xl border border-[#1F2937] p-4 hover:border-[#3B82F6]/40 transition-all flex flex-col"
              >
                <div className="flex items-start justify-between gap-2 mb-2">
                  <button
                    onClick={() => openDetail(c.id)}
                    className="text-left text-[#E5E7EB] font-medium leading-snug hover:text-[#60A5FA]"
                  >
                    {c.name}
                  </button>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full border capitalize shrink-0 ${
                      statusColor[c.status] || statusColor.draft
                    }`}
                  >
                    {c.status.replace('_', ' ')}
                  </span>
                </div>
                {c.description && (
                  <p className="text-[#94A3B8] text-xs mb-2 line-clamp-2">{c.description}</p>
                )}
                {c.scheduled_at && (
                  <p className="text-[10px] text-[#60A5FA] mb-2 flex items-center gap-1">
                    <Calendar className="w-3 h-3" /> {fmt(c.scheduled_at)}
                  </p>
                )}
                <div className="grid grid-cols-4 gap-1 text-center text-[10px] text-[#94A3B8] mb-2">
                  <div>
                    <div className="text-sm text-[#E5E7EB] font-semibold tabular-nums">
                      {c.sent_count || 0}
                    </div>
                    Sent
                  </div>
                  <div>
                    <div className="text-sm text-[#E5E7EB] font-semibold tabular-nums">
                      {c.opened_count || 0}
                    </div>
                    Opened
                  </div>
                  <div>
                    <div className="text-sm text-[#E5E7EB] font-semibold tabular-nums">
                      {c.clicked_count || 0}
                    </div>
                    Clicked
                  </div>
                  <div>
                    <div className="text-sm text-[#E5E7EB] font-semibold tabular-nums">
                      {c.reported_count || 0}
                    </div>
                    Reported
                  </div>
                </div>
                <div className="text-[10px] text-[#64748B] mb-3">
                  Targets: {c.total_recipients || 0} · Open {c.open_rate || 0}% · Click{' '}
                  {c.click_rate || 0}% · Report {c.report_rate || 0}%
                </div>
                <div className="mt-auto flex flex-wrap gap-1.5 pt-2 border-t border-[#1F2937]">
                  <button
                    onClick={() => openDetail(c.id)}
                    className="px-2.5 py-1.5 text-[11px] rounded-md border border-[#1F2937] text-[#E5E7EB]"
                  >
                    Details
                  </button>
                  {(c.status === 'draft' || c.status === 'scheduled') && (
                    <>
                      <button
                        disabled={busyId === c.id}
                        onClick={() => launch(c.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] rounded-md bg-emerald-600 text-white disabled:opacity-50"
                      >
                        <Rocket className="w-3 h-3" /> Launch
                      </button>
                      {c.status === 'draft' && (
                        <button
                          onClick={() => {
                            setScheduleFor(c);
                            setScheduleAt('');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] rounded-md border border-[#1F2937] text-[#60A5FA]"
                        >
                          <Calendar className="w-3 h-3" /> Schedule
                        </button>
                      )}
                    </>
                  )}
                  {c.status === 'in_progress' && (
                    <>
                      <button
                        disabled={busyId === c.id}
                        onClick={() => simulate(c.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] rounded-md border border-[#1F2937] text-[#E5E7EB]"
                      >
                        <Play className="w-3 h-3" /> Simulate
                      </button>
                      <button
                        disabled={busyId === c.id}
                        onClick={() => complete(c.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] rounded-md bg-[#2563EB] text-white"
                      >
                        <CheckSquare className="w-3 h-3" /> Complete
                      </button>
                    </>
                  )}
                  <button
                    disabled={busyId === c.id}
                    onClick={() => remove(c.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] rounded-md text-red-400 hover:bg-red-500/10 ml-auto"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* CREATE MODAL */}
        {showCreate && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
            <div className="w-full max-w-2xl max-h-[92vh] overflow-y-auto rounded-xl border border-[#1F2937] bg-[#0F172A]">
              <div className="flex items-center justify-between px-5 py-4 border-b border-[#1F2937] sticky top-0 bg-[#0F172A] z-10">
                <h2 className="text-lg font-semibold text-[#E5E7EB]">Create campaign</h2>
                <button onClick={() => setShowCreate(false)}>
                  <X className="w-5 h-5 text-[#94A3B8]" />
                </button>
              </div>
              <div className="p-5 space-y-4">
                <div>
                  <label className="text-xs text-[#94A3B8]">Name *</label>
                  <input
                    className="mt-1 w-full rounded-lg bg-[#111827] border border-[#1F2937] px-3 py-2 text-sm text-[#E5E7EB]"
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs text-[#94A3B8]">Description</label>
                  <textarea
                    className="mt-1 w-full rounded-lg bg-[#111827] border border-[#1F2937] px-3 py-2 text-sm text-[#E5E7EB]"
                    rows={2}
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                  />
                </div>
                <div>
                  <label className="text-xs text-[#94A3B8]">Template</label>
                  <select
                    className="mt-1 w-full rounded-lg bg-[#111827] border border-[#1F2937] px-3 py-2 text-sm text-[#E5E7EB]"
                    value={form.template_id}
                    onChange={(e) => setForm({ ...form, template_id: e.target.value })}
                  >
                    <option value="">— None —</option>
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-center gap-2 text-sm text-[#E5E7EB]">
                  <input
                    type="checkbox"
                    checked={form.schedule}
                    onChange={(e) => setForm({ ...form, schedule: e.target.checked })}
                  />
                  <Calendar className="w-4 h-4 text-[#60A5FA]" /> 
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1">Send from (SMTP) *</label>
              <select
                value={emailConfigId}
                onChange={(e) => setEmailConfigId(e.target.value)}
                className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white text-sm"
              >
                {emailConfigs.length === 0 ? (
                  <option value="">No SMTP — configure in Settings → Email</option>
                ) : (
                  emailConfigs.map((c: any) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.from_email}){c.is_default ? " · default" : ""}
                    </option>
                  ))
                )}
              </select>
            </div>

            Schedule for later
                </label>
                {form.schedule && (
                  <input
                    type="datetime-local"
                    className="w-full rounded-lg bg-[#111827] border border-[#1F2937] px-3 py-2 text-sm text-[#E5E7EB]"
                    value={form.scheduled_at}
                    onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })}
                  />
                )}

                <div>
                  <div className="flex items-center gap-1.5 text-xs text-[#94A3B8] mb-2">
                    <Building2 className="w-3.5 h-3.5" /> Departments
                  </div>
                  <div className="max-h-28 overflow-y-auto rounded-lg border border-[#1F2937] divide-y divide-[#1F2937]">
                    {depts.map((d) => (
                      <label
                        key={d.id}
                        className="flex items-center gap-2 px-3 py-2 text-sm text-[#E5E7EB] cursor-pointer hover:bg-[#111827]"
                      >
                        <input
                          type="checkbox"
                          checked={form.department_ids.includes(d.id)}
                          onChange={() => toggleDept(d.id)}
                        />
                        {d.name}
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-1.5 text-xs text-[#94A3B8]">
                      <Users className="w-3.5 h-3.5" /> Users
                    </div>
                    <input
                      value={userSearch}
                      onChange={(e) => setUserSearch(e.target.value)}
                      placeholder="Filter users…"
                      className="text-xs px-2 py-1 rounded bg-[#111827] border border-[#1F2937] text-[#E5E7EB] w-40"
                    />
                  </div>
                  <div className="max-h-40 overflow-y-auto rounded-lg border border-[#1F2937] divide-y divide-[#1F2937]">
                    {filteredUsers.map((u) => (
                      <label
                        key={u.id}
                        className="flex items-center gap-2 px-3 py-2 text-sm text-[#E5E7EB] cursor-pointer hover:bg-[#111827]"
                      >
                        <input
                          type="checkbox"
                          checked={form.user_ids.includes(u.id)}
                          onChange={() => toggleUser(u.id)}
                        />
                        <span className="truncate">
                          {u.full_name || u.username}{' '}
                          <span className="text-[#64748B] text-xs">{u.email}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                </div>

                <p className="text-xs text-[#94A3B8]">
                  Estimated targets:{' '}
                  <span className="text-[#E5E7EB] font-medium">{selectedCount}</span>
                </p>
                {error && <p className="text-xs text-red-400">{error}</p>}
              </div>
              <div className="flex justify-end gap-2 px-5 py-4 border-t border-[#1F2937]">
                <button
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 text-sm rounded-lg border border-[#1F2937] text-[#E5E7EB]"
                >
                  Cancel
                </button>
                <button
                  disabled={creating}
                  onClick={createCampaign}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm rounded-lg bg-[#3B82F6] text-white disabled:opacity-50"
                >
                  {creating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="w-4 h-4" />
                  )}
                  {form.schedule ? 'Save scheduled' : 'Create draft'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* SCHEDULE MODAL */}
        {scheduleFor && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
            <div className="w-full max-w-md rounded-xl border border-[#1F2937] bg-[#0F172A] p-5 space-y-4">
              <h3 className="text-lg font-semibold text-[#E5E7EB]">Schedule: {scheduleFor.name}</h3>
              <input
                type="datetime-local"
                className="w-full rounded-lg bg-[#111827] border border-[#1F2937] px-3 py-2 text-sm text-[#E5E7EB]"
                value={scheduleAt}
                onChange={(e) => setScheduleAt(e.target.value)}
              />
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => setScheduleFor(null)}
                  className="px-3 py-1.5 text-sm border border-[#1F2937] rounded-lg text-[#E5E7EB]"
                >
                  Cancel
                </button>
                <button
                  onClick={submitSchedule}
                  className="px-3 py-1.5 text-sm rounded-lg bg-[#2563EB] text-white"
                >
                  Save schedule
                </button>
              </div>
            </div>
          </div>
        )}

        {/* DETAIL DRAWER */}
        {(detail || detailLoading) && (
          <div className="fixed inset-0 z-50 flex justify-end bg-black/50">
            <div className="w-full max-w-lg h-full bg-[#0F172A] border-l border-[#1F2937] overflow-y-auto shadow-2xl">
              <div className="sticky top-0 bg-[#0F172A] border-b border-[#1F2937] px-5 py-4 flex items-center justify-between z-10">
                <h2 className="text-lg font-semibold text-[#E5E7EB] truncate pr-2">
                  {detail?.name || 'Loading…'}
                </h2>
                <button onClick={() => setDetail(null)}>
                  <X className="w-5 h-5 text-[#94A3B8]" />
                </button>
              </div>
              {detailLoading || !detail ? (
                <div className="flex justify-center py-20">
                  <Loader2 className="w-6 h-6 animate-spin text-[#94A3B8]" />
                </div>
              ) : (
                <div className="p-5 space-y-5">
                  <div className="flex flex-wrap gap-2">
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full border capitalize ${
                        statusColor[detail.status] || statusColor.draft
                      }`}
                    >
                      {detail.status.replace('_', ' ')}
                    </span>
                    {detail.scheduled_at && (
                      <span className="text-[10px] text-[#60A5FA] flex items-center gap-1">
                        <Clock className="w-3 h-3" /> {fmt(detail.scheduled_at)}
                      </span>
                    )}
                  </div>
                  {detail.description && (
                    <p className="text-sm text-[#94A3B8]">{detail.description}</p>
                  )}

                  <div className="grid grid-cols-3 gap-2 text-center">
                    {[
                      { label: 'Sent', v: detail.sent_count, icon: Mail },
                      { label: 'Opened', v: detail.opened_count, icon: Eye },
                      { label: 'Clicked', v: detail.clicked_count, icon: MousePointerClick },
                      { label: 'Reported', v: detail.reported_count, icon: Flag },
                      { label: 'Ignored', v: detail.ignored_count, icon: Ban },
                      { label: 'Targets', v: detail.total_recipients, icon: Users },
                    ].map((x) => (
                      <div
                        key={x.label}
                        className="rounded-lg border border-[#1F2937] bg-[#111827] p-2"
                      >
                        <x.icon className="w-3.5 h-3.5 text-[#64748B] mx-auto mb-1" />
                        <div className="text-lg font-semibold text-[#E5E7EB] tabular-nums">
                          {x.v ?? 0}
                        </div>
                        <div className="text-[10px] text-[#94A3B8]">{x.label}</div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    {(detail.status === 'draft' || detail.status === 'scheduled') && (
                      <button
                        onClick={() => launch(detail.id)}
                        className="px-3 py-1.5 text-xs rounded-md bg-emerald-600 text-white"
                      >
                        Launch now
                      </button>
                    )}
                    {detail.status === 'in_progress' && (
                      <>
                        <button
                          onClick={() => simulate(detail.id)}
                          className="px-3 py-1.5 text-xs rounded-md border border-[#1F2937] text-[#E5E7EB]"
                        >
                          Simulate activity
                        </button>
                        <button
                          onClick={() => complete(detail.id)}
                          className="px-3 py-1.5 text-xs rounded-md bg-[#2563EB] text-white"
                        >
                          Mark complete
                        </button>
                      </>
                    )}
                  </div>

                  <div>
                    <h3 className="text-sm font-medium text-[#E5E7EB] mb-2">Recipients</h3>
                    <div className="flex flex-wrap gap-2 mb-2">
                      <input
                        value={recvSearch}
                        onChange={(e) => setRecvSearch(e.target.value)}
                        placeholder="Search recipient…"
                        className="flex-1 min-w-[120px] text-xs px-2 py-1.5 rounded bg-[#111827] border border-[#1F2937] text-[#E5E7EB]"
                      />
                      {['all', 'pending', 'sent', 'opened', 'clicked', 'reported'].map((s) => (
                        <button
                          key={s}
                          onClick={() => setRecvFilter(s)}
                          className={`text-[10px] px-2 py-1 rounded border capitalize ${
                            recvFilter === s
                              ? 'border-[#3B82F6] text-[#E5E7EB]'
                              : 'border-[#1F2937] text-[#94A3B8]'
                          }`}
                        >
                          {s}
                        </button>
                      ))}
                    </div>
                    <div className="space-y-2 max-h-[50vh] overflow-y-auto">
                      {detailRecipients.length === 0 ? (
                        <p className="text-xs text-[#64748B] py-4 text-center">No recipients</p>
                      ) : (
                        detailRecipients.map((r) => (
                          <div
                            key={r.id}
                            className="rounded-lg border border-[#1F2937] bg-[#111827] p-3 text-xs"
                          >
                            <div className="flex justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-[#E5E7EB] font-medium truncate">
                                  {r.full_name || r.email || r.user_id}
                                </p>
                                <p className="text-[#64748B] truncate">{r.email}</p>
                              </div>
                              <span className="capitalize text-[#94A3B8] shrink-0">{r.status}</span>
                            </div>
                            <div className="mt-2 grid grid-cols-2 gap-1 text-[10px] text-[#64748B]">
                              <span>Sent: {fmt(r.sent_at)}</span>
                              <span>Opened: {fmt(r.opened_at)}</span>
                              <span>Clicked: {fmt(r.clicked_at)}</span>
                              <span>Reported: {fmt(r.reported_at)}</span>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
