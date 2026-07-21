// frontend/app/threat-intel/feed-detail/[id]/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import {
  ArrowLeft, ExternalLink, Clock, Shield, Target, FileText,
  Network, AlertTriangle, Globe, Hash, Mail, Link2,
  Info, Layers, BookOpen, Zap, Flag, Tag, Users, Calendar,
  BarChart2, Search, Cpu, RefreshCw, Copy, Check,
  Loader2, Bookmark, Share2, Download, Eye
} from 'lucide-react';
import toast from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';

const SEV: Record<string, string> = {
  critical: 'bg-red-500/15 text-red-400 border-red-500/30',
  high: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  medium: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30',
  low: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
  unknown: 'bg-gray-500/15 text-gray-400 border-gray-500/30',
};

function Badge({ label, variant, icon }: { label: string; variant?: string; icon?: string }) {
  const cls = SEV[variant] || 'bg-blue-500/15 text-blue-400 border-blue-500/30';
  return <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border flex items-center gap-1 ${cls}`}>
    {icon && <span>{icon}</span>}{label}
  </span>;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success('Copied!');
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button onClick={handleCopy} className="p-1 text-muted-foreground hover:text-foreground transition-colors">
      {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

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
  const [activeTab, setActiveTab] = useState('overview');
  const [error, setError] = useState<string | null>(null);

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

  const handleDownloadReport = async () => {
    try {
      const response = await api.get(`/api/v1/feed-detail/${feedId}/download`, {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `feed_report_${feedId.slice(0, 8)}.md`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      toast.success('Report downloaded!');
    } catch (error) {
      toast.error('Failed to download report');
    }
  };

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-3">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
        <div className="text-muted-foreground text-sm">Analyzing feed intelligence…</div>
      </div>
    );
  }

  if (error || !feed) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4">
        <AlertTriangle className="w-12 h-12 text-red-400" />
        <p className="text-red-400 font-semibold">{error || 'Feed not found'}</p>
        <button 
          onClick={() => router.push('/threat-intel')}
          className="px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl text-sm font-medium transition-colors"
        >
          ← Back to Threat Intelligence
        </button>
      </div>
    );
  }

  const sev = analysis?.severity || 'unknown';
  const conf = analysis?.confidence || 'low';
  const iocs = technical?.iocs || { ips: [], domains: [], urls: [], hashes: [], cves: [], emails: [] };
  const totalIocs = Object.values(iocs).reduce((s: number, v: any) => s + (v?.length || 0), 0);
  const mitre = technical?.mitre_techniques || [];

  return (
    <div className="max-w-[1400px] mx-auto p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <button 
          onClick={() => router.push('/threat-intel')}
          className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors text-sm"
        >
          <ArrowLeft className="w-4 h-4" /> Back
        </button>
        <div className="flex items-center gap-2">
          <button 
            onClick={handleRefresh} 
            disabled={refreshing}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-muted border border-border rounded-xl text-muted-foreground hover:text-foreground text-sm transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button
            onClick={handleDownloadReport}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl text-sm font-medium transition-colors"
          >
            <Download className="w-3.5 h-3.5" /> Download
          </button>
          {feed.link && (
            <a 
              href={feed.link} 
              target="_blank" 
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-surface-2 border border-border rounded-xl text-sm text-muted-foreground hover:text-foreground hover:border-primary transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Source
            </a>
          )}
        </div>
      </div>

      {/* Feed Hero Card */}
      <div className="bg-panel border border-border rounded-2xl p-6">
        <div className="flex flex-col lg:flex-row lg:items-start gap-5">
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2 mb-3">
              <Badge label={sev.toUpperCase()} variant={sev} />
              <Badge label={`${conf.toUpperCase()} Confidence`} variant={conf} />
              <Badge label={feed.category === 'news' ? '📰 News' : feed.category === 'alerts' ? '🚨 Alert' : '🕵️ Intel'} />
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Clock className="w-3 h-3" />{feed.published_date?.split('T')[0]}
              </span>
              <span className="text-xs text-muted-foreground">🔎 {feed.source}</span>
              {summary?.read_time_minutes && (
                <span className="text-xs text-muted-foreground">📖 {summary.read_time_minutes} min read</span>
              )}
            </div>
            <h1 className="text-xl font-bold text-foreground leading-snug mb-3">{feed.title}</h1>
            {feed.summary && (
              <p className="text-muted-foreground text-sm leading-relaxed line-clamp-3"
                dangerouslySetInnerHTML={{ __html: feed.summary.replace(/<[^>]*>/g, '') }} 
              />
            )}
          </div>

          {/* Score rings */}
          <div className="flex gap-4 lg:flex-col lg:gap-3">
            <div className="flex flex-col items-center gap-1">
              <div className="relative w-16 h-16">
                <svg className="w-16 h-16 -rotate-90">
                  <circle cx="32" cy="32" r="28" fill="none" stroke="#1e293b" strokeWidth="4" />
                  <circle 
                    cx="32" 
                    cy="32" 
                    r="28" 
                    fill="none" 
                    stroke={analysis?.threat_score >= 70 ? '#ef4444' : analysis?.threat_score >= 40 ? '#f97316' : '#22c55e'}
                    strokeWidth="4"
                    strokeDasharray={`${(analysis?.threat_score || 0) / 100 * 176} 176`}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center text-sm font-bold">
                  {analysis?.threat_score || 0}
                </div>
              </div>
              <span className="text-[10px] text-muted-foreground">Threat Score</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <div className={`text-2xl font-bold font-mono ${totalIocs > 10 ? 'text-red-400' : totalIocs > 0 ? 'text-yellow-400' : 'text-green-400'}`}>
                {totalIocs}
              </div>
              <span className="text-[10px] text-muted-foreground">IOCs Found</span>
            </div>
            <div className="flex flex-col items-center gap-1">
              <div className={`text-2xl font-bold font-mono ${mitre.length > 3 ? 'text-red-400' : mitre.length > 0 ? 'text-orange-400' : 'text-muted-foreground'}`}>
                {mitre.length}
              </div>
              <span className="text-[10px] text-muted-foreground">MITRE TTPs</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-border">
        <div className="flex gap-0.5">
          {[
            { id: 'overview', label: '📋 Overview', icon: Info },
            { id: 'iocs', label: `🔍 IOCs (${totalIocs})`, icon: Target },
            { id: 'technical', label: '⚙️ Technical', icon: Cpu },
            { id: 'correlation', label: '🔗 Correlations', icon: Network },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-all ${
                activeTab === tab.id 
                  ? 'text-primary border-primary' 
                  : 'text-muted-foreground border-transparent hover:text-foreground'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-5">
            {/* What Happened */}
            <div className="bg-panel border border-border rounded-2xl p-5">
              <h3 className="text-foreground font-semibold mb-3">What Happened</h3>
              <p className="text-muted-foreground text-sm leading-relaxed">
                {summary?.what_happened || analysis?.summary || feed.summary || 'No summary available.'}
              </p>
              <div className="grid grid-cols-2 gap-3 mt-4">
                {[
                  { label: 'Attack Type', value: summary?.attack_type || 'Unknown' },
                  { label: 'When', value: summary?.when || feed.published_date?.split('T')[0] || 'Unknown' },
                  { label: 'Who Affected', value: (summary?.who_is_affected || 'Unknown').slice(0, 60) },
                  { label: 'Severity', value: sev.toUpperCase() },
                ].map(({ label, value }) => (
                  <div key={label} className="bg-surface-2 rounded-xl p-3">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span className="text-[10px] text-muted-foreground font-medium uppercase tracking-wide">{label}</span>
                    </div>
                    <p className="text-sm text-foreground">{value}</p>
                  </div>
                ))}
              </div>
            </div>

            {summary?.root_cause && (
              <div className="bg-panel border border-border rounded-2xl p-5">
                <h3 className="text-foreground font-semibold mb-2">Root Cause Analysis</h3>
                <div className="border-l-4 border-orange-500/40 pl-4">
                  <p className="text-muted-foreground text-sm leading-relaxed">{summary.root_cause}</p>
                </div>
              </div>
            )}

            {summary?.key_points?.length > 0 && (
              <div className="bg-panel border border-border rounded-2xl p-5">
                <h3 className="text-foreground font-semibold mb-3">Key Intelligence Points</h3>
                <ul className="space-y-2">
                  {summary.key_points.map((pt: string, i: number) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm text-muted-foreground">
                      <span className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-400 text-xs flex items-center justify-center flex-shrink-0 mt-0.5 font-mono">{i + 1}</span>
                      {pt}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-5">
            <div className="bg-panel border border-border rounded-2xl p-5">
              <h3 className="text-foreground font-semibold mb-3">Risk Assessment</h3>
              <div className="space-y-3">
                <div>
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-muted-foreground">Threat Score</span>
                    <span className="text-foreground font-mono font-bold">{analysis?.threat_score || 0}/100</span>
                  </div>
                  <div className="h-2 bg-muted rounded-full overflow-hidden">
                    <div 
                      className={`h-full rounded-full ${analysis?.threat_score >= 70 ? 'bg-critical' : analysis?.threat_score >= 40 ? 'bg-high' : 'bg-low'} transition-all duration-700`}
                      style={{ width: `${Math.min(analysis?.threat_score || 0, 100)}%` }} 
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <div className="bg-surface-2 rounded-xl p-3 text-center">
                    <div className={`text-lg font-bold ${
                      sev === 'critical' ? 'text-critical' : 
                      sev === 'high' ? 'text-high' : 
                      sev === 'medium' ? 'text-medium' : 'text-muted-foreground'
                    }`}>{sev.toUpperCase()}</div>
                    <div className="text-[10px] text-muted-foreground">Severity</div>
                  </div>
                  <div className="bg-surface-2 rounded-xl p-3 text-center">
                    <div className={`text-lg font-bold ${
                      conf === 'high' ? 'text-green-400' : 
                      conf === 'medium' ? 'text-yellow-400' : 'text-muted-foreground'
                    }`}>{conf.toUpperCase()}</div>
                    <div className="text-[10px] text-muted-foreground">Confidence</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-panel border border-border rounded-2xl p-5">
              <h3 className="text-foreground font-semibold mb-3">Source Info</h3>
              <div className="space-y-2 text-sm">
                {[
                  { label: 'Source Name', value: feed.source },
                  { label: 'Category', value: feed.category },
                  { label: 'Published', value: feed.published_date?.split('T')[0] },
                  { label: 'Read Status', value: feed.is_read ? 'Read' : 'Unread' },
                ].map(({ label, value }) => (
                  <div key={label} className="flex justify-between items-center py-1.5 border-b border-border last:border-0">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="text-foreground">{value || '—'}</span>
                  </div>
                ))}
              </div>
            </div>

            {analysis?.target_industry?.length > 0 && (
              <div className="bg-panel border border-border rounded-2xl p-5">
                <h3 className="text-foreground font-semibold mb-2">Target Industries</h3>
                <div className="flex flex-wrap gap-1.5">
                  {analysis.target_industry.map((ind: string, i: number) => (
                    <span key={i} className="px-2.5 py-1 bg-yellow-500/10 text-yellow-400 border border-yellow-500/20 rounded-full text-xs capitalize">
                      {ind}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* IOCs Tab */}
      {activeTab === 'iocs' && (
        <div className="space-y-5">
          <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
            {[
              { label: 'IPs', count: iocs.ips?.length || 0, color: 'text-red-400' },
              { label: 'Domains', count: iocs.domains?.length || 0, color: 'text-blue-400' },
              { label: 'URLs', count: iocs.urls?.length || 0, color: 'text-purple-400' },
              { label: 'Hashes', count: iocs.hashes?.length || 0, color: 'text-green-400' },
              { label: 'CVEs', count: iocs.cves?.length || 0, color: 'text-orange-400' },
              { label: 'Emails', count: iocs.emails?.length || 0, color: 'text-yellow-400' },
            ].map(({ label, count, color }) => (
              <div key={label} className="bg-surface-2 border border-border rounded-xl p-3 text-center">
                <div className={`text-2xl font-bold font-mono ${color}`}>{count}</div>
                <div className="text-xs text-muted-foreground">{label}</div>
              </div>
            ))}
          </div>

          {totalIocs === 0 ? (
            <div className="bg-panel border border-border rounded-2xl p-12 text-center">
              <Target className="w-12 h-12 text-muted-foreground/50 mx-auto mb-3" />
              <p className="text-muted-foreground">No IOCs were extracted from this article.</p>
            </div>
          ) : (
            <div className="bg-panel border border-border rounded-2xl p-5 space-y-4">
              {iocs.ips?.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Globe className="w-4 h-4 text-red-400" />
                      <p className="text-sm font-semibold text-foreground">IP Addresses ({iocs.ips.length})</p>
                    </div>
                    <CopyButton text={iocs.ips.join('\n')} />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {iocs.ips.map((ip: string, i: number) => (
                      <span key={i} className="px-2 py-1 bg-surface-2 border border-border rounded-md text-xs text-red-400 font-mono flex items-center gap-1">
                        {ip}
                        <CopyButton text={ip} />
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {iocs.domains?.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Link2 className="w-4 h-4 text-blue-400" />
                      <p className="text-sm font-semibold text-foreground">Domains ({iocs.domains.length})</p>
                    </div>
                    <CopyButton text={iocs.domains.join('\n')} />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {iocs.domains.map((d: string, i: number) => (
                      <span key={i} className="px-2 py-1 bg-surface-2 border border-border rounded-md text-xs text-blue-400 font-mono flex items-center gap-1">
                        {d}
                        <CopyButton text={d} />
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {iocs.hashes?.length > 0 && (
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Hash className="w-4 h-4 text-green-400" />
                      <p className="text-sm font-semibold text-foreground">Hashes ({iocs.hashes.length})</p>
                    </div>
                    <CopyButton text={iocs.hashes.join('\n')} />
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {iocs.hashes.map((h: string, i: number) => (
                      <span key={i} className="px-2 py-1 bg-surface-2 border border-border rounded-md text-xs text-green-400 font-mono flex items-center gap-1">
                        {h}
                        <CopyButton text={h} />
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Technical Tab */}
      {activeTab === 'technical' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {mitre.length > 0 && (
            <div className="bg-panel border border-border rounded-2xl p-5">
              <h3 className="text-foreground font-semibold mb-3">MITRE ATT&CK Techniques</h3>
              <div className="space-y-2">
                {mitre.map((t: any, i: number) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-surface-2 rounded-xl">
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-mono px-2 py-0.5 bg-red-500/10 text-red-400 border border-red-500/20 rounded-md">{t.id}</span>
                      <span className="text-sm text-muted-foreground">{t.name}</span>
                    </div>
                    {t.url && (
                      <a href={t.url} target="_blank" rel="noopener noreferrer" className="text-muted-foreground hover:text-primary transition-colors">
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}

          {technical?.attack_patterns?.length > 0 && (
            <div className="bg-panel border border-border rounded-2xl p-5">
              <h3 className="text-foreground font-semibold mb-3">Attack Patterns</h3>
              <div className="flex flex-wrap gap-2">
                {technical.attack_patterns.map((p: string, i: number) => (
                  <span key={i} className="px-3 py-1.5 bg-orange-500/10 text-orange-400 border border-orange-500/20 rounded-full text-sm capitalize">
                    {p.replace(/-/g, ' ')}
                  </span>
                ))}
              </div>
            </div>
          )}

          {technical?.mitigation?.length > 0 && (
            <div className="bg-panel border border-border rounded-2xl p-5">
              <h3 className="text-foreground font-semibold mb-3">Mitigation</h3>
              <ol className="space-y-2">
                {technical.mitigation.map((step: string, i: number) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-muted-foreground">
                    <span className="w-5 h-5 rounded-full bg-green-500/20 text-green-400 text-xs flex items-center justify-center flex-shrink-0 mt-0.5 font-mono font-bold">{i + 1}</span>
                    {step}
                  </li>
                ))}
              </ol>
            </div>
          )}

          {technical?.full_text_preview && (
            <div className="lg:col-span-2 bg-panel border border-border rounded-2xl p-5">
              <h3 className="text-foreground font-semibold mb-3">Content Preview</h3>
              <div className="bg-surface-2 rounded-xl p-4 max-h-64 overflow-y-auto">
                <p className="text-muted-foreground text-xs leading-relaxed whitespace-pre-wrap">
                  {technical.full_text_preview.slice(0, 1500)}
                  {technical.full_text_preview.length > 1500 && '…'}
                </p>
              </div>
              <div className="text-xs text-muted-foreground mt-2">{technical.word_count} words</div>
            </div>
          )}
        </div>
      )}

      {/* Correlations Tab */}
      {activeTab === 'correlation' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {correlations?.related_feeds?.length > 0 && (
            <div className="bg-panel border border-border rounded-2xl p-5">
              <h3 className="text-foreground font-semibold mb-3">Related Feeds</h3>
              <div className="space-y-2">
                {correlations.related_feeds.map((f: any, i: number) => (
                  <div 
                    key={i} 
                    onClick={() => router.push(`/threat-intel/feed-detail/${f.id}`)}
                    className="flex items-center justify-between p-3 bg-surface-2 rounded-xl hover:bg-surface-2/70 transition-colors cursor-pointer group"
                  >
                    <div className="flex-1 min-w-0 pr-2">
                      <p className="text-sm text-muted-foreground group-hover:text-foreground truncate">{f.title}</p>
                      <p className="text-xs text-muted-foreground">{f.source} · {f.published_date?.split('T')[0]}</p>
                    </div>
                    <ExternalLink className="w-3.5 h-3.5 text-muted-foreground group-hover:text-primary flex-shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}

          {correlations?.related_incidents?.length > 0 && (
            <div className="bg-panel border border-border rounded-2xl p-5">
              <h3 className="text-foreground font-semibold mb-3">Related Incidents</h3>
              <div className="space-y-2">
                {correlations.related_incidents.map((inc: any, i: number) => {
                  const s = inc.severity?.toLowerCase();
                  return (
                    <div 
                      key={i} 
                      onClick={() => router.push(`/threat-intel/incident/${inc.id}`)}
                      className="flex items-start gap-3 p-3 bg-surface-2 rounded-xl hover:bg-surface-2/70 transition-colors cursor-pointer"
                    >
                      <span className={`w-2 h-2 rounded-full mt-1.5 flex-shrink-0 ${
                        s === 'critical' ? 'bg-critical' : 
                        s === 'high' ? 'bg-high' : 
                        s === 'medium' ? 'bg-medium' : 'bg-blue-500'
                      }`} />
                      <div>
                        <p className="text-sm text-muted-foreground leading-snug">{inc.title}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{inc.source} · {inc.published_date?.split('T')[0]}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
