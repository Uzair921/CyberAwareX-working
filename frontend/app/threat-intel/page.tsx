'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import {
  Shield, AlertTriangle, Globe, Search, Filter, TrendingUp,
  Eye, Clock, ExternalLink, Activity, BarChart3, Download,
  RefreshCw, Database, Lock, List, FileText, Rss, Brain,
  X, BookOpen, FileDown, Sparkles, ChevronDown, ChevronUp,
  MapPin, Target, Zap, Server, Network, AlertCircle, CheckCircle,
  Moon, Radio, Crosshair, Skull, Bug, Hash, Link2, Mail,
  ArrowUp, ArrowDown, Minus, Copy, Check, SlidersHorizontal,
  Calendar, Tag, Info, TrendingDown, Users, Flag, Layers,
  PieChart, BarChart2, LineChart, Anchor, Cloud, Wifi, 
  ShieldAlert, ShieldCheck, AlertOctagon, Radar
} from 'lucide-react';
import toast from 'react-hot-toast';

// Types
interface Incident {
  id: string;
  title: string;
  description: string;
  severity: string;
  source: string;
  source_url: string;
  indicators: string[];
  mitigation: string;
  status: string;
  published_date: string;
  is_darkweb: boolean;
}

interface Feed {
  id: string;
  title: string;
  summary: string;
  link: string;
  source: string;
  category: string;
  published_date: string;
  is_read: boolean;
}

// Severity Config
const SEV_CONFIG: Record<string, { bg: string; text: string; border: string; dot: string; icon: string }> = {
  critical: { bg: 'bg-red-500/15', text: 'text-red-400', border: 'border-red-500/40', dot: 'bg-red-500', icon: '🔴' },
  high: { bg: 'bg-orange-500/15', text: 'text-orange-400', border: 'border-orange-500/40', dot: 'bg-orange-500', icon: '🟠' },
  medium: { bg: 'bg-yellow-500/15', text: 'text-yellow-400', border: 'border-yellow-500/40', dot: 'bg-yellow-400', icon: '🟡' },
  low: { bg: 'bg-blue-500/15', text: 'text-blue-400', border: 'border-blue-500/40', dot: 'bg-blue-500', icon: '🔵' },
};

const sev = (s: string) => SEV_CONFIG[s?.toLowerCase()] || SEV_CONFIG.low;

