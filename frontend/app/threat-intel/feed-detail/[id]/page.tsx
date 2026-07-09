'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import {
  ArrowLeft, ExternalLink, Clock, Shield, Target, FileText,
  Network, AlertTriangle, Globe, Hash, Mail, Link2,
  CheckCircle, AlertCircle, Info, Layers, BookOpen,
  TrendingUp, Zap, Eye, Flag, Tag, Users, Calendar,
  BarChart2, Lock, Search, Download, Cpu, RefreshCw
} from 'lucide-react';
import toast from 'react-hot-toast';

// ──────────────────────────────────────────────────────────
// HELPERS
// ──────────────────────────────────────────────────────────
const SEV: Record<string, string> = {
  critical: 'bg-red-500/15 text-red-400 border-red-500/30',
  high:     'bg-orange-500/15 text-orange-400 border-orange-500/30',
  medium:   'bg-yellow-500/15 text-yellow-400 border-yellow-500/30',
  low:      'bg-blue-500/15 text-blue-400 border-blue-500/30',
  unknown:  'bg-gray-500/15 text-gray-400 border-gray-500/30',
};
const CONF: Record<string, string> = {
  high:   'bg-green-500/15 text-green-400 border-green-500/30',
  medium: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30',
  low:    'bg-red-500/15 text-red-400 border-red-500/30',
};

function Badge({ label, variant = 'default', icon: Icon }: { label: string; variant?: string; icon?: any }) {
  const cls = SEV[variant] || CONF[variant] || 'bg-blue-500/15 text-blue-400 border-blue-500/30';
  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border flex items-center gap-1 ${cls}`}>
      {Icon && <Icon className="w-3 h-3" />}{label}
    </span>
  );
}

function Section({ title, icon: Icon, children, accent = 'blue' }:
  { title: string; icon: any; children: React.ReactNode; accent?: string }) {
  const accents: Record<string, string> = {
    blue: 'text-blue-400 bg-blue-500/10', red: 'text-red-400 bg-red-500/10',
    green: 'text-green-400 bg-green-500/10', purple: 'text-purple-400 bg-purple-500/10',
    orange: 'text-orange-400 bg-orange-500/10', cyan: 'text-cyan-400 bg-cyan-500/10',
    yellow: 'text-yellow-400 bg-yellow-500/10',
  };
  return (
    <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5">
      <div className="flex items-center gap-2.5 mb-4">
        <div className={`p-1.5 rounded-lg ${accents[accent]}`}><Icon className="w-4 h-4" /></div>
        <h3 className="text-white font-semibold">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function ScoreRing({ score, label }: { score: number; label: string }) {
  const color = score >= 70 ? '#ef4444' : score >= 40 ? '#f97316' : '#22c55e';
  const r = 28, circ = 2 * Math.PI * r;
  const offset = circ - (score / 100) * circ;
  return (
    <div className="flex flex-col items-center gap-1">
      <svg width="72" height="72" viewBox="0 0 72 72">
        <circle cx="36" cy="36" r={r} fill="none" stroke="#1e3a5f" strokeWidth="5" />
        <circle cx="36" cy="36" r={r} fill="none" stroke={color} strokeWidth="5"
          strokeDasharray={circ} strokeDashoffset={offset}
          strokeLinecap="round" transform="rotate(-90 36 36)" />
        <text x="36" y="40" textAnchor="middle" fontSize="14" fontWeight="bold" fill={color}>{score}</text>
      </svg>
      <span className="text-xs text-[#64748b]">{label}</span>
    </div>
  );
}

function IOCTable({ label, items, color, icon: Icon }:
  { label: string; items: string[]; color: string; icon: any }) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? items : items.slice(0, 6);
  if (!items.length) return null;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className={`flex items-center gap-1.5 text-sm font-semibold ${color}`}>
          <Icon className="w-3.5 h-3.5" />{label} <span className="font-normal text-[#475569]">({items.length})</span>
        </span>
        {items.length > 6 && (
          <button onClick={() => setExpanded(v => !v)} className="text-xs text-[#3b82f6] hover:text-[#60a5fa]">
            {expanded ? 'Show less' : `+${items.length - 6} more`}
          </button>
        )}
      </div>
      <div className="flex flex-wrap gap-1.5">
        {shown.map((item, i) => (
          <span key={i} className={`px-2 py-1 rounded-md border text-xs font-mono ${color.replace('text-', 'border-').replace('400', '500/20')} bg-[#0a1628]`}>
            {item.length > 50 ? item.slice(0, 50) + '…' : item}
          </span>
        ))}
      </div>
  </div>
  );
}

