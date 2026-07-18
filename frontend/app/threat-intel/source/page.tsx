'use client';

import { useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import {
  ArrowLeft, Search, Filter, AlertTriangle, Shield, Globe,
  Moon, Skull, Bug, Hash, Link2, Mail, ExternalLink, Clock,
  Copy, Check, Database, X, ArrowUp, ArrowDown,
  SlidersHorizontal, Calendar, Tag, Info, Users, Flag, Layers,
  Network, Server, ShieldCheck, Eye, Radio, Lock, Link
} from 'lucide-react';
import toast from 'react-hot-toast';

const SOURCE_ICONS: Record<string, any> = {
  'AbuseIPDB': { icon: ShieldCheck, color: 'text-red-400', bg: 'bg-red-500/10' },
  'OpenPhish': { icon: Globe, color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
  'RansomLook (Dark Web)': { icon: Moon, color: 'text-purple-400', bg: 'bg-purple-500/10' },
  'NVD': { icon: Shield, color: 'text-blue-400', bg: 'bg-blue-500/10' },
  'AlienVault OTX': { icon: Bug, color: 'text-green-400', bg: 'bg-green-500/10' },
  'Feodo Tracker': { icon: Network, color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
  'VirusTotal': { icon: Shield, color: 'text-green-400', bg: 'bg-green-500/10' },
  'Shodan': { icon: Server, color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
  'URLScan': { icon: Eye, color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
  'GreyNoise': { icon: Radio, color: 'text-gray-400', bg: 'bg-gray-500/10' },
  'SSL Blacklist': { icon: Lock, color: 'text-amber-400', bg: 'bg-amber-500/10' },
};

const SEV_COLORS = {
  critical: 'bg-red-500/15 text-red-400 border-red-500/30',
  high: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  medium: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30',
  low: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
};

export default function SourcePage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const sourceId = searchParams.get('id');

  const [loading, setLoading] = useState(true);
  const [source, setSource] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [filterSeverity, setFilterSeverity] = useState('all');
  const [activeTab, setActiveTab] = useState('incidents');
  const [copied, setCopied] = useState('');

  useEffect(() => {
    if (sourceId) {
      fetchSourceData(sourceId);
    }
  }, [sourceId]);

  const fetchSourceData = async (id: string) => {
    setLoading(true);
    try {
      const res = await api.get(`/api/v1/threat-intel/incidents?source=${encodeURIComponent(id)}&limit=500`);
      const incidents = res.data.incidents || [];
      
      const stats = {
        total: incidents.length,
        critical: incidents.filter((i: any) => i.severity === 'critical').length,
        high: incidents.filter((i: any) => i.severity === 'high').length,
        medium: incidents.filter((i: any) => i.severity === 'medium').length,
        low: incidents.filter((i: any) => i.severity === 'low').length,
      };

      const iocs = {
        ips: [] as string[],
        domains: [] as string[],
        urls: [] as string[],
        hashes: [] as string[],
        emails: [] as string[],
        cves: [] as string[],
      };

      const patterns = {
        ips: /\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b/g,
        domains: /\b(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}\b/g,
        urls: /https?:\/\/[^\s<>"{}|\\^`\[\]]+/g,
        hashes: /\b[a-fA-F0-9]{32,64}\b/g,
        emails: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Z|a-z]{2,}\b/g,
        cves: /CVE-\d{4}-\d{4,7}/g,
      };

      incidents.forEach((inc: any) => {
        const text = (inc.description || '') + ' ' + (inc.indicators || []).join(' ');
        Object.entries(patterns).forEach(([key, pattern]) => {
          const matches = text.match(pattern) || [];
          (iocs as any)[key].push(...matches);
        });
      });

      Object.keys(iocs).forEach(key => {
        (iocs as any)[key] = [...new Set((iocs as any)[key])];
      });

      setSource({ name: id, ...stats, incidents, iocs });
    } catch (error) {
      toast.error('Failed to load source data');
    } finally {
      setLoading(false);
    }
  };

  // Fix: Copy function with fallback
  const copyToClipboard = (text: string) => {
    try {
      // Try modern clipboard API first
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text);
      } else {
        // Fallback for older browsers
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopied(text);
      toast.success('Copied to clipboard!');
      setTimeout(() => setCopied(''), 2000);
    } catch (err) {
      // Final fallback
      try {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        setCopied(text);
        toast.success('Copied to clipboard!');
        setTimeout(() => setCopied(''), 2000);
      } catch (e) {
        toast.error('Failed to copy');
      }
    }
  };

  if (!sourceId) {
    return (
      <div className="text-center py-12">
        <AlertTriangle className="w-12 h-12 text-yellow-400 mx-auto mb-3" />
        <h2 className="text-white text-xl">No source selected</h2>
        <button onClick={() => router.push('/threat-intel')} className="mt-4 px-4 py-2 bg-[#3b82f6] text-white rounded-lg">
          Go to Dashboard
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="text-[#64748b]">Loading source data...</div>
      </div>
    );
  }

  if (!source) {
    return (
      <div className="text-center py-12">
        <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-3" />
        <h2 className="text-white text-xl">Source not found</h2>
        <button onClick={() => router.push('/threat-intel')} className="mt-4 px-4 py-2 bg-[#3b82f6] text-white rounded-lg">
          Go to Dashboard
        </button>
      </div>
    );
  }

  const iconInfo = SOURCE_ICONS[source.name] || { icon: Database, color: 'text-gray-400', bg: 'bg-gray-500/10' };
  const Icon = iconInfo.icon;

  const filteredIncidents = source.incidents.filter((inc: any) => {
    const matchSearch = inc.title?.toLowerCase().includes(search.toLowerCase()) ||
                       inc.description?.toLowerCase().includes(search.toLowerCase());
    const matchSeverity = filterSeverity === 'all' || inc.severity === filterSeverity;
    return matchSearch && matchSeverity;
  });

  const totalIocs = Object.values(source.iocs).reduce((sum: number, arr: any) => sum + arr.length, 0);

  return (
    <div className="max-w-[1400px] mx-auto p-6 space-y-5">
      <button onClick={() => router.push('/threat-intel')} className="flex items-center gap-2 text-[#64748b] hover:text-white transition-colors">
        <ArrowLeft className="w-4 h-4" /> Back to Dashboard
      </button>

      {/* Source Header */}
      <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-6">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className={`p-3 rounded-xl ${iconInfo.bg}`}>
              <Icon className={`w-8 h-8 ${iconInfo.color}`} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-white">{source.name}</h1>
              <p className="text-[#64748b] text-sm">{source.total} incidents • {totalIocs} IOCs</p>
            </div>
          </div>
          <div className="flex gap-3">
            {[
              { label: 'Critical', value: source.critical, color: 'text-red-400' },
              { label: 'High', value: source.high, color: 'text-orange-400' },
              { label: 'Medium', value: source.medium, color: 'text-yellow-400' },
              { label: 'Low', value: source.low, color: 'text-blue-400' },
            ].map(({ label, value, color }) => (
              <div key={label} className="bg-[#1e293b] rounded-xl px-4 py-2 text-center">
                <div className={`text-xl font-bold ${color}`}>{value}</div>
                <div className="text-xs text-[#64748b]">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-[#1e3a5f]">
        <div className="flex gap-0.5">
          {[
            { id: 'incidents', label: '📡 Incidents', badge: source.incidents.length },
            { id: 'iocs', label: '🔍 IOCs', badge: totalIocs },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-5 py-3 text-sm font-medium border-b-2 transition-all ${
                activeTab === tab.id ? 'text-[#3b82f6] border-[#3b82f6]' : 'text-[#64748b] border-transparent hover:text-white'
              }`}
            >
              {tab.label}
              <span className="text-xs px-2 py-0.5 bg-[#1e293b] rounded-full">{tab.badge}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Incidents Tab */}
      {activeTab === 'incidents' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#475569]" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search incidents..."
                className="w-full pl-10 pr-4 py-2 bg-[#1e293b] border border-[#334155] rounded-xl text-white placeholder-[#475569] text-sm focus:outline-none focus:border-[#3b82f6]"
              />
            </div>
            <select
              value={filterSeverity}
              onChange={(e) => setFilterSeverity(e.target.value)}
              className="px-3 py-2 bg-[#1e293b] border border-[#334155] rounded-xl text-[#94a3b8] text-sm"
            >
              <option value="all">All Severities</option>
              <option value="critical">🔴 Critical</option>
              <option value="high">🟠 High</option>
              <option value="medium">🟡 Medium</option>
              <option value="low">🔵 Low</option>
            </select>
          </div>

          <div className="space-y-2">
            {filteredIncidents.map((incident: any) => (
              <div
                key={incident.id}
                className="bg-[#0d1b2e] border border-[#1e3a5f] hover:border-[#3b82f6]/40 rounded-xl p-4 cursor-pointer transition-all"
                onClick={() => router.push(`/threat-intel/incident/${incident.id}`)}
              >
                <div className="flex items-start gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${SEV_COLORS[incident.severity] || SEV_COLORS.low}`}>
                        {incident.severity?.toUpperCase()}
                      </span>
                      <span className="text-xs text-[#64748b]">{incident.published_date?.split('T')[0]}</span>
                    </div>
                    <h3 className="text-white font-medium">{incident.title}</h3>
                    <p className="text-[#94a3b8] text-sm line-clamp-2 mt-1">{incident.description}</p>
                  </div>
                  <ExternalLink className="w-4 h-4 text-[#334155] flex-shrink-0 mt-2" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* IOCs Tab */}
      {activeTab === 'iocs' && (
        <div className="space-y-5">
          <div className="grid grid-cols-3 md:grid-cols-6 gap-3">
            {[
              { label: 'IPs', count: source.iocs.ips.length, color: 'text-red-400' },
              { label: 'Domains', count: source.iocs.domains.length, color: 'text-blue-400' },
              { label: 'URLs', count: source.iocs.urls.length, color: 'text-purple-400' },
              { label: 'Hashes', count: source.iocs.hashes.length, color: 'text-green-400' },
              { label: 'Emails', count: source.iocs.emails.length, color: 'text-yellow-400' },
              { label: 'CVEs', count: source.iocs.cves.length, color: 'text-orange-400' },
            ].map(({ label, count, color }) => (
              <div key={label} className="bg-[#1e293b] border border-[#334155] rounded-xl p-3 text-center">
                <div className={`text-2xl font-bold font-mono ${color}`}>{count}</div>
                <div className="text-xs text-[#64748b]">{label}</div>
              </div>
            ))}
          </div>

          <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5 space-y-4">
            {source.iocs.ips.length > 0 && (
              <div>
                <h4 className="text-white font-semibold mb-2">IP Addresses ({source.iocs.ips.length})</h4>
                <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                  {source.iocs.ips.map((ip: string, i: number) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 px-3 py-1.5 bg-[#1e293b] border border-[#334155] rounded-lg cursor-pointer hover:border-red-500/50 transition-colors"
                      onClick={() => copyToClipboard(ip)}
                    >
                      <span className="text-sm text-red-400 font-mono">{ip}</span>
                      {copied === ip ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3 text-[#475569]" />}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {source.iocs.domains.length > 0 && (
              <div>
                <h4 className="text-white font-semibold mb-2">Domains ({source.iocs.domains.length})</h4>
                <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                  {source.iocs.domains.map((domain: string, i: number) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 px-3 py-1.5 bg-[#1e293b] border border-[#334155] rounded-lg cursor-pointer hover:border-blue-500/50 transition-colors"
                      onClick={() => copyToClipboard(domain)}
                    >
                      <span className="text-sm text-blue-400 font-mono">{domain}</span>
                      {copied === domain ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3 text-[#475569]" />}
                    </div>
                  ))}
                </div>
              </div>
            )}
            {source.iocs.urls.length > 0 && (
              <div>
                <h4 className="text-white font-semibold mb-2">URLs ({source.iocs.urls.length})</h4>
                <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                  {source.iocs.urls.map((url: string, i: number) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 px-3 py-1.5 bg-[#1e293b] border border-[#334155] rounded-lg cursor-pointer hover:border-purple-500/50 transition-colors"
                      onClick={() => copyToClipboard(url)}
                    >
                      <span className="text-sm text-purple-400 font-mono truncate max-w-[200px]">{url}</span>
                      {copied === url ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3 text-[#475569]" />}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
