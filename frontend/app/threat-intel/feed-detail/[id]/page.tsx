'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import {
  ArrowLeft, ExternalLink, Clock, Shield, Target, FileText,
  Network, AlertTriangle, Globe, Hash, Mail, Link2,
  Info, Layers, BookOpen, Zap, Flag, Tag, Users, Calendar,
  BarChart2, Search, Cpu, RefreshCw
} from 'lucide-react';
import toast from 'react-hot-toast';

const SEV: Record<string, string> = {
  critical: 'bg-red-500/15 text-red-400 border-red-500/30',
  high: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  medium: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30',
  low: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
};

function Badge({ label, variant }: { label: string; variant?: string }) {
  const cls = SEV[variant] || 'bg-blue-500/15 text-blue-400 border-blue-500/30';
  return <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${cls}`}>{label}</span>;
}

export default function FeedDetailPage() {
  const params = useParams();
  const router = useRouter();
  const feedId = params.id as string;

  const [loading, setLoading] = useState(true);
  const [feed, setFeed] = useState<any>(null);
  const [analysis, setAnalysis] = useState<any>(null);
  const [summary, setSummary] = useState<any>(null);
  const [technical, setTechnical] = useState<any>(null);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const [detailRes, summaryRes, techRes] = await Promise.all([
          api.get(`/api/v1/feed-detail/${feedId}`),
          api.get(`/api/v1/feed-detail/${feedId}/summary`),
          api.get(`/api/v1/feed-detail/${feedId}/technical`),
        ]);
        setFeed(detailRes.data.feed);
        setAnalysis(detailRes.data.analysis || {});
        setSummary(summaryRes.data);
        setTechnical(techRes.data);
      } catch (e: any) {
        toast.error('Failed to load feed details');
      } finally {
        setLoading(false);
      }
    };
    if (feedId) fetchData();
  }, [feedId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#080f1a] flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-[#3b82f6] border-t-transparent rounded-full animate-spin" />
          <p className="text-[#64748b] text-sm">Loading feed details...</p>
        </div>
      </div>
    );
  }

  if (!feed) {
    return (
      <div className="min-h-screen bg-[#080f1a] flex items-center justify-center">
        <div className="text-center">
          <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-3" />
          <p className="text-red-400">Feed not found</p>
          <button onClick={() => router.push('/threat-intel')} className="mt-3 text-[#3b82f6] hover:underline">
            ← Back to Threat Intel
          </button>
        </div>
      </div>
    );
  }

  const sev = analysis?.severity || 'unknown';
  const iocs = technical?.iocs || { ips: [], domains: [], urls: [], hashes: [], cves: [], emails: [] };
  const totalIocs = Object.values(iocs).reduce((s: number, v: any) => s + (v?.length || 0), 0);
  const mitre = technical?.mitre_techniques || [];

  return (
    <div className="max-w-[1400px] mx-auto p-6 space-y-5">
      {/* Back button */}
      <button onClick={() => router.push('/threat-intel')}
        className="flex items-center gap-2 text-[#64748b] hover:text-white transition-colors text-sm">
        <ArrowLeft className="w-4 h-4" /> Back
      </button>

      {/* Feed Header */}
      <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-6">
        <div className="flex items-center gap-2 flex-wrap mb-3">
          <Badge label={sev.toUpperCase()} variant={sev} />
          <Badge label={feed.category || 'News'} />
          <span className="text-xs text-[#475569]">{feed.published_date?.split('T')[0]}</span>
          <span className="text-xs text-[#475569]">Source: {feed.source}</span>
        </div>
        <h1 className="text-xl font-bold text-white leading-snug mb-3">{feed.title}</h1>
        {summary?.what_happened && (
          <p className="text-[#94a3b8] text-sm leading-relaxed">{summary.what_happened}</p>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-0.5 border-b border-[#1e3a5f]">
        {[
          { id: 'overview', label: 'Overview', icon: Info },
          { id: 'iocs', label: `IOCs (${totalIocs})`, icon: Target },
          { id: 'technical', label: 'Technical', icon: Cpu },
        ].map(tab => (
          <button key={tab.id} onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium transition-all border-b-2 -mb-px ${activeTab === tab.id ? 'text-[#3b82f6] border-[#3b82f6]' : 'text-[#64748b] border-transparent hover:text-[#94a3b8]'}`}>
            <tab.icon className="w-4 h-4" />{tab.label}
          </button>
        ))}
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-5">
            <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5">
              <h3 className="text-white font-semibold mb-3">Key Details</h3>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { label: 'Attack Type', value: summary?.attack_type || 'Unknown' },
                  { label: 'When', value: summary?.when || 'Unknown' },
                  { label: 'Severity', value: sev.toUpperCase() },
                  { label: 'Confidence', value: analysis?.confidence || 'low' },
                ].map(({ label, value }) => (
                  <div key={label} className="bg-[#1e293b] rounded-xl p-3">
                    <div className="text-xs text-[#64748b] font-medium uppercase">{label}</div>
                    <div className="text-sm text-[#e2e8f0]">{value}</div>
                  </div>
                ))}
              </div>
            </div>

            {summary?.root_cause && (
              <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5">
                <h3 className="text-white font-semibold mb-2">Root Cause</h3>
                <p className="text-[#94a3b8] text-sm">{summary.root_cause}</p>
              </div>
            )}

            {summary?.key_points?.length > 0 && (
              <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5">
                <h3 className="text-white font-semibold mb-3">Key Points</h3>
                <ul className="space-y-2">
                  {summary.key_points.map((pt: string, i: number) => (
                    <li key={i} className="flex items-start gap-2.5 text-sm text-[#94a3b8]">
                      <span className="w-5 h-5 rounded-full bg-purple-500/20 text-purple-400 text-xs flex items-center justify-center flex-shrink-0 mt-0.5">{i + 1}</span>
                      {pt}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="space-y-5">
            <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5">
              <h3 className="text-white font-semibold mb-3">Source Info</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between py-1.5 border-b border-[#1e3a5f]">
                  <span className="text-[#64748b]">Source</span>
                  <span className="text-[#94a3b8]">{feed.source}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-[#1e3a5f]">
                  <span className="text-[#64748b]">Category</span>
                  <span className="text-[#94a3b8]">{feed.category}</span>
                </div>
                <div className="flex justify-between py-1.5">
                  <span className="text-[#64748b]">Read</span>
                  <span className="text-[#94a3b8]">{feed.is_read ? 'Yes' : 'No'}</span>
                </div>
                {feed.link && (
                  <a href={feed.link} target="_blank" rel="noopener noreferrer"
                    className="flex items-center gap-1.5 text-[#3b82f6] hover:text-[#60a5fa] text-xs pt-2 transition-colors">
                    <ExternalLink className="w-3 h-3" /> View Original
                  </a>
                )}
              </div>
            </div>

            {analysis?.target_industry?.length > 0 && (
              <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5">
                <h3 className="text-white font-semibold mb-2">Target Industries</h3>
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
              <div key={label} className="bg-[#1e293b] border border-[#334155] rounded-xl p-3 text-center">
                <div className={`text-2xl font-bold font-mono ${color}`}>{count}</div>
                <div className="text-xs text-[#64748b]">{label}</div>
              </div>
            ))}
          </div>

          {totalIocs === 0 ? (
            <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-12 text-center">
              <Target className="w-12 h-12 text-[#334155] mx-auto mb-3" />
              <p className="text-[#64748b]">No IOCs extracted from this article.</p>
            </div>
          ) : (
            <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5 space-y-4">
              {iocs.ips?.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Globe className="w-4 h-4 text-red-400" />
                    <p className="text-sm font-semibold text-white">IP Addresses ({iocs.ips.length})</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {iocs.ips.map((ip: string, i: number) => (
                      <span key={i} className="px-2 py-1 bg-[#1e293b] border border-[#334155] rounded-md text-xs text-red-400 font-mono">{ip}</span>
                    ))}
                  </div>
                </div>
              )}
              {iocs.domains?.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Link2 className="w-4 h-4 text-blue-400" />
                    <p className="text-sm font-semibold text-white">Domains ({iocs.domains.length})</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {iocs.domains.map((d: string, i: number) => (
                      <span key={i} className="px-2 py-1 bg-[#1e293b] border border-[#334155] rounded-md text-xs text-blue-400 font-mono">{d}</span>
                    ))}
                  </div>
                </div>
              )}
              {iocs.hashes?.length > 0 && (
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Hash className="w-4 h-4 text-green-400" />
                    <p className="text-sm font-semibold text-white">Hashes ({iocs.hashes.length})</p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {iocs.hashes.map((h: string, i: number) => (
                      <span key={i} className="px-2 py-1 bg-[#1e293b] border border-[#334155] rounded-md text-xs text-green-400 font-mono">{h}</span>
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
            <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5">
              <h3 className="text-white font-semibold mb-3">MITRE ATT&CK Techniques</h3>
              <div className="space-y-2">
                {mitre.map((t: any, i: number) => (
                  <div key={i} className="flex items-center justify-between p-3 bg-[#1e293b] rounded-xl">
                    <div className="flex items-center gap-2.5">
                      <span className="text-xs font-mono px-2 py-0.5 bg-red-500/10 text-red-400 border border-red-500/20 rounded-md">{t.id}</span>
                      <span className="text-sm text-[#94a3b8]">{t.name}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {technical?.mitigation?.length > 0 && (
            <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5">
              <h3 className="text-white font-semibold mb-3">Mitigation</h3>
              <ol className="space-y-2">
                {technical.mitigation.map((step: string, i: number) => (
                  <li key={i} className="flex items-start gap-3 text-sm text-[#94a3b8]">
                    <span className="w-5 h-5 rounded-full bg-green-500/20 text-green-400 text-xs flex items-center justify-center flex-shrink-0 mt-0.5 font-bold">{i + 1}</span>
                    {step}
                  </li>
                ))}
              </ol>
            </div>
          )}

          {technical?.full_text_preview && (
            <div className="lg:col-span-2 bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5">
              <h3 className="text-white font-semibold mb-3">Content Preview</h3>
              <div className="bg-[#0a1628] rounded-xl p-4 max-h-64 overflow-y-auto">
                <p className="text-[#64748b] text-xs leading-relaxed whitespace-pre-wrap">
                  {technical.full_text_preview.slice(0, 1500)}
                  {technical.full_text_preview.length > 1500 && '…'}
                </p>
              </div>
              <div className="text-xs text-[#475569] mt-2">{technical.word_count} words</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