// ──────────────────────────────────────────────────────────
// MAIN PAGE
// ──────────────────────────────────────────────────────────

export default function FeedDetailPage() {
  const params = useParams();
  const router = useRouter();
  const feedId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [feed, setFeed] = useState<any>(null);
  const [analysis, setAnalysis] = useState<any>(null);
  const [summary, setSummary] = useState<any>(null);
  const [technical, setTechnical] = useState<any>(null);
  const [correlations, setCorrelations] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState('overview');

  const fetchAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [detailRes, summaryRes, techRes, corrRes] = await Promise.all([
        api.get(`/api/v1/feed-detail/${feedId}`),
        api.get(`/api/v1/feed-detail/${feedId}/summary`),
        api.get(`/api/v1/feed-detail/${feedId}/technical`),
        api.get(`/api/v1/feed-detail/${feedId}/correlate`),
      ]);
      setFeed(detailRes.data.feed);
      setAnalysis(detailRes.data.analysis || {});
      setSummary(summaryRes.data);
      setTechnical(techRes.data);
      setCorrelations(corrRes.data);
    } catch (e: any) {
      setError(e?.response?.data?.detail || 'Failed to load feed details');
      toast.error('Failed to load feed details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { if (feedId) fetchAll(); }, [feedId]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchAll();
    setRefreshing(false);
    toast.success('Feed refreshed');
  };

  if (loading) return (
    <div className="min-h-screen bg-[#080f1a] flex items-center justify-center">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-2 border-[#3b82f6] border-t-transparent rounded-full animate-spin" />
        <p className="text-[#64748b] text-sm">Analyzing feed intelligence…</p>
      </div>
    </div>
  );

  if (error || !feed) return (
    <div className="min-h-screen bg-[#080f1a] flex items-center justify-center">
      <div className="text-center space-y-4">
        <AlertCircle className="w-12 h-12 text-red-400 mx-auto" />
        <p className="text-red-400 font-semibold">{error || 'Feed not found'}</p>
        <button onClick={() => router.push('/threat-intel')}
          className="px-4 py-2 bg-[#1e293b] text-[#94a3b8] rounded-xl hover:text-white transition-colors text-sm">
          ← Back to Threat Intelligence
        </button>
      </div>
    </div>
  );

  const sev = analysis?.severity || 'unknown';
  const conf = analysis?.confidence || 'low';
  const iocs = technical?.iocs || { ips: [], domains: [], urls: [], hashes: [], cves: [], emails: [] };
  const totalIocs = Object.values(iocs).reduce((s: number, v: any) => s + (v?.length || 0), 0);
  const mitre = technical?.mitre_techniques || [];

  const TABS = [
    { id: 'overview',   label: 'Overview',        icon: Info },
    { id: 'iocs',       label: `IOCs (${totalIocs})`, icon: Target },
    { id: 'technical',  label: 'Technical',        icon: Cpu },
    { id: 'correlation',label: 'Correlations',     icon: Network },
  ];

  return (
    <div className="max-w-[1400px] mx-auto p-6 space-y-5">
      <div className="max-w-[1400px] mx-auto p-6 space-y-5">

        {/* ── Header ── */}
        <div className="flex items-center justify-between gap-4">
          <button onClick={() => router.push('/threat-intel')}
            className="flex items-center gap-2 text-[#64748b] hover:text-white transition-colors text-sm">
            <ArrowLeft className="w-4 h-4" /> Back
          </button>
          <div className="flex items-center gap-2">
            <button onClick={handleRefresh} disabled={refreshing}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1e293b] border border-[#334155] rounded-xl text-[#64748b] hover:text-white text-sm transition-all disabled:opacity-50">
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
            </button>
            {feed.link && (
              <a href={feed.link} target="_blank" rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-3 py-1.5 bg-[#3b82f6] hover:bg-[#2563eb] text-white rounded-xl text-sm transition-all">
                <ExternalLink className="w-3.5 h-3.5" /> Source
              </a>
            )}
          </div>
        </div>

        {/* ── Feed Hero Card ── */}
        <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-6">
          <div className="flex flex-col lg:flex-row lg:items-start gap-5">
            <div className="flex-1">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                <Badge label={sev.toUpperCase()} variant={sev} />
                <Badge label={`${conf.toUpperCase()} Confidence`} variant={conf} />
                <span className="px-2.5 py-1 rounded-full text-xs bg-blue-500/10 text-blue-400 border border-blue-500/20">
                  {feed.category === 'news' ? '📰 News' : feed.category === 'alerts' ? '🚨 Alert' : '🕵️ Intel'}
                </span>
                <span className="text-xs text-[#475569] flex items-center gap-1">
                  <Clock className="w-3 h-3" />{feed.published_date?.split('T')[0]}
                </span>
                <span className="text-xs text-[#475569]">🔎 {feed.source}</span>
                {summary?.read_time_minutes && (
                  <span className="text-xs text-[#475569]">📖 {summary.read_time_minutes} min read</span>
                )}
              </div>
              <h1 className="text-xl font-bold text-white leading-snug mb-3">{feed.title}</h1>
              {feed.summary && (
                <p className="text-[#94a3b8] text-sm leading-relaxed line-clamp-3"
                  dangerouslySetInnerHTML={{ __html: feed.summary.replace(/<[^>]*>/g, '') }} />
              )}
            </div>

            {/* Score rings */}
            <div className="flex gap-4 lg:flex-col lg:gap-3">
              <ScoreRing score={analysis?.threat_score || 0} label="Threat Score" />
              <div className="flex flex-col items-center gap-1">
                <div className={`text-2xl font-bold font-mono ${totalIocs > 10 ? 'text-red-400' : totalIocs > 0 ? 'text-yellow-400' : 'text-green-400'}`}>
                  {totalIocs}
                </div>
                <span className="text-xs text-[#64748b]">IOCs Found</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <div className={`text-2xl font-bold font-mono ${mitre.length > 3 ? 'text-red-400' : mitre.length > 0 ? 'text-orange-400' : 'text-[#64748b]'}`}>
                  {mitre.length}
                </div>
                <span className="text-xs text-[#64748b]">MITRE TTPs</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── Tabs ── */}
        <div className="flex gap-0.5 border-b border-[#1e3a5f]">
          {TABS.map(tab => (
            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium transition-all border-b-2 -mb-px ${activeTab === tab.id ? 'text-[#3b82f6] border-[#3b82f6]' : 'text-[#64748b] border-transparent hover:text-[#94a3b8]'}`}>
              <tab.icon className="w-4 h-4" />{tab.label}
            </button>
          ))}
        </div>

        {/* ══════════════════════════════════
            OVERVIEW TAB
        ══════════════════════════════════ */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Left: Summary + Key Points */}
            <div className="lg:col-span-2 space-y-5">
              <Section title="What Happened" icon={BookOpen} accent="blue">
                <div className="space-y-4">
                  <p className="text-[#94a3b8] text-sm leading-relaxed">
                    {summary?.what_happened || analysis?.summary || feed.summary || 'No summary available.'}
                  </p>
                  <div className="grid grid-cols-2 gap-3">
                    {[
                      { label: 'Attack Type', value: summary?.attack_type || 'Unknown', icon: Zap },
                      { label: 'When',        value: summary?.when || feed.published_date?.split('T')[0] || 'Unknown', icon: Calendar },
                      { label: 'Who Affected', value: (summary?.who_is_affected || 'Unknown').slice(0, 60), icon: Users },
                      { label: 'Severity',    value: sev.toUpperCase(), icon: AlertTriangle },
                    ].map(({ label, value, icon: I }) => (
                      <div key={label} className="bg-[#1e293b] rounded-xl p-3">
                        <div className="flex items-center gap-1.5 mb-1">
                          <I className="w-3.5 h-3.5 text-[#3b82f6]" />
                          <span className="text-xs text-[#64748b] font-medium uppercase tracking-wide">{label}</span>
                        </div>
                        <p className="text-sm text-[#e2e8f0]">{value}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </Section>

              {summary?.root_cause && (
                <Section title="Root Cause Analysis" icon={Search} accent="orange">
                  <div className="border-l-4 border-orange-500/40 pl-4">
                    <p className="text-[#94a3b8] text-sm leading-relaxed">{summary.root_cause}</p>
                  </div>
                </Section>
              )}

              {summary?.key_points?.length > 0 && (
                <Section title="Key Intelligence Points" icon={Flag} accent="purple">
                  <ul className="space-y-2">
                    {summary.key_points.map((pt: string, i: number) => (
                      <li key={i} className="flex items-start gap-2.5 text-sm text-[#94a3b8]">
                        <span className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-400 text-xs flex items-center justify-center flex-shrink-0 mt-0.5 font-mono">{i + 1}</span>
                        {pt}
                      </li>
                    ))}
                  </ul>
                </Section>
              )}

              {summary?.in_simple_words && (
                <Section title="In Simple Words" icon={Info} accent="green">
                  <div className="bg-green-500/5 border border-green-500/20 rounded-xl p-4">
                    <p className="text-[#94a3b8] text-sm leading-relaxed">{summary.in_simple_words}</p>
                  </div>
                </Section>
              )}
            </div>

            {/* Right: Meta + Source + Attack */}
            <div className="space-y-5">
              <Section title="Risk Assessment" icon={BarChart2} accent="red">
                <div className="space-y-3">
                  {[
                    { label: 'Threat Score', value: analysis?.threat_score || 0, max: 100, color: 'bg-red-500' },
                  ].map(({ label, value, max, color }) => (
                    <div key={label}>
                      <div className="flex justify-between text-xs mb-1.5">
                        <span className="text-[#64748b]">{label}</span>
                        <span className="text-white font-mono font-bold">{value}/{max}</span>
                      </div>
                      <div className="h-2 bg-[#1e293b] rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${color} transition-all duration-700`}
                          style={{ width: `${(value / max) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <div className="bg-[#1e293b] rounded-xl p-3 text-center">
                      <div className={`text-lg font-bold ${SEV[sev]?.split(' ')[1] || 'text-gray-400'}`}>{sev.toUpperCase()}</div>
                      <div className="text-xs text-[#475569]">Severity</div>
                    </div>
                    <div className="bg-[#1e293b] rounded-xl p-3 text-center">
                      <div className={`text-lg font-bold ${CONF[conf]?.split(' ')[1] || 'text-gray-400'}`}>{conf.toUpperCase()}</div>
                      <div className="text-xs text-[#475569]">Confidence</div>
                    </div>
                  </div>
                </div>
              </Section>

              <Section title="Source Information" icon={Globe} accent="cyan">
                <div className="space-y-2 text-sm">
                  {[
                    { label: 'Source Name', value: feed.source },
                    { label: 'Category',    value: feed.category },
                    { label: 'Published',   value: feed.published_date?.split('T')[0] },
                    { label: 'Read Status', value: feed.is_read ? 'Read' : 'Unread' },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex justify-between items-center py-1.5 border-b border-[#1e3a5f] last:border-0">
                      <span className="text-[#64748b]">{label}</span>
                      <span className="text-[#94a3b8]">{value || '—'}</span>
                    </div>
                  ))}
                  {feed.link && (
                    <a href={feed.link} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-1.5 text-[#3b82f6] hover:text-[#60a5fa] text-xs pt-2 transition-colors">
                      <ExternalLink className="w-3 h-3" /> View Original Article
                    </a>
                  )}
                </div>
              </Section>

              {analysis?.target_industry?.length > 0 && (
                <Section title="Target Industries" icon={Tag} accent="yellow">
                  <div className="flex flex-wrap gap-1.5">
                    {analysis.target_industry.map((ind: string, i: number) => (
                      <span key={i} className="px-2.5 py-1 bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 rounded-full text-xs capitalize">
                        {ind}
                      </span>
                    ))}
                  </div>
                </Section>
              )}
            </div>
          </div>
        )}

        {/* ══════════════════════════════════
            IOCs TAB
        ══════════════════════════════════ */}
        {activeTab === 'iocs' && (
          <div className="space-y-5">
            {/* IOC Summary Bar */}
            <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
              {[
                { label: 'IPs',      count: iocs.ips?.length,     color: 'text-red-400',    bg: 'bg-red-500/10',    border: 'border-red-500/20' },
                { label: 'Domains',  count: iocs.domains?.length, color: 'text-blue-400',   bg: 'bg-blue-500/10',   border: 'border-blue-500/20' },
                { label: 'URLs',     count: iocs.urls?.length,    color: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/20' },
                { label: 'Hashes',   count: iocs.hashes?.length,  color: 'text-green-400',  bg: 'bg-green-500/10',  border: 'border-green-500/20' },
                { label: 'CVEs',     count: iocs.cves?.length,    color: 'text-orange-400', bg: 'bg-orange-500/10', border: 'border-orange-500/20' },
                { label: 'Emails',   count: iocs.emails?.length,  color: 'text-yellow-400', bg: 'bg-yellow-500/10', border: 'border-yellow-500/20' },
              ].map(({ label, count, color, bg, border }) => (
                <div key={label} className={`${bg} ${border} border rounded-xl p-3 text-center`}>
                  <div className={`text-2xl font-bold font-mono ${color}`}>{count || 0}</div>
                  <div className="text-xs text-[#64748b]">{label}</div>
                </div>
              ))}
            </div>

            {totalIocs === 0 ? (
              <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-12 text-center">
                <Target className="w-12 h-12 text-[#334155] mx-auto mb-3" />
                <p className="text-[#64748b]">No IOCs were extracted from this article.</p>
                <p className="text-[#475569] text-sm mt-1">The article may not contain technical indicators, or scraping was limited.</p>
              </div>
            ) : (
              <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5 space-y-6">
                <IOCTable label="IP Addresses"  items={iocs.ips || []}     color="text-red-400"    icon={Globe} />
                <IOCTable label="Domains"       items={iocs.domains || []} color="text-blue-400"   icon={Link2} />
                <IOCTable label="File Hashes"   items={iocs.hashes || []}  color="text-green-400"  icon={Hash} />
                <IOCTable label="URLs"          items={iocs.urls || []}    color="text-purple-400" icon={ExternalLink} />
                <IOCTable label="CVEs"          items={iocs.cves || []}    color="text-orange-400" icon={AlertTriangle} />
                <IOCTable label="Email Addresses" items={iocs.emails || []} color="text-yellow-400" icon={Mail} />
              </div>
            )}
          </div>
        )}

        {/* ══════════════════════════════════
            TECHNICAL TAB
        ══════════════════════════════════ */}
        {activeTab === 'technical' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* MITRE ATT&CK */}
            <Section title="MITRE ATT&CK Techniques" icon={Layers} accent="red">
              {mitre.length === 0 ? (
                <p className="text-[#475569] text-sm">No MITRE techniques identified.</p>
              ) : (
                <div className="space-y-2">
                  {mitre.map((t: any, i: number) => (
                    <a key={i} href={t.url} target="_blank" rel="noopener noreferrer"
                      className="flex items-center justify-between p-3 bg-[#1e293b] rounded-xl hover:bg-[#1e3a5f] transition-colors group">
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-mono px-2 py-0.5 bg-red-500/10 text-red-400 border border-red-500/20 rounded-md">{t.id}</span>
                        <span className="text-sm text-[#94a3b8] group-hover:text-white transition-colors">{t.name}</span>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-[#334155] group-hover:text-[#3b82f6]" />
                    </a>
                  ))}
                </div>
              )}
            </Section>

            {/* Attack Patterns */}
            <Section title="Attack Patterns & Vectors" icon={Zap} accent="orange">
              {(technical?.attack_patterns || []).length === 0 ? (
                <p className="text-[#475569] text-sm">No attack patterns detected.</p>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {technical.attack_patterns.map((p: string, i: number) => (
                    <span key={i} className="px-3 py-1.5 bg-orange-500/10 text-orange-400 border border-orange-500/20 rounded-full text-sm capitalize">
                      {p.replace(/-/g, ' ')}
                    </span>
                  ))}
                </div>
              )}
            </Section>

            {/* Mitigation */}
            <Section title="Mitigation & Remediation" icon={Shield} accent="green">
              {(technical?.mitigation || []).length === 0 ? (
                <p className="text-[#475569] text-sm">No mitigation steps available.</p>
              ) : (
                <ol className="space-y-2">
                  {technical.mitigation.map((step: string, i: number) => (
                    <li key={i} className="flex items-start gap-3 text-sm text-[#94a3b8]">
                      <span className="w-5 h-5 rounded-full bg-green-500/20 text-green-400 text-xs flex items-center justify-center flex-shrink-0 mt-0.5 font-mono font-bold">{i + 1}</span>
                      {step}
                    </li>
                  ))}
                </ol>
              )}
            </Section>

            {/* Full text preview */}
            {technical?.full_text_preview && (
              <Section title="Article Content Preview" icon={FileText} accent="blue">
                <div className="bg-[#0a1628] rounded-xl p-4 max-h-64 overflow-y-auto">
                  <p className="text-[#64748b] text-xs leading-relaxed whitespace-pre-wrap">
                    {technical.full_text_preview.slice(0, 1500)}
                    {technical.full_text_preview.length > 1500 && '…'}
                  </p>
                </div>
                <div className="text-xs text-[#475569] mt-2">
                  {technical.word_count} words • scraped from source
                </div>
              </Section>
            )}
          </div>
        )}

        {/* ══════════════════════════════════
            CORRELATIONS TAB
        ══════════════════════════════════ */}
        {activeTab === 'correlation' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Related Feeds */}
            <Section title="Related Threat Feeds" icon={Rss2} accent="blue">
              {(!correlations?.related_feeds || correlations.related_feeds.length === 0) ? (
                <p className="text-[#475569] text-sm">No related feeds found from the same source.</p>
              ) : (
                <div className="space-y-2">
                  {correlations.related_feeds.map((f: any, i: number) => (
                    <div key={i} onClick={() => router.push(`/threat-intel/feed-detail/${f.id}`)}
                      className="flex items-center justify-between p-3 bg-[#1e293b] rounded-xl hover:bg-[#1e3a5f] transition-colors cursor-pointer group">
                      <div className="flex-1 min-w-0 pr-2">
                        <p className="text-sm text-[#94a3b8] group-hover:text-white truncate">{f.title}</p>
                        <p className="text-xs text-[#475569]">{f.source} · {f.published_date?.split('T')[0]}</p>
                      </div>
                      <ExternalLink className="w-3.5 h-3.5 text-[#334155] group-hover:text-[#3b82f6] flex-shrink-0" />
                    </div>
                  ))}
                </div>
              )}
            </Section>

            {/* Related Incidents */}
            <Section title="Related Incidents" icon={AlertTriangle} accent="red">
              {(!correlations?.related_incidents || correlations.related_incidents.length === 0) ? (
                <p className="text-[#475569] text-sm">No related incidents found.</p>
              ) : (
                <div className="space-y-2">
                  {correlations.related_incidents.map((inc: any, i: number) => {
                    const s = inc.severity?.toLowerCase();
                    return (
                      <div key={i} className="flex items-start gap-3 p-3 bg-[#1e293b] rounded-xl">
                        <span className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${s === 'critical' ? 'bg-red-500' : s === 'high' ? 'bg-orange-500' : s === 'medium' ? 'bg-yellow-400' : 'bg-blue-500'}`} />
                        <div>
                          <p className="text-sm text-[#94a3b8] leading-snug">{inc.title}</p>
                          <p className="text-xs text-[#475569] mt-0.5">{inc.source} · {inc.published_date?.split('T')[0]}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Section>

            {/* Shared IOCs */}
            {totalIocs > 0 && (
              <div className="lg:col-span-2">
                <Section title="Shared Indicators of Compromise" icon={Target} accent="purple">
                  <div className="space-y-4">
                    <IOCTable label="IP Addresses"  items={iocs.ips || []}     color="text-red-400"    icon={Globe} />
                    <IOCTable label="Domains"       items={iocs.domains || []} color="text-blue-400"   icon={Link2} />
                    <IOCTable label="CVEs"          items={iocs.cves || []}    color="text-orange-400" icon={AlertTriangle} />
                  </div>
                </Section>
              </div>
            )}

            {/* MITRE correlation */}
            {mitre.length > 0 && (
              <div className="lg:col-span-2">
                <Section title="MITRE ATT&CK Correlation" icon={Layers} accent="cyan">
                  <div className="flex flex-wrap gap-2">
                    {mitre.map((t: any, i: number) => (
                      <a key={i} href={t.url} target="_blank" rel="noopener noreferrer"
                        className="flex items-center gap-1.5 px-3 py-1.5 bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 rounded-full text-xs hover:bg-cyan-500/20 transition-colors">
                        <span className="font-mono">{t.id}</span>
                        <span>{t.name}</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    ))}
                  </div>
                </Section>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

// small helper so we don't need an extra lucide import
function Rss2({ className }: { className?: string }) {
  return <Rss className={className} />;
}
import { Rss } from 'lucide-react';
