'use client';

import { useCallback, useEffect, useState } from 'react';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import {
  BookOpen, Loader2, RefreshCw, Shield, FileText, Plus, CheckCircle2, XCircle, AlertCircle, HelpCircle,
} from 'lucide-react';

type Framework = {
  id: string;
  code: string;
  name: string;
  version?: string;
  description?: string;
  control_count?: number;
  framework_type?: string;
};

type Control = {
  id: string;
  control_code: string;
  title: string;
  status: string;
  evidence_notes?: string;
  architecture_impact?: string;
  evidence_hooks?: string[];
};

type Policy = {
  id: string;
  title: string;
  policy_type: string;
  status: string;
  version?: string;
  framework_codes?: string[];
  summary?: string;
  owner_name?: string;
};

const statusIcon: Record<string, any> = {
  pass: CheckCircle2,
  fail: XCircle,
  partial: AlertCircle,
  unknown: HelpCircle,
  na: HelpCircle,
};

const statusColor: Record<string, string> = {
  pass: 'text-emerald-400',
  fail: 'text-red-400',
  partial: 'text-amber-400',
  unknown: 'text-slate-400',
  na: 'text-slate-500',
};

export default function SecurityFrameworksPage() {
  const [tab, setTab] = useState<'frameworks' | 'controls' | 'policies'>('frameworks');
  const [frameworks, setFrameworks] = useState<Framework[]>([]);
  const [selectedFw, setSelectedFw] = useState<string | null>(null);
  const [controls, setControls] = useState<Control[]>([]);
  const [policies, setPolicies] = useState<Policy[]>([]);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  const [showPolicy, setShowPolicy] = useState(false);
  const [policyForm, setPolicyForm] = useState({
    title: '',
    policy_type: 'internal',
    status: 'draft',
    summary: '',
    framework_codes: [] as string[],
  });

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [c, s, p] = await Promise.all([
        api.get('/api/v1/security-frameworks/catalog'),
        api.get('/api/v1/security-frameworks/summary'),
        api.get('/api/v1/security-frameworks/policies'),
      ]);
      setFrameworks(c.data.frameworks || []);
      setSummary(s.data);
      setPolicies(p.data.policies || []);
    } catch (e: any) {
      setError(e?.response?.data?.detail || e?.message || 'Load failed');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openControls = async (code: string) => {
    setSelectedFw(code);
    setTab('controls');
    setBusy(code);
    try {
      const res = await api.get(`/api/v1/security-frameworks/catalog/${code}/controls`);
      setControls(res.data.controls || []);
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Controls load failed');
    } finally {
      setBusy(null);
    }
  };

  const setStatus = async (controlId: string, status: string) => {
    setBusy(controlId);
    try {
      await api.put(`/api/v1/security-frameworks/controls/${controlId}/status`, { status });
      setControls((prev) => prev.map((c) => (c.id === controlId ? { ...c, status } : c)));
      const s = await api.get('/api/v1/security-frameworks/summary');
      setSummary(s.data);
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Update failed');
    } finally {
      setBusy(null);
    }
  };

  const createPolicy = async () => {
    if (!policyForm.title.trim()) return;
    setBusy('policy');
    try {
      await api.post('/api/v1/security-frameworks/policies', policyForm);
      setShowPolicy(false);
      setPolicyForm({ title: '', policy_type: 'internal', status: 'draft', summary: '', framework_codes: [] });
      const p = await api.get('/api/v1/security-frameworks/policies');
      setPolicies(p.data.policies || []);
      setTab('policies');
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Create failed');
    } finally {
      setBusy(null);
    }
  };

  return (
    <Layout>
      <div className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#E5E7EB] flex items-center gap-2">
              <BookOpen className="w-6 h-6 text-[#3B82F6]" />
              Frameworks & Policies
            </h1>
            <p className="text-sm text-[#94A3B8] mt-1">
              Information security standards, control assessment, policy library
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={load} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg border border-[#1F2937] text-[#E5E7EB]">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            <button
              onClick={() => setShowPolicy(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg bg-[#3B82F6] text-white"
            >
              <Plus className="w-3.5 h-3.5" /> New policy
            </button>
          </div>
        </div>

        {/* Summary */}
        {summary && (
          <div className="grid grid-cols-2 md:grid-cols-5 gap-2">
            {[
              { label: 'Policies', v: summary.policies_count },
              { label: 'Assessed', v: summary.assessed_controls },
              { label: 'Pass', v: summary.control_status_counts?.pass },
              { label: 'Fail', v: summary.control_status_counts?.fail },
              { label: 'Partial', v: summary.control_status_counts?.partial },
            ].map((x) => (
              <div key={x.label} className="rounded-lg border border-[#1F2937] bg-[#111827] p-3">
                <p className="text-[10px] text-[#94A3B8]">{x.label}</p>
                <p className="text-xl font-bold text-[#E5E7EB] tabular-nums">{x.v ?? 0}</p>
              </div>
            ))}
          </div>
        )}

        <div className="flex gap-2 text-xs">
          {(['frameworks', 'controls', 'policies'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-lg border capitalize ${
                tab === t ? 'border-[#3B82F6] bg-[#3B82F6]/15 text-[#E5E7EB]' : 'border-[#1F2937] text-[#94A3B8]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {error && (
          <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">{error}</div>
        )}

        {loading ? (
          <div className="flex justify-center py-16 text-[#94A3B8] gap-2">
            <Loader2 className="w-5 h-5 animate-spin" /> Loading…
          </div>
        ) : tab === 'frameworks' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {frameworks.map((f) => (
              <button
                key={f.id}
                onClick={() => openControls(f.code)}
                className="text-left rounded-xl border border-[#1F2937] bg-[#111827] p-4 hover:border-[#3B82F6]/50 transition-colors"
              >
                <div className="flex items-start gap-2">
                  <Shield className="w-5 h-5 text-[#3B82F6] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="text-[#E5E7EB] font-medium text-sm">{f.name}</h3>
                    <p className="text-[10px] text-[#64748B] mt-0.5">
                      {f.code} · v{f.version} · {f.control_count || 0} controls
                    </p>
                    <p className="text-xs text-[#94A3B8] mt-2 line-clamp-2">{f.description}</p>
                  </div>
                </div>
              </button>
            ))}
          </div>
        ) : tab === 'controls' ? (
          <div className="space-y-3">
            <p className="text-xs text-[#94A3B8]">
              Framework: <span className="text-[#E5E7EB] font-medium">{selectedFw || '—'}</span>
              {!selectedFw && ' — pick a framework first'}
            </p>
            {controls.map((c) => {
              const Icon = statusIcon[c.status] || HelpCircle;
              return (
                <div key={c.id} className="rounded-xl border border-[#1F2937] bg-[#111827] p-4 flex flex-wrap gap-3 items-start justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <Icon className={`w-4 h-4 ${statusColor[c.status]}`} />
                      <span className="text-xs font-mono text-[#60A5FA]">{c.control_code}</span>
                      <span className="text-sm text-[#E5E7EB] font-medium">{c.title}</span>
                    </div>
                    <p className="text-[10px] text-[#64748B] mt-1">
                      Impact: {c.architecture_impact || '—'}
                      {c.evidence_hooks?.length ? ` · hooks: ${c.evidence_hooks.join(', ')}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {(['pass', 'partial', 'fail', 'unknown', 'na'] as const).map((s) => (
                      <button
                        key={s}
                        disabled={busy === c.id}
                        onClick={() => setStatus(c.id, s)}
                        className={`text-[10px] px-2 py-1 rounded border capitalize ${
                          c.status === s
                            ? 'border-[#3B82F6] text-[#E5E7EB] bg-[#3B82F6]/15'
                            : 'border-[#1F2937] text-[#94A3B8]'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="space-y-3">
            {policies.length === 0 ? (
              <p className="text-sm text-[#64748B] text-center py-12">No policies yet</p>
            ) : (
              policies.map((p) => (
                <div key={p.id} className="rounded-xl border border-[#1F2937] bg-[#111827] p-4">
                  <div className="flex items-start gap-2">
                    <FileText className="w-4 h-4 text-[#94A3B8] mt-0.5" />
                    <div>
                      <h3 className="text-sm text-[#E5E7EB] font-medium">{p.title}</h3>
                      <p className="text-[10px] text-[#64748B] mt-0.5">
                        {p.policy_type} · {p.status} · v{p.version}
                        {p.framework_codes?.length ? ` · ${p.framework_codes.join(', ')}` : ''}
                      </p>
                      {p.summary && <p className="text-xs text-[#94A3B8] mt-2">{p.summary}</p>}
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {showPolicy && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
            <div className="w-full max-w-md rounded-xl border border-[#1F2937] bg-[#0F172A] p-5 space-y-3">
              <h3 className="text-lg font-semibold text-[#E5E7EB]">New policy</h3>
              <input
                className="w-full rounded-lg bg-[#111827] border border-[#1F2937] px-3 py-2 text-sm text-[#E5E7EB]"
                placeholder="Title"
                value={policyForm.title}
                onChange={(e) => setPolicyForm({ ...policyForm, title: e.target.value })}
              />
              <select
                className="w-full rounded-lg bg-[#111827] border border-[#1F2937] px-3 py-2 text-sm text-[#E5E7EB]"
                value={policyForm.policy_type}
                onChange={(e) => setPolicyForm({ ...policyForm, policy_type: e.target.value })}
              >
                <option value="internal">Internal</option>
                <option value="acceptable_use">Acceptable use</option>
                <option value="access_control">Access control</option>
                <option value="incident">Incident response</option>
                <option value="password">Password / auth</option>
              </select>
              <textarea
                className="w-full rounded-lg bg-[#111827] border border-[#1F2937] px-3 py-2 text-sm text-[#E5E7EB]"
                rows={3}
                placeholder="Summary"
                value={policyForm.summary}
                onChange={(e) => setPolicyForm({ ...policyForm, summary: e.target.value })}
              />
              <div className="flex justify-end gap-2">
                <button onClick={() => setShowPolicy(false)} className="px-3 py-1.5 text-sm border border-[#1F2937] rounded-lg text-[#E5E7EB]">
                  Cancel
                </button>
                <button onClick={createPolicy} disabled={busy === 'policy'} className="px-3 py-1.5 text-sm rounded-lg bg-[#3B82F6] text-white">
                  Create
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
