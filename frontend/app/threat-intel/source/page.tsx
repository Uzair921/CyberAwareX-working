// frontend/app/threat-intel/source/page.tsx
'use client';

import { Suspense, useState, useEffect } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import {
  ArrowLeft, Search, Filter, AlertTriangle, Shield, Globe,
  Moon, Skull, Bug, Hash, Link2, Mail, ExternalLink, Clock,
  Copy, Check, Database, X, ArrowUp, ArrowDown,
  SlidersHorizontal, Calendar, Tag, Info, Users, Flag, Layers,
  Network, Server, ShieldCheck, Eye, Radio, Lock, Link,
  Loader2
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

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success('Copied!');
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <button 
      onClick={handleCopy} 
      className="p-1 text-muted-foreground hover:text-foreground transition-colors"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-green-400" /> : <Copy className="w-3.5 h-3.5" />}
    </button>
  );
}

function SourcePageContent() {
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
      // Fetch all incidents and filter by source
      const res = await api.get(`/api/v1/threat-intel/incidents?source=${encodeURIComponent(id)}&limit=500`);
      const incidents = res.data.incidents || [];
      
      // Calculate stats
      const stats = {
        total: incidents.length,
        critical: incidents.filter((i: any) => i.severity === 'critical').length,
        high: incidents.filter((i: any) => i.severity === 'high').length,
        medium: incidents.filter((i: any) => i.severity === 'medium').length,
        low: incidents.filter((i: any) => i.severity === 'low').length,
      };

      // Extract IOCs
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

      setSource({ 
        name: id, 
        ...stats, 
        incidents: incidents.slice(0, 100), 
        iocs,
        lastUpdated: new Date().toISOString()
      });
    } catch (error) {
      console.error('Failed to load source data:', error);
      toast.error('Failed to load source data');
    } finally {
      setLoading(false);
    }
  };

  if (!sourceId) {
    return (
      <div className="text-center py-12">
        <AlertTriangle className="w-12 h-12 text-yellow-400 mx-auto mb-3" />
        <h2 className="text-foreground text-xl">No source selected</h2>
        <button 
          onClick={() => router.push('/threat-intel')} 
          className="mt-4 px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg transition-colors"
        >
          Go to Dashboard
        </button>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96 gap-3">
        <Loader2 className="w-8 h-8 text-primary animate-spin" />
        <div className="text-muted-foreground">Loading source data...</div>
      </div>
    );
  }

  if (!source) {
    return (
      <div className="text-center py-12">
        <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-3" />
        <h2 className="text-foreground text-xl">Source not found</h2>
        <button 
          onClick={() => router.push('/threat-intel')} 
          className="mt-4 px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg transition-colors"
        >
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
      <button 
        onClick={() => router.push('/threat-intel')} 
        className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Dashboard
      </button>

      {/* Source Header */}
      <div className="bg-panel border border-border rounded-2xl p-6">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-4">
            <div className={`p-3 rounded-xl ${iconInfo.bg}`}>
              <Icon className={`w-8 h-8 ${iconInfo.color}`} />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-foreground">{source.name}</h1>
              <p className="text-muted-foreground text-sm">
                {source.total} incidents • {totalIocs} IOCs • Updated {new Date(source.lastUpdated).toLocaleString()}
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            {[
              { label: 'Critical', value: source.critical, color: 'text-critical' },
              { label: 'High', value: source.high, color: 'text-high' },
              { label: 'Medium', value: source.medium, color: 'text-medium' },
              { label: 'Low', value: source.low, color: 'text-blue-400' },
            ].map(({ label, value, color }) => (
              <div key={label} className="bg-surface-2 rounded-xl px-4 py-2 text-center">
                <div className={`text-xl font-bold ${color}`}>{value}</div>
                <div className="text-xs text-muted-foreground">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-border">
        <div className="flex gap-0.5">
          {[
            { id: 'incidents', label: '📡 Incidents', badge: source.incidents.length },
            { id: 'iocs', label: '🔍 IOCs', badge: totalIocs },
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
              {tab.label}
              <span className="text-xs px-2 py-0.5 bg-muted rounded-full text-muted-foreground">
                {tab.badge}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Incidents Tab */}
      {activeTab === 'incidents' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-3 bg-panel border border-border rounded-2xl p-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search incidents..."
                className="w-full pl-10 pr-4 py-2 bg-muted border border-border rounded-xl text-foreground placeholder:text-muted-foreground text-sm focus:outline-none focus:border-primary"
              />
            </div>
            <select
              value={filterSeverity}
              onChange={(e) => setFilterSeverity(e.target.value)}
              className="px-3 py-2 bg-muted border border-border rounded-xl text-muted-foreground text-sm focus:outline-none focus:border-primary"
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
                onClick={() => router.push(`/threat-intel/incident/${incident.id}`)}
                className="bg-panel border border-border hover:border-primary/40 rounded-xl p-4 cursor-pointer transition-all group"
              >
                <div className="flex items-start gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 flex-wrap mb-1">
                      <span className={`text-xs px-2 py-0.5 rounded-full ${SEV_COLORS[incident.severity] || SEV_COLORS.low}`}>
                        {incident.severity?.toUpperCase()}
                      </span>
                      <span className="text-xs text-muted-foreground">{incident.published_date?.split('T')[0]}</span>
                      {incident.is_darkweb && (
                        <span className="text-xs px-2 py-0.5 bg-purple-500/20 text-purple-400 rounded-full">🌑 Dark Web</span>
                      )}
                    </div>
                    <h3 className="text-foreground font-medium">{incident.title}</h3>
                    <p className="text-muted-foreground text-sm line-clamp-2 mt-1">{incident.description}</p>
                  </div>
                  <ExternalLink className="w-4 h-4 text-muted-foreground group-hover:text-primary flex-shrink-0 mt-2" />
                </div>
              </div>
            ))}
          </div>
          
          {filteredIncidents.length === 0 && (
            <div className="bg-panel border border-border rounded-2xl p-12 text-center">
              <AlertCircle className="w-12 h-12 text-muted-foreground mx-auto mb-3" />
              <p className="text-foreground font-medium">No incidents found</p>
              <p className="text-muted-foreground text-sm mt-1">Try adjusting your search or filters</p>
            </div>
          )}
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
              <div key={label} className="bg-surface-2 border border-border rounded-xl p-3 text-center">
                <div className={`text-2xl font-bold font-mono ${color}`}>{count}</div>
                <div className="text-xs text-muted-foreground">{label}</div>
              </div>
            ))}
          </div>

          <div className="bg-panel border border-border rounded-2xl p-5 space-y-4">
            {source.iocs.ips.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-foreground font-semibold">IP Addresses ({source.iocs.ips.length})</h4>
                  <CopyButton text={source.iocs.ips.join('\n')} />
                </div>
                <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                  {source.iocs.ips.map((ip: string, i: number) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 px-3 py-1.5 bg-surface-2 border border-border rounded-lg cursor-pointer hover:border-red-500/50 transition-colors"
                    >
                      <span className="text-sm text-red-400 font-mono">{ip}</span>
                      <CopyButton text={ip} />
                    </div>
                  ))}
                </div>
              </div>
            )}
            {source.iocs.domains.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-foreground font-semibold">Domains ({source.iocs.domains.length})</h4>
                  <CopyButton text={source.iocs.domains.join('\n')} />
                </div>
                <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                  {source.iocs.domains.map((domain: string, i: number) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 px-3 py-1.5 bg-surface-2 border border-border rounded-lg cursor-pointer hover:border-blue-500/50 transition-colors"
                    >
                      <span className="text-sm text-blue-400 font-mono">{domain}</span>
                      <CopyButton text={domain} />
                    </div>
                  ))}
                </div>
              </div>
            )}
            {source.iocs.urls.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="text-foreground font-semibold">URLs ({source.iocs.urls.length})</h4>
                  <CopyButton text={source.iocs.urls.join('\n')} />
                </div>
                <div className="flex flex-wrap gap-2 max-h-40 overflow-y-auto">
                  {source.iocs.urls.map((url: string, i: number) => (
                    <div
                      key={i}
                      className="flex items-center gap-2 px-3 py-1.5 bg-surface-2 border border-border rounded-lg cursor-pointer hover:border-purple-500/50 transition-colors"
                    >
                      <span className="text-sm text-purple-400 font-mono truncate max-w-[200px]">{url}</span>
                      <CopyButton text={url} />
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

export default function SourcePage() {
  return (
    <Suspense fallback={<div className="min-h-screen" />}>
      <SourcePageContent />
    </Suspense>
  );
}
