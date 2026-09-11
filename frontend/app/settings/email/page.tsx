'use client';

import { useCallback, useEffect, useState } from 'react';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import {
  Mail, Plus, Loader2, RefreshCw, Trash2, Send, Star, CheckCircle2, XCircle, ArrowLeft,
} from 'lucide-react';
import Link from 'next/link';

type Cfg = {
  id: string;
  name: string;
  from_name: string;
  from_email: string;
  reply_to?: string;
  smtp_host: string;
  smtp_port: number;
  smtp_username?: string;
  has_password?: boolean;
  use_tls: boolean;
  use_ssl: boolean;
  is_default: boolean;
  is_active: boolean;
  last_test_status?: string;
  last_test_message?: string;
};

const emptyForm = {
  name: '',
  from_name: '',
  from_email: '',
  reply_to: '',
  smtp_host: '',
  smtp_port: 587,
  smtp_username: '',
  smtp_password: '',
  use_tls: true,
  use_ssl: false,
  is_default: false,
  is_active: true,
};

export default function EmailSettingsPage() {
  const [configs, setConfigs] = useState<Cfg[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [msg, setMsg] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [busy, setBusy] = useState(false);
  const [testTo, setTestTo] = useState('');
  const [testId, setTestId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.get('/api/v1/email-config/');
      setConfigs(res.data.configs || []);
    } catch (e: any) {
      setError(e?.response?.data?.detail || e?.message || 'Load failed');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditId(null);
    setForm({ ...emptyForm });
    setShowForm(true);
  };

  const openEdit = (c: Cfg) => {
    setEditId(c.id);
    setForm({
      name: c.name,
      from_name: c.from_name,
      from_email: c.from_email,
      reply_to: c.reply_to || '',
      smtp_host: c.smtp_host,
      smtp_port: c.smtp_port,
      smtp_username: c.smtp_username || '',
      smtp_password: '',
      use_tls: c.use_tls,
      use_ssl: c.use_ssl,
      is_default: c.is_default,
      is_active: c.is_active,
    });
    setShowForm(true);
  };

  const save = async () => {
    if (!form.name || !form.from_email || !form.smtp_host) {
      setError('Name, From email, SMTP host required');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const payload: any = { ...form };
      if (editId && !payload.smtp_password) delete payload.smtp_password;
      if (editId) {
        await api.put(`/api/v1/email-config/${editId}`, payload);
        setMsg('Updated');
      } else {
        await api.post('/api/v1/email-config/', payload);
        setMsg('Created');
      }
      setShowForm(false);
      await load();
    } catch (e: any) {
      setError(e?.response?.data?.detail || e?.message || 'Save failed');
    } finally {
      setBusy(false);
    }
  };

  const remove = async (id: string) => {
    if (!confirm('Delete this email configuration?')) return;
    try {
      await api.delete(`/api/v1/email-config/${id}`);
      await load();
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Delete failed');
    }
  };

  const sendTest = async (id: string) => {
    if (!testTo) {
      setError('Enter test recipient email');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await api.post(`/api/v1/email-config/${id}/test`, { to_email: testTo });
      setMsg(res.data.message || 'Test sent');
      await load();
    } catch (e: any) {
      setError(e?.response?.data?.detail || e?.message || 'Test failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout>
      <div className="p-6 max-w-5xl mx-auto space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link href="/settings" className="text-xs text-[#94A3B8] flex items-center gap-1 mb-1 hover:text-white">
              <ArrowLeft className="w-3 h-3" /> Settings
            </Link>
            <h1 className="text-2xl font-bold text-[#E5E7EB] flex items-center gap-2">
              <Mail className="w-6 h-6 text-[#A78BFA]" /> Email configuration
            </h1>
            <p className="text-sm text-[#94A3B8] mt-1">
              SMTP senders for phishing campaigns, alerts, and system mail. Multiple profiles supported.
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={load} className="px-3 py-2 text-xs rounded-lg border border-[#1F2937] text-[#E5E7EB] inline-flex items-center gap-1">
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            <button onClick={openCreate} className="px-3 py-2 text-xs rounded-lg bg-[#3B82F6] text-white inline-flex items-center gap-1">
              <Plus className="w-3.5 h-3.5" /> Add sender
            </button>
          </div>
        </div>

        {error && <div className="text-sm text-red-400 bg-red-500/10 border border-red-500/30 rounded-lg px-3 py-2">{error}</div>}
        {msg && !error && <div className="text-sm text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 rounded-lg px-3 py-2">{msg}</div>}

        {loading ? (
          <div className="flex justify-center py-16 text-[#94A3B8] gap-2">
            <Loader2 className="w-5 h-5 animate-spin" /> Loading…
          </div>
        ) : configs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#1F2937] p-12 text-center text-[#64748B]">
            No email configurations yet. Add SMTP (Gmail, Office365, SendGrid SMTP, corporate relay…).
          </div>
        ) : (
          <div className="space-y-3">
            {configs.map((c) => (
              <div key={c.id} className="rounded-xl border border-[#1F2937] bg-[#111827] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-[#E5E7EB] font-medium">{c.name}</h3>
                      {c.is_default && (
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 inline-flex items-center gap-0.5">
                          <Star className="w-3 h-3" /> Default
                        </span>
                      )}
                      {!c.is_active && <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-500/20 text-slate-400">Inactive</span>}
                      {c.last_test_status === 'ok' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                      {c.last_test_status === 'failed' && <XCircle className="w-4 h-4 text-red-400" />}
                    </div>
                    <p className="text-xs text-[#94A3B8] mt-1">
                      From: {c.from_name} &lt;{c.from_email}&gt;
                      {c.reply_to ? ` · Reply-To: ${c.reply_to}` : ''}
                    </p>
                    <p className="text-[11px] text-[#64748B] mt-0.5 font-mono">
                      {c.smtp_host}:{c.smtp_port} · {c.use_ssl ? 'SSL' : c.use_tls ? 'STARTTLS' : 'plain'}
                      {c.smtp_username ? ` · user ${c.smtp_username}` : ''}
                    </p>
                    {c.last_test_message && (
                      <p className="text-[10px] text-[#64748B] mt-1">Last test: {c.last_test_message}</p>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => openEdit(c)} className="text-xs px-2.5 py-1.5 rounded border border-[#1F2937] text-[#E5E7EB]">Edit</button>
                    <button onClick={() => { setTestId(c.id); setTestTo(''); }} className="text-xs px-2.5 py-1.5 rounded border border-[#1F2937] text-[#E5E7EB] inline-flex items-center gap-1">
                      <Send className="w-3 h-3" /> Test
                    </button>
                    <button onClick={() => remove(c.id)} className="text-xs px-2.5 py-1.5 rounded border border-red-500/40 text-red-400">
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
                {testId === c.id && (
                  <div className="mt-3 flex flex-wrap gap-2 items-center border-t border-[#1F2937] pt-3">
                    <input
                      className="flex-1 min-w-[200px] rounded-lg bg-[#0F172A] border border-[#1F2937] px-3 py-1.5 text-sm text-[#E5E7EB]"
                      placeholder="recipient@example.com"
                      value={testTo}
                      onChange={(e) => setTestTo(e.target.value)}
                    />
                    <button disabled={busy} onClick={() => sendTest(c.id)} className="px-3 py-1.5 text-xs rounded-lg bg-[#3B82F6] text-white">
                      {busy ? 'Sending…' : 'Send test'}
                    </button>
                    <button onClick={() => setTestId(null)} className="text-xs text-[#94A3B8]">Cancel</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        {showForm && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60">
            <div className="w-full max-w-lg rounded-xl border border-[#1F2937] bg-[#0F172A] p-5 space-y-3 max-h-[90vh] overflow-y-auto">
              <h3 className="text-lg font-semibold text-[#E5E7EB]">{editId ? 'Edit' : 'Add'} email config</h3>
              {[
                ['name', 'Display name', 'Corporate SMTP'],
                ['from_name', 'From name', 'InfoSec Team'],
                ['from_email', 'From email', 'security@company.com'],
                ['reply_to', 'Reply-To (optional)', 'noreply@company.com'],
                ['smtp_host', 'SMTP host', 'smtp.gmail.com'],
                ['smtp_username', 'SMTP username', ''],
              ].map(([key, label, ph]) => (
                <div key={key}>
                  <label className="text-[10px] text-[#94A3B8]">{label}</label>
                  <input
                    className="w-full mt-0.5 rounded-lg bg-[#111827] border border-[#1F2937] px-3 py-2 text-sm text-[#E5E7EB]"
                    placeholder={ph}
                    value={(form as any)[key]}
                    onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                  />
                </div>
              ))}
              <div>
                <label className="text-[10px] text-[#94A3B8]">SMTP password {editId ? '(leave blank to keep)' : ''}</label>
                <input
                  type="password"
                  className="w-full mt-0.5 rounded-lg bg-[#111827] border border-[#1F2937] px-3 py-2 text-sm text-[#E5E7EB]"
                  value={form.smtp_password}
                  onChange={(e) => setForm({ ...form, smtp_password: e.target.value })}
                />
              </div>
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="text-[10px] text-[#94A3B8]">Port</label>
                  <input
                    type="number"
                    className="w-full mt-0.5 rounded-lg bg-[#111827] border border-[#1F2937] px-3 py-2 text-sm text-[#E5E7EB]"
                    value={form.smtp_port}
                    onChange={(e) => setForm({ ...form, smtp_port: parseInt(e.target.value) || 587 })}
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-4 text-xs text-[#E5E7EB]">
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={form.use_tls} onChange={(e) => setForm({ ...form, use_tls: e.target.checked, use_ssl: e.target.checked ? false : form.use_ssl })} /> STARTTLS
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={form.use_ssl} onChange={(e) => setForm({ ...form, use_ssl: e.target.checked, use_tls: e.target.checked ? false : form.use_tls })} /> SSL
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={form.is_default} onChange={(e) => setForm({ ...form, is_default: e.target.checked })} /> Default for campaigns
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Active
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button onClick={() => setShowForm(false)} className="px-3 py-1.5 text-sm border border-[#1F2937] rounded-lg text-[#E5E7EB]">Cancel</button>
                <button onClick={save} disabled={busy} className="px-3 py-1.5 text-sm rounded-lg bg-[#3B82F6] text-white">
                  {busy ? 'Saving…' : 'Save'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
