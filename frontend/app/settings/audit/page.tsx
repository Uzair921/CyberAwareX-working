'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import {
  ArrowLeft, Loader2, RefreshCw, Download, ScrollText, Save, Settings2,
} from 'lucide-react';

type Ev = {
  id: string;
  action: string;
  category: string;
  severity: string;
  status: string;
  actor_email?: string;
  actor_role?: string;
  message?: string;
  ip_address?: string;
  resource_type?: string;
  resource_id?: string;
  created_at?: string;
};

const SEV_COLOR: Record<string, string> = {
  critical: 'bg-red-500/20 text-red-300',
  high: 'bg-orange-500/20 text-orange-300',
  medium: 'bg-amber-500/20 text-amber-300',
  low: 'bg-sky-500/20 text-sky-300',
  info: 'bg-slate-500/20 text-slate-300',
};

export default function AuditSettingsPage() {
  const [events, setEvents] = useState<Ev[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [tab, setTab] = useState<'events' | 'settings'>('events');

  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [severity, setSeverity] = useState('');
  const [days, setDays] = useState(7);

  const [settings, setSettings] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [emailConfigs, setEmailConfigs] = useState<any[]>([]);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params: any = { days, limit: 100 };
      if (q) params.q = q;
      if (category) params.category = category;
      if (severity) params.severity = severity;
      const [ev, sm] = await Promise.all([
        api.get('/api/v1/audit/events', { params }),
        api.get('/api/v1/audit/summary', { params: { days } }),
      ]);
      setEvents(ev.data.events || []);
      setTotal(ev.data.total || 0);
      setSummary(sm.data);
    } catch (e: any) {
      setError(e?.response?.data?.detail || e?.message || 'Load failed');
    } finally {
      setLoading(false);
    }
  }, [q, category, severity, days]);

  const loadSettings = useCallback(async () => {
    try {
      const [s, c] = await Promise.all([
        api.get('/api/v1/audit/settings'),
        api.get('/api/v1/email-config/').catch(() => ({ data: { configs: [] } })),
      ]);
      setSettings(s.data);
      setEmailConfigs(c.data?.configs || []);
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Settings load failed');
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  useEffect(() => {
    if (tab === 'settings') loadSettings();
  }, [tab, loadSettings]);

  const exportFile = async (format: 'csv' | 'json') => {
    try {
      const res = await api.get('/api/v1/audit/eventsexport', {
        params: { format, days, category: category || undefined, severity: severity || undefined },
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `audit-${days}d.${format}`;
      a.click();
      window.URL.revokeObjectURL(url);
      setMsg(`Exported ${format.toUpperCase()}`);
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Export failed');
    }
  };

  const saveSettings = async () => {
    setSaving(true);
    setError('');
    try {
      const res = await api.put('/api/v1/audit/settings', settings);
      setSettings(res.data);
      setMsg('Settings saved');
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const highCrit =
    (summary?.by_severity?.high || 0) + (summary?.by_severity?.critical || 0);

  return (
    <Layout>
      <div className="p-6 max-w-6xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href="/settings" className="text-xs text-[#94A3B8] flex items-center gap-1 mb-1 hover:text-white">
              <ArrowLeft className="w-3 h-3" /> Settings
            </Link>
            <h1 className="text-2xl font-bold text-[#E5E7EB] flex items-center gap-2">
              <ScrollText className="w-6 h-6 text-[#f97316]" /> Audit & Logs
            </h1>
            <p className="text-sm text-[#94A3B8] mt-1">
              Security events across the platform · export · syslog · email alerts
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => loadEvents()} className="px-3 py-2 text-xs rounded-lg border border-[#1F2937] text-[#E5E7EB] inline-flex items-center gap-1">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            <button onClick={() => exportFile('csv')} className="px-3 py-2 text-xs rounded-lg border border-[#1F2937] text-[#E5E7EB] inline-flex items-center gap-1">
              <Download className="w-3.5 h-3.5" /> CSV
            </button>
            <button onClick={() => exportFile('json')} className="px-3 py-2 text-xs rounded-lg border border-[#1F2937] text-[#E5E7EB] inline-flex items-center gap-1">
              <Download className="w-3.5 h-3.5" /> JSON
            </button>
          </div>
        </div>

        {error && <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">{error}</div>}
        {msg && !error && <div className="text-sm text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">{msg}</div>}

        {/* tabs */}
        <div className="flex gap-2 border-b border-[#1F2937] pb-2">
          <button onClick={() => setTab('events')} className={`px-3 py-1.5 text-sm rounded-lg ${tab === 'events' ? 'bg-[#1e293b] text-[#3b82f6]' : 'text-[#94A3B8]'}`}>
            Events
          </button>
          <button onClick={() => setTab('settings')} className={`px-3 py-1.5 text-sm rounded-lg inline-flex items-center gap-1 ${tab === 'settings' ? 'bg-[#1e293b] text-[#3b82f6]' : 'text-[#94A3B8]'}`}>
            <Settings2 className="w-3.5 h-3.5" /> Forwarding & retention
          </button>
        </div>

        {tab === 'events' && (
          <>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-4">
                <p className="text-[10px] text-[#64748B] uppercase">Events ({days}d)</p>
                <p className="text-2xl font-semibold text-[#E5E7EB]">{summary?.total ?? '—'}</p>
              </div>
              <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-4">
                <p className="text-[10px] text-[#64748B] uppercase">Failures</p>
                <p className="text-2xl font-semibold text-red-300">{summary?.failures ?? '—'}</p>
              </div>
              <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-4">
                <p className="text-[10px] text-[#64748B] uppercase">High + Critical</p>
                <p className="text-2xl font-semibold text-orange-300">{highCrit}</p>
              </div>
              <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-4">
                <p className="text-[10px] text-[#64748B] uppercase">Listed</p>
                <p className="text-2xl font-semibold text-[#E5E7EB]">{total}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 items-end">
              <div>
                <label className="text-[10px] text-[#94A3B8]">Search</label>
                <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="actor, action…"
                  className="block mt-0.5 rounded-lg bg-[#0F172A] border border-[#1F2937] px-3 py-1.5 text-sm text-[#E5E7EB] min-w-[160px]" />
              </div>
              <div>
                <label className="text-[10px] text-[#94A3B8]">Category</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)}
                  className="block mt-0.5 rounded-lg bg-[#0F172A] border border-[#1F2937] px-3 py-1.5 text-sm text-[#E5E7EB]">
                  <option value="">All</option>
                  <option value="auth">auth</option>
                  <option value="campaign">campaign</option>
                  <option value="security">security</option>
                  <option value="admin">admin</option>
                  <option value="asset">asset</option>
                  <option value="system">system</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] text-[#94A3B8]">Severity</label>
                <select value={severity} onChange={(e) => setSeverity(e.target.value)}
                  className="block mt-0.5 rounded-lg bg-[#0F172A] border border-[#1F2937] px-3 py-1.5 text-sm text-[#E5E7EB]">
                  <option value="">All</option>
                  <option value="info">info</option>
                  <option value="low">low</option>
                  <option value="medium">medium</option>
                  <option value="high">high</option>
                  <option value="critical">critical</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] text-[#94A3B8]">Days</label>
                <select value={days} onChange={(e) => setDays(parseInt(e.target.value))}
                  className="block mt-0.5 rounded-lg bg-[#0F172A] border border-[#1F2937] px-3 py-1.5 text-sm text-[#E5E7EB]">
                  {[1, 7, 14, 30, 90].map((d) => <option key={d} value={d}>{d}d</option>)}
                </select>
              </div>
              <button onClick={loadEvents} className="px-3 py-1.5 text-xs rounded-lg bg-[#3B82F6] text-white">Apply</button>
            </div>

            <div className="rounded-xl border border-[#1F2937] overflow-hidden">
              {loading ? (
                <div className="flex justify-center py-16 text-[#94A3B8] gap-2">
                  <Loader2 className="w-5 h-5 animate-spin" /> Loading…
                </div>
              ) : events.length === 0 ? (
                <p className="text-center py-12 text-[#64748B] text-sm">No events in this range. Login / launch campaign to generate logs.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-[#0F172A] text-[#94A3B8] text-xs">
                      <tr>
                        <th className="text-left px-3 py-2">Time</th>
                        <th className="text-left px-3 py-2">Severity</th>
                        <th className="text-left px-3 py-2">Action</th>
                        <th className="text-left px-3 py-2">Actor</th>
                        <th className="text-left px-3 py-2">IP</th>
                        <th className="text-left px-3 py-2">Status</th>
                        <th className="text-left px-3 py-2">Message</th>
                      </tr>
                    </thead>
                    <tbody>
                      {events.map((e) => (
                        <tr key={e.id} className="border-t border-[#1F2937] text-[#E5E7EB]">
                          <td className="px-3 py-2 text-xs text-[#94A3B8] whitespace-nowrap">
                            {e.created_at ? new Date(e.created_at).toLocaleString() : '—'}
                          </td>
                          <td className="px-3 py-2">
                            <span className={`text-[10px] px-1.5 py-0.5 rounded ${SEV_COLOR[e.severity] || SEV_COLOR.info}`}>
                              {e.severity}
                            </span>
                          </td>
                          <td className="px-3 py-2 font-mono text-xs">{e.action}</td>
                          <td className="px-3 py-2 text-xs">{e.actor_email || '—'}</td>
                          <td className="px-3 py-2 text-xs font-mono">{e.ip_address || '—'}</td>
                          <td className="px-3 py-2 text-xs">{e.status}</td>
                          <td className="px-3 py-2 text-xs text-[#94A3B8] max-w-[220px] truncate" title={e.message}>{e.message || '—'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        )}

        {tab === 'settings' && settings && (
          <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-5 space-y-4 max-w-xl">
            <div>
              <label className="text-[10px] text-[#94A3B8]">Retention (days)</label>
              <input type="number" value={settings.retention_days ?? 90}
                onChange={(e) => setSettings({ ...settings, retention_days: parseInt(e.target.value) || 90 })}
                className="w-full mt-0.5 rounded-lg bg-[#0F172A] border border-[#1F2937] px-3 py-2 text-sm text-[#E5E7EB]" />
            </div>
            <label className="flex items-center gap-2 text-sm text-[#E5E7EB]">
              <input type="checkbox" checked={!!settings.export_enabled}
                onChange={(e) => setSettings({ ...settings, export_enabled: e.target.checked })} />
              Allow export (CSV/JSON)
            </label>

            <hr className="border-[#1F2937]" />
            <h3 className="text-sm font-medium text-[#E5E7EB]">Syslog → SIEM / EDR</h3>
            <label className="flex items-center gap-2 text-sm text-[#E5E7EB]">
              <input type="checkbox" checked={!!settings.syslog_enabled}
                onChange={(e) => setSettings({ ...settings, syslog_enabled: e.target.checked })} />
              Enable syslog forward
            </label>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="text-[10px] text-[#94A3B8]">Host</label>
                <input value={settings.syslog_host || ''}
                  onChange={(e) => setSettings({ ...settings, syslog_host: e.target.value })}
                  placeholder="siem.company.local"
                  className="w-full mt-0.5 rounded-lg bg-[#0F172A] border border-[#1F2937] px-3 py-2 text-sm text-[#E5E7EB]" />
              </div>
              <div>
                <label className="text-[10px] text-[#94A3B8]">Port</label>
                <input type="number" value={settings.syslog_port ?? 514}
                  onChange={(e) => setSettings({ ...settings, syslog_port: parseInt(e.target.value) || 514 })}
                  className="w-full mt-0.5 rounded-lg bg-[#0F172A] border border-[#1F2937] px-3 py-2 text-sm text-[#E5E7EB]" />
              </div>
              <div>
                <label className="text-[10px] text-[#94A3B8]">Protocol</label>
                <select value={settings.syslog_protocol || 'udp'}
                  onChange={(e) => setSettings({ ...settings, syslog_protocol: e.target.value })}
                  className="w-full mt-0.5 rounded-lg bg-[#0F172A] border border-[#1F2937] px-3 py-2 text-sm text-[#E5E7EB]">
                  <option value="udp">UDP</option>
                  <option value="tcp">TCP</option>
                </select>
              </div>
              <div>
                <label className="text-[10px] text-[#94A3B8]">Facility</label>
                <select value={settings.syslog_facility || 'auth'}
                  onChange={(e) => setSettings({ ...settings, syslog_facility: e.target.value })}
                  className="w-full mt-0.5 rounded-lg bg-[#0F172A] border border-[#1F2937] px-3 py-2 text-sm text-[#E5E7EB]">
                  <option value="auth">auth</option>
                  <option value="local0">local0</option>
                  <option value="user">user</option>
                </select>
              </div>
            </div>

            <hr className="border-[#1F2937]" />
            <h3 className="text-sm font-medium text-[#E5E7EB]">Email alerts</h3>
            <label className="flex items-center gap-2 text-sm text-[#E5E7EB]">
              <input type="checkbox" checked={!!settings.email_enabled}
                onChange={(e) => setSettings({ ...settings, email_enabled: e.target.checked })} />
              Email on high/critical (or chosen min severity)
            </label>
            <div>
              <label className="text-[10px] text-[#94A3B8]">Min severity</label>
              <select value={settings.email_min_severity || 'high'}
                onChange={(e) => setSettings({ ...settings, email_min_severity: e.target.value })}
                className="w-full mt-0.5 rounded-lg bg-[#0F172A] border border-[#1F2937] px-3 py-2 text-sm text-[#E5E7EB]">
                <option value="medium">medium+</option>
                <option value="high">high+</option>
                <option value="critical">critical only</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] text-[#94A3B8]">SMTP profile</label>
              <select value={settings.email_config_id || ''}
                onChange={(e) => setSettings({ ...settings, email_config_id: e.target.value || null })}
                className="w-full mt-0.5 rounded-lg bg-[#0F172A] border border-[#1F2937] px-3 py-2 text-sm text-[#E5E7EB]">
                <option value="">Default / first</option>
                {emailConfigs.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({c.from_email})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] text-[#94A3B8]">Notify emails (comma-separated)</label>
              <input value={settings.email_to || ''}
                onChange={(e) => setSettings({ ...settings, email_to: e.target.value })}
                placeholder="soc@company.com, ciso@company.com"
                className="w-full mt-0.5 rounded-lg bg-[#0F172A] border border-[#1F2937] px-3 py-2 text-sm text-[#E5E7EB]" />
            </div>

            <button onClick={saveSettings} disabled={saving}
              className="px-4 py-2 text-sm rounded-lg bg-[#3B82F6] text-white inline-flex items-center gap-2 disabled:opacity-60">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              Save settings
            </button>
          </div>
        )}

        {tab === 'settings' && !settings && (
          <div className="flex justify-center py-12 text-[#94A3B8]"><Loader2 className="w-5 h-5 animate-spin" /></div>
        )}
      </div>
    </Layout>
  );
}
