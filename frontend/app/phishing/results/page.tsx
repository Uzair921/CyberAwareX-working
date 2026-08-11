'use client';

import { useEffect, useMemo, useState } from 'react';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import {
  BarChart3, Loader2, Mail, MousePointerClick, Eye, Flag, RefreshCw, Search,
} from 'lucide-react';
import Link from 'next/link';

type CampaignRow = {
  id: string;
  name: string;
  status: string;
  sent_count: number;
  opened_count: number;
  clicked_count: number;
  reported_count: number;
  open_rate: number;
  click_rate: number;
  report_rate: number;
};

export default function ResultsPage() {
  const [summary, setSummary] = useState({
    campaigns: 0,
    sent: 0,
    opened: 0,
    clicked: 0,
    reported: 0,
  });
  const [rows, setRows] = useState<CampaignRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('all');

  const load = async () => {
    setLoading(true);
    try {
      const res = await api.get('/api/v1/campaigns/results/overview');
      setSummary(res.data.summary || {});
      setRows(res.data.campaigns || []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    let list = rows;
    if (status !== 'all') list = list.filter((c) => c.status === status);
    if (q.trim()) {
      const s = q.toLowerCase();
      list = list.filter((c) => c.name?.toLowerCase().includes(s));
    }
    return list;
  }, [rows, q, status]);

  return (
    <Layout>
      <div className="p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-[#E5E7EB]">Campaign Results</h1>
            <p className="text-[#94A3B8] mt-1 text-sm">Analytics · filters · rates</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={load}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg border border-[#1F2937] text-[#E5E7EB]"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Refresh
            </button>
            <Link
              href="/phishing/campaigns"
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs rounded-lg bg-[#3B82F6] text-white"
            >
              Manage campaigns
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-20 text-[#94A3B8] gap-2">
            <Loader2 className="w-5 h-5 animate-spin" /> Loading…
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
              {[
                { label: 'Campaigns', value: summary.campaigns, icon: BarChart3, color: 'text-[#60A5FA]' },
                { label: 'Sent', value: summary.sent, icon: Mail, color: 'text-[#A78BFA]' },
                { label: 'Opened', value: summary.opened, icon: Eye, color: 'text-[#22C55E]' },
                { label: 'Clicked', value: summary.clicked, icon: MousePointerClick, color: 'text-[#F97316]' },
                { label: 'Reported', value: summary.reported, icon: Flag, color: 'text-[#EF4444]' },
              ].map((x) => (
                <div key={x.label} className="rounded-xl border border-[#1F2937] bg-[#111827] p-4">
                  <x.icon className={`w-4 h-4 ${x.color} mb-2`} />
                  <p className="text-2xl font-bold text-[#E5E7EB] tabular-nums">{x.value ?? 0}</p>
                  <p className="text-[10px] text-[#94A3B8]">{x.label}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2">
              <div className="relative flex-1 min-w-[180px] max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#64748B]" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search campaign…"
                  className="w-full pl-9 pr-3 py-2 text-sm rounded-lg bg-[#111827] border border-[#1F2937] text-[#E5E7EB]"
                />
              </div>
              {['all', 'in_progress', 'completed', 'scheduled', 'draft'].map((s) => (
                <button
                  key={s}
                  onClick={() => setStatus(s)}
                  className={`text-xs px-2.5 py-1.5 rounded-md border capitalize ${
                    status === s
                      ? 'border-[#3B82F6] text-[#E5E7EB]'
                      : 'border-[#1F2937] text-[#94A3B8]'
                  }`}
                >
                  {s.replace('_', ' ')}
                </button>
              ))}
            </div>

            <div className="rounded-xl border border-[#1F2937] bg-[#111827] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-[10px] uppercase tracking-wider text-[#94A3B8] border-b border-[#1F2937] bg-[#0F172A]">
                      <th className="text-left px-4 py-3">Campaign</th>
                      <th className="text-left px-4 py-3">Status</th>
                      <th className="text-right px-4 py-3">Sent</th>
                      <th className="text-right px-4 py-3">Opened</th>
                      <th className="text-right px-4 py-3">Clicked</th>
                      <th className="text-right px-4 py-3">Reported</th>
                      <th className="text-right px-4 py-3">Open %</th>
                      <th className="text-right px-4 py-3">Click %</th>
                      <th className="text-right px-4 py-3">Report %</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((c) => (
                      <tr
                        key={c.id}
                        className="border-b border-[#1F2937] last:border-0 hover:bg-[#0F172A]/50"
                      >
                        <td className="px-4 py-3 text-[#E5E7EB] font-medium">{c.name}</td>
                        <td className="px-4 py-3 text-[#94A3B8] capitalize">
                          {c.status.replace('_', ' ')}
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">{c.sent_count}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{c.opened_count}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{c.clicked_count}</td>
                        <td className="px-4 py-3 text-right tabular-nums">{c.reported_count}</td>
                        <td className="px-4 py-3 text-right tabular-nums text-[#22C55E]">
                          {c.open_rate}%
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-[#F97316]">
                          {c.click_rate}%
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums text-[#60A5FA]">
                          {c.report_rate}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!filtered.length && (
                <p className="text-center text-sm text-[#64748B] py-10">No matching campaigns</p>
              )}
            </div>
          </>
        )}
      </div>
    </Layout>
  );
}