const SOURCE_ICONS: Record<string, { icon: any; color: string; bg: string }> = {
  'NVD': { icon: ShieldAlert, color: 'text-blue-400', bg: 'bg-blue-500/10' },
  'AlienVault OTX': { icon: Radar, color: 'text-purple-400', bg: 'bg-purple-500/10' },
  'AbuseIPDB': { icon: ShieldCheck, color: 'text-red-400', bg: 'bg-red-500/10' },
  'VirusTotal': { icon: Bug, color: 'text-green-400', bg: 'bg-green-500/10' },
  'Shodan': { icon: Server, color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
  'URLScan': { icon: Link2, color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
  'GreyNoise': { icon: Radio, color: 'text-gray-400', bg: 'bg-gray-500/10' },
  'OpenPhish': { icon: AlertOctagon, color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
  'MalwareBazaar': { icon: Skull, color: 'text-red-500', bg: 'bg-red-500/10' },
  'ThreatFox': { icon: Target, color: 'text-orange-400', bg: 'bg-orange-500/10' },
  'URLhaus': { icon: Globe, color: 'text-teal-400', bg: 'bg-teal-500/10' },
  'Feodo Tracker': { icon: Shield, color: 'text-blue-500', bg: 'bg-blue-500/10' },
  'RansomWatch (Dark Web)': { icon: Moon, color: 'text-purple-500', bg: 'bg-purple-500/10' },
  'RansomLook (Dark Web)': { icon: Moon, color: 'text-indigo-500', bg: 'bg-indigo-500/10' },
};

const getSourceIcon = (source: string) => {
  const found = SOURCE_ICONS[source];
  if (found) return found;
  return { icon: Database, color: 'text-gray-400', bg: 'bg-gray-500/10' };
};

// Source Tabs Configuration
const SOURCE_TABS = [
  { id: 'overview', label: 'Overview', icon: PieChart },
  { id: 'nvd', label: 'NVD', icon: ShieldAlert, source: 'NVD' },
  { id: 'otx', label: 'OTX', icon: Radar, source: 'AlienVault OTX' },
  { id: 'abuseipdb', label: 'AbuseIPDB', icon: ShieldCheck, source: 'AbuseIPDB' },
  { id: 'virustotal', label: 'VirusTotal', icon: Bug, source: 'VirusTotal' },
  { id: 'shodan', label: 'Shodan', icon: Server, source: 'Shodan' },
  { id: 'urlscan', label: 'URLScan', icon: Link2, source: 'URLScan' },
  { id: 'greynoise', label: 'GreyNoise', icon: Radio, source: 'GreyNoise' },
  { id: 'openphish', label: 'OpenPhish', icon: AlertOctagon, source: 'OpenPhish' },
  { id: 'malwarebazaar', label: 'MalwareBazaar', icon: Skull, source: 'MalwareBazaar' },
  { id: 'threatfox', label: 'ThreatFox', icon: Target, source: 'ThreatFox' },
  { id: 'urlhaus', label: 'URLhaus', icon: Globe, source: 'URLhaus' },
  { id: 'feodotracker', label: 'Feodo Tracker', icon: Shield, source: 'Feodo Tracker' },
  { id: 'ransomwatch', label: 'RansomWatch', icon: Moon, source: 'RansomWatch (Dark Web)' },
  { id: 'ransomlook', label: 'RansomLook', icon: Moon, source: 'RansomLook (Dark Web)' },
  { id: 'darkweb', label: '🌑 Dark Web', icon: Moon, isDark: true },
  { id: 'feeds', label: 'RSS Feeds', icon: Rss, source: 'feeds' },
];

// Stat Card Component
function StatCard({ label, value, sub, color = 'text-white', icon: Icon, trend }:
  { label: string; value: any; sub?: string; color?: string; icon?: any; trend?: number }) {
  return (
    <div className="bg-[#0f1929] border border-[#1e3a5f]/60 rounded-xl p-4 hover:border-[#3b82f6]/40 transition-all group">
      <div className="flex items-center justify-between">
        <span className="text-[#64748b] text-xs font-medium uppercase tracking-wide">{label}</span>
        {Icon && <Icon className="w-4 h-4 text-[#334155] group-hover:text-[#3b82f6] transition-colors" />}
      </div>
      <div className={`text-2xl font-bold font-mono ${color}`}>{value ?? '—'}</div>
      {sub && <span className="text-[#475569] text-xs">{sub}</span>}
      {trend !== undefined && (
        <span className={`text-xs flex items-center gap-0.5 ${trend > 0 ? 'text-red-400' : trend < 0 ? 'text-green-400' : 'text-[#475569]'}`}>
          {trend > 0 ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
          {Math.abs(trend)}%
        </span>
      )}
    </div>
  );
}

// Main Component
export default function ThreatIntelPage() {
  const router = useRouter();

  // Data states
  const [stats, setStats] = useState<any>(null);
  const [allIncidents, setAllIncidents] = useState<Incident[]>([]);
  const [feeds, setFeeds] = useState<Feed[]>([]);
  const [sources, setSources] = useState<any>(null);
  const [darkwebIncidents, setDarkwebIncidents] = useState<Incident[]>([]);

  // UI states
  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null);
  const [filters, setFilters] = useState({
    search: '', severity: '', source: '',
  });

  // Fetch all data
  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.search) params.set('search', filters.search);
      if (filters.severity) params.set('severity', filters.severity);
      if (filters.source) params.set('source', filters.source);
      params.set('limit', '500');

      const [statsRes, incRes, feedRes, srcRes, darkRes] = await Promise.all([
        api.get('/api/v1/threat-intel/stats'),
        api.get(`/api/v1/threat-intel/incidents?${params}`),
        api.get('/api/v1/threat-intel/feeds?limit=200'),
        api.get('/api/v1/threat-intel/sources'),
        api.get('/api/v1/threat-intel/darkweb?limit=100'),
      ]);

      setStats(statsRes.data);
      setAllIncidents(incRes.data.incidents || []);
      setFeeds(feedRes.data.feeds || []);
      setSources(srcRes.data);
      setDarkwebIncidents(darkRes.data.incidents || []);
    } catch (error) {
      console.error('Failed to fetch threat intel:', error);
      toast.error('Failed to load threat intelligence');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  const handleRefresh = async () => {
    setRefreshing(true);
    toast.loading('Fetching from all sources...');
    try {
      await api.post('/api/v1/threat-intel/fetch');
      await fetchAll();
      toast.dismiss();
      toast.success('All sources refreshed!');
    } catch (error) {
      toast.dismiss();
      toast.error('Refresh failed');
    } finally {
      setRefreshing(false);
    }
  };

  // Group incidents by source
  const incidentsBySource = allIncidents.reduce((acc, inc) => {
    const source = inc.source || 'Unknown';
    if (!acc[source]) acc[source] = [];
    acc[source].push(inc);
    return acc;
  }, {} as Record<string, Incident[]>);

  // Get unique sources from incidents
  const uniqueSources = Object.keys(incidentsBySource).sort();

  // Filter incidents for current tab
  const getIncidentsForTab = (tabId: string) => {
    if (tabId === 'overview') return allIncidents.slice(0, 20);
    if (tabId === 'darkweb') return darkwebIncidents;
    if (tabId === 'feeds') return [];
    
    // Find source for this tab
    const tab = SOURCE_TABS.find(t => t.id === tabId);
    if (!tab || !tab.source) return [];
    return incidentsBySource[tab.source] || [];
  };

  const getSourceStats = (source: string) => {
    const incs = incidentsBySource[source] || [];
    const critical = incs.filter(i => i.severity === 'critical').length;
    const high = incs.filter(i => i.severity === 'high').length;
    const medium = incs.filter(i => i.severity === 'medium').length;
    const low = incs.filter(i => i.severity === 'low').length;
    return { total: incs.length, critical, high, medium, low };
  };

  const currentIncidents = getIncidentsForTab(activeTab);
  const currentTab = SOURCE_TABS.find(t => t.id === activeTab);
  const isDarkTab = activeTab === 'darkweb';
  const isFeedsTab = activeTab === 'feeds';
  const isOverviewTab = activeTab === 'overview';

  if (loading) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center h-96 gap-3">
          <div className="w-8 h-8 border-2 border-[#3b82f6] border-t-transparent rounded-full animate-spin" />
          <div className="text-[#64748b] text-sm">Loading threat intelligence...</div>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="p-6">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <div className="p-2 bg-blue-500/10 rounded-xl border border-blue-500/20">
                <Shield className="w-6 h-6 text-[#3b82f6]" />
              </div>
              <h1 className="text-2xl font-bold text-white">Threat Intelligence</h1>
              <span className="px-2 py-0.5 bg-green-500/10 text-green-400 text-xs rounded-full border border-green-500/20">LIVE</span>
            </div>
            <p className="text-[#475569] text-sm ml-[52px]">
              {Object.keys(incidentsBySource).length} sources • Dark Web • RSS • APIs • Ransomware tracking
            </p>
          </div>
          <button onClick={handleRefresh} disabled={refreshing}
            className="flex items-center gap-2 px-4 py-2 bg-[#3b82f6] hover:bg-[#2563eb] text-white rounded-xl text-sm font-semibold transition-all disabled:opacity-60">
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
            {refreshing ? 'Fetching...' : 'Refresh All'}
          </button>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3 mb-6">
          <StatCard label="Total Incidents" value={allIncidents.length} icon={Database} color="text-white" />
          <StatCard label="Critical" value={stats?.stats?.critical || 0} icon={AlertTriangle} color="text-red-400" trend={stats?.stats?.trend_pct} />
          <StatCard label="High" value={stats?.stats?.high || 0} icon={Zap} color="text-orange-400" />
          <StatCard label="Medium" value={stats?.stats?.medium || 0} icon={Activity} color="text-yellow-400" />
          <StatCard label="Low" value={stats?.stats?.low || 0} icon={Info} color="text-blue-400" />
          <StatCard label="Dark Web" value={darkwebIncidents.length} icon={Moon} color="text-purple-400" />
          <StatCard label="Sources" value={Object.keys(incidentsBySource).length} icon={Layers} color="text-cyan-400" />
          <StatCard label="Feeds" value={feeds.length} icon={Rss} color="text-green-400" />
        </div>

        {/* Source Tabs */}
        <div className="border-b border-[#1e3a5f] mb-6 overflow-x-auto">
          <div className="flex gap-0.5 min-w-max">
            {SOURCE_TABS.map(tab => {
              const isActive = activeTab === tab.id;
              const srcStats = tab.source ? getSourceStats(tab.source) : null;
              const badge = srcStats ? srcStats.total : (tab.id === 'darkweb' ? darkwebIncidents.length : (tab.id === 'feeds' ? feeds.length : 0));
              
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-all whitespace-nowrap ${
                    isActive
                      ? tab.isDark ? 'text-purple-400 border-purple-400' : 'text-[#3b82f6] border-[#3b82f6]'
                      : 'text-[#64748b] border-transparent hover:text-[#94a3b8]'
                  }`}
                >
                  <tab.icon className="w-4 h-4" />
                  {tab.label}
                  {badge > 0 && (
                    <span className={`text-xs px-1.5 py-0.5 rounded-full font-mono ${
                      isActive ? (tab.isDark ? 'bg-purple-500/20 text-purple-400' : 'bg-[#3b82f6]/20 text-[#3b82f6]') : 'bg-[#1e293b] text-[#64748b]'
                    }`}>
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Search Bar */}
        {!isFeedsTab && !isOverviewTab && (
          <div className="flex flex-wrap gap-2 mb-4">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#475569]" />
              <input
                value={filters.search}
                onChange={e => setFilters(f => ({ ...f, search: e.target.value }))}
                placeholder="Search incidents..."
                className="w-full pl-10 pr-4 py-2 bg-[#1e293b] border border-[#334155] rounded-xl text-white placeholder-[#475569] text-sm focus:outline-none focus:border-[#3b82f6]"
              />
            </div>
            <select
              value={filters.severity}
              onChange={e => setFilters(f => ({ ...f, severity: e.target.value }))}
              className="px-3 py-2 bg-[#1e293b] border border-[#334155] rounded-xl text-sm text-[#94a3b8] focus:outline-none focus:border-[#3b82f6]"
            >
              <option value="">All Severities</option>
              <option value="critical">🔴 Critical</option>
              <option value="high">🟠 High</option>
              <option value="medium">🟡 Medium</option>
              <option value="low">🔵 Low</option>
            </select>
          </div>
        )}

        {/* Content Area */}
        {isOverviewTab && (
          <div className="space-y-6">
            {/* Source Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
              {uniqueSources.slice(0, 12).map(source => {
                const stats = getSourceStats(source);
                const iconInfo = getSourceIcon(source);
                const Icon = iconInfo.icon;
                return (
                  <div key={source} className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-xl p-4 hover:border-blue-500/30 transition-all cursor-pointer"
                    onClick={() => {
                      const tab = SOURCE_TABS.find(t => t.source === source);
                      if (tab) setActiveTab(tab.id);
                    }}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <div className={`p-1.5 rounded-lg ${iconInfo.bg}`}>
                        <Icon className={`w-4 h-4 ${iconInfo.color}`} />
                      </div>
                      <span className="text-xs text-[#94a3b8] truncate flex-1">{source}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-xl font-bold text-white">{stats.total}</span>
                      <div className="flex gap-1">
                        {stats.critical > 0 && <span className="w-2 h-2 rounded-full bg-red-500" title={`Critical: ${stats.critical}`} />}
                        {stats.high > 0 && <span className="w-2 h-2 rounded-full bg-orange-500" title={`High: ${stats.high}`} />}
                        {stats.medium > 0 && <span className="w-2 h-2 rounded-full bg-yellow-400" title={`Medium: ${stats.medium}`} />}
                        {stats.low > 0 && <span className="w-2 h-2 rounded-full bg-blue-500" title={`Low: ${stats.low}`} />}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Recent Incidents */}
            <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5">
              <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#3b82f6]" />
                Recent Incidents
              </h3>
              <div className="space-y-2">
                {allIncidents.slice(0, 10).map(incident => (
                  <div
                    key={incident.id}
                    onClick={() => setSelectedIncident(incident)}
                    className="flex items-center gap-3 p-2.5 bg-[#1e293b] rounded-xl hover:bg-[#1e3a5f] transition-colors cursor-pointer"
                  >
                    <span className={`w-2 h-2 rounded-full flex-shrink-0 ${sev(incident.severity).dot}`} />
                    <div className="flex-1 min-w-0">
                      <span className="text-[#94a3b8] text-sm truncate block">{incident.title}</span>
                      <span className="text-[#475569] text-xs">{incident.source} • {incident.published_date?.split('T')[0]}</span>
                    </div>
                    <span className={`text-xs px-2 py-0.5 rounded-full ${sev(incident.severity).bg} ${sev(incident.severity).text}`}>
                      {incident.severity}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {isDarkTab && (
          <div className="space-y-5">
            <div className="bg-gradient-to-br from-purple-900/20 to-black border border-purple-500/20 rounded-2xl p-5">
              <div className="flex items-center gap-3 mb-3">
                <Moon className="w-5 h-5 text-purple-400" />
                <h3 className="text-white font-semibold">Dark Web Intelligence</h3>
                <span className="text-xs px-2 py-0.5 bg-purple-500/20 text-purple-300 border border-purple-500/20 rounded-full">Live</span>
              </div>
              <p className="text-[#64748b] text-sm">Ransomware leaks, dark web forums, and underground market intelligence</p>
            </div>
            <div className="space-y-3">
              {darkwebIncidents.map(incident => (
                <div
                  key={incident.id}
                  onClick={() => setSelectedIncident(incident)}
                  className="bg-[#0d1b2e] border border-purple-500/20 hover:border-purple-400/40 rounded-xl p-4 cursor-pointer transition-all group"
                >
                  <div className="flex items-start gap-3">
                    <div className="p-2 bg-purple-500/10 rounded-lg flex-shrink-0">
                      {incident.source?.includes('Ransom') ? <Skull className="w-4 h-4 text-red-400" /> : <Bug className="w-4 h-4 text-purple-400" />}
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${sev(incident.severity).bg} ${sev(incident.severity).text}`}>
                          {incident.severity?.toUpperCase()}
                        </span>
                        <span className="text-xs text-purple-400/70">{incident.source}</span>
                        <span className="text-xs text-[#334155]">{incident.published_date?.split('T')[0]}</span>
                      </div>
                      <h3 className="text-white font-medium">{incident.title}</h3>
                      <p className="text-[#475569] text-sm line-clamp-2">{incident.description}</p>
                      {incident.indicators?.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {incident.indicators.slice(0, 3).map((ind, i) => (
                            <span key={i} className="text-xs px-2 py-0.5 bg-purple-900/30 border border-purple-500/20 rounded-md text-purple-300 font-mono">
                              {ind}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
              {darkwebIncidents.length === 0 && (
                <div className="text-center py-12 text-[#475569]">
                  <Moon className="w-12 h-12 mx-auto mb-3 opacity-20" />
                  <p>No dark web incidents fetched. Click Refresh All.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {isFeedsTab && (
          <div className="space-y-4">
            <div className="text-xs text-[#475569]">Showing {feeds.length} RSS feeds from {sources?.rss_feeds?.length || 20}+ sources</div>
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {feeds.slice(0, 30).map(feed => (
                <div
                  key={feed.id}
                  onClick={() => router.push(`/threat-intel/feed-detail/${feed.id}`)}
                  className="bg-[#0d1b2e] border border-[#1e3a5f] hover:border-[#3b82f6] rounded-xl p-4 cursor-pointer group transition-all"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-2">
                        <span className="text-xs px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-500">
                          {feed.category === 'news' ? '📰' : feed.category === 'alerts' ? '🚨' : '🕵️'} {feed.category}
                        </span>
                        <span className="text-xs text-[#64748b]">{feed.source}</span>
                        {!feed.is_read && <span className="w-2 h-2 bg-blue-500 rounded-full animate-pulse" />}
                      </div>
                      <h3 className="text-white font-semibold text-sm mb-2 group-hover:text-[#3b82f6] transition-colors line-clamp-2">
                        {feed.title}
                      </h3>
                      {feed.summary && (
                        <p className="text-[#94a3b8] text-xs line-clamp-2"
                          dangerouslySetInnerHTML={{ __html: feed.summary.replace(/<[^>]*>/g, '') }}
                        />
                      )}
                      <div className="flex items-center gap-3 mt-2 text-[#334155] text-xs">
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{feed.published_date?.split('T')[0]}</span>
                      </div>
                    </div>
                    <ExternalLink className="w-4 h-4 text-[#334155] group-hover:text-[#3b82f6] flex-shrink-0 ml-2" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Source-specific tabs */}
        {!isOverviewTab && !isDarkTab && !isFeedsTab && currentTab && currentTab.source && (
          <div className="space-y-4">
            {/* Source header */}
            <div className="flex items-center gap-3 mb-4">
              {(() => {
                const iconInfo = getSourceIcon(currentTab.source || '');
                const Icon = iconInfo.icon;
                return (
                  <div className={`p-2.5 rounded-xl ${iconInfo.bg}`}>
                    <Icon className={`w-6 h-6 ${iconInfo.color}`} />
                  </div>
                );
              })()}
              <div>
                <h2 className="text-white font-bold text-xl">{currentTab.source}</h2>
                <p className="text-[#64748b] text-sm">{currentIncidents.length} incidents from this source</p>
              </div>
              {(() => {
                const stats = getSourceStats(currentTab.source || '');
                return (
                  <div className="ml-auto flex gap-2">
                    {stats.critical > 0 && <span className="text-xs px-2 py-1 bg-red-500/20 text-red-400 rounded-full">🔴 {stats.critical}</span>}
                    {stats.high > 0 && <span className="text-xs px-2 py-1 bg-orange-500/20 text-orange-400 rounded-full">🟠 {stats.high}</span>}
                    {stats.medium > 0 && <span className="text-xs px-2 py-1 bg-yellow-500/20 text-yellow-400 rounded-full">🟡 {stats.medium}</span>}
                    {stats.low > 0 && <span className="text-xs px-2 py-1 bg-blue-500/20 text-blue-400 rounded-full">🔵 {stats.low}</span>}
                  </div>
                );
              })()}
            </div>

            {/* Incidents list */}
            <div className="space-y-2">
              {currentIncidents.map(incident => (
                <div
                  key={incident.id}
                  onClick={() => setSelectedIncident(incident)}
                  className="bg-[#0d1b2e] border border-[#1e3a5f] hover:border-[#3b82f6]/40 rounded-xl p-4 cursor-pointer transition-all group"
                >
                  <div className="flex items-start gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className={`text-xs px-2 py-0.5 rounded-full ${sev(incident.severity).bg} ${sev(incident.severity).text}`}>
                          {incident.severity?.toUpperCase()}
                        </span>
                        <span className="text-xs text-[#475569]">{incident.published_date?.split('T')[0]}</span>
                      </div>
                      <h3 className="text-white font-medium mb-1">{incident.title}</h3>
                      <p className="text-[#475569] text-sm line-clamp-2">{incident.description}</p>
                      {incident.indicators?.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {incident.indicators.slice(0, 3).map((ind, i) => (
                            <span key={i} className="text-xs px-2 py-0.5 bg-[#1e3a5f] border border-[#334155] rounded-md text-[#64748b] font-mono">
                              {ind}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    <ExternalLink className="w-4 h-4 text-[#334155] group-hover:text-[#3b82f6] flex-shrink-0 mt-1" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
