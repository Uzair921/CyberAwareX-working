'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import WorldMap from '@/components/ThreatIntel/WorldMap';
import LiveMapView from '@/components/ThreatIntel/LiveMapView';
import {
  Shield, AlertTriangle, Globe, Search, Clock, ExternalLink,
  Activity, RefreshCw, Database, FileText, Rss, Brain,
  Target, Zap, Server, AlertCircle, CheckCircle,
  Moon, Skull, Bug, Hash, Link2, Mail,
  ArrowUp, ArrowDown, SlidersHorizontal,
  Calendar, Tag, Info, Users, Flag, Layers,
  PieChart, BarChart2, LineChart, Network,
  Radar, Eye, Radio, ShieldCheck, ShieldAlert,
  Wifi, Cloud, Lock, Key, BookOpen, File,
  List, Grid, Menu, Settings, User, Home,
  ChevronLeft, ChevronRight, BarChart3,
  TrendingUp, TrendingDown, Minus, Copy,
  Link, ExternalLink as ExternalLinkIcon,
  Map, MapPin, Compass, Activity as ActivityIcon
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

// Source Icons
const SOURCE_ICONS: Record<string, { icon: any; color: string; bg: string }> = {
  'AbuseIPDB': { icon: ShieldCheck, color: 'text-red-400', bg: 'bg-red-500/10' },
  'OpenPhish': { icon: Globe, color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
  'RansomLook (Dark Web)': { icon: Moon, color: 'text-purple-400', bg: 'bg-purple-500/10' },
  'NVD': { icon: Shield, color: 'text-blue-400', bg: 'bg-blue-500/10' },
  'AlienVault OTX': { icon: Radar, color: 'text-green-400', bg: 'bg-green-500/10' },
  'Feodo Tracker': { icon: Network, color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
};

function getSourceIcon(source: string) {
  for (const [key, value] of Object.entries(SOURCE_ICONS)) {
    if (source.includes(key) || key.includes(source)) return value;
  }
  return { icon: Database, color: 'text-gray-400', bg: 'bg-gray-500/10' };
}

// Stat Card Component
function StatCard({ label, value, color = 'text-white', icon: Icon, trend, sub }: any) {
  return (
    <div className="bg-[#0f1929] border border-[#1e3a5f]/60 rounded-xl p-4 hover:border-[#3b82f6]/40 transition-all group">
      <div className="flex items-center justify-between">
        <span className="text-[#64748b] text-xs font-medium uppercase tracking-wide">{label}</span>
        {Icon && <Icon className="w-4 h-4 text-[#334155] group-hover:text-[#3b82f6] transition-colors" />}
      </div>
      <div className={`text-2xl font-bold font-mono ${color}`}>{value ?? '—'}</div>
      {sub && <div className="text-[10px] text-[#475569]">{sub}</div>}
      {trend !== undefined && trend !== null && (
        <span className={`text-xs flex items-center gap-0.5 ${trend > 0 ? 'text-red-400' : trend < 0 ? 'text-green-400' : 'text-[#475569]'}`}>
          {trend > 0 ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />}
          {Math.abs(trend)}%
        </span>
      )}
    </div>
  );
}

// Source Card Component
function SourceCard({ source, count, onClick, iconInfo }: any) {
  const Icon = iconInfo.icon;

  return (
    <div
      onClick={onClick}
      className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-xl p-4 hover:border-[#3b82f6]/40 transition-all cursor-pointer group hover:scale-[1.02] hover:shadow-lg hover:shadow-[#3b82f6]/10"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className={`p-2 rounded-lg ${iconInfo.bg}`}>
            <Icon className={`w-5 h-5 ${iconInfo.color}`} />
          </div>
          <div>
            <div className="text-sm text-white font-medium">{source}</div>
            <div className="text-xs text-[#64748b]">{count} incidents</div>
          </div>
        </div>
        <div className="text-xl font-bold text-white">{count}</div>
      </div>
    </div>
  );
}

export default function ThreatIntelPage() {
  const router = useRouter();
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [feeds, setFeeds] = useState<Feed[]>([]);
  const [darkwebIncidents, setDarkwebIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState<any>(null);
  const [sourceStats, setSourceStats] = useState<Record<string, number>>({});
  const [topIocs, setTopIocs] = useState<any>(null);
  const [geoData, setGeoData] = useState<any[]>([]);
  const [geoFlows, setGeoFlows] = useState<any[]>([]);
  const [liveCount, setLiveCount] = useState(0);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [filters, setFilters] = useState({ search: '', severity: '', source: '' });
  const [showAllSources, setShowAllSources] = useState(false);
  const [groupBy, setGroupBy] = useState('none');

  // Pagination for feeds
  const [feedPage, setFeedPage] = useState(1);
  const [feedLimit, setFeedLimit] = useState(50);

  // Fetch all data
  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (filters.search) params.set('search', filters.search);
      if (filters.severity) params.set('severity', filters.severity);
      if (filters.source) params.set('source', filters.source);
      params.set('limit', '500');

      const [statsRes, incRes, feedRes, darkRes, geoRes] = await Promise.all([
        api.get('/api/v1/threat-intel/stats'),
        api.get(`/api/v1/threat-intel/incidents?${params}`),
        api.get('/api/v1/threat-intel/feeds?limit=500'),
        api.get('/api/v1/threat-intel/darkweb?limit=200'),
        api.get('/api/v1/geo/attack-data?hours=24'),
      ]);

      setStats(statsRes.data);
      setIncidents(incRes.data.incidents || []);
      setFeeds(feedRes.data.feeds || []);
      setDarkwebIncidents(darkRes.data.incidents || []);

      if (geoRes.data) {
        setGeoData(geoRes.data.countries || []);
        setGeoFlows(geoRes.data.flows || []);
        setLiveCount(geoRes.data.live_count || 0);
      }

      if (incRes.data.incidents) {
        const srcStats: Record<string, number> = {};
        incRes.data.incidents.forEach((inc: any) => {
          const src = inc.source || 'Unknown';
          srcStats[src] = (srcStats[src] || 0) + 1;
        });
        setSourceStats(srcStats);

        const iocs: Record<string, any> = {};
        const ipPattern = /\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b/g;
        const domainPattern = /\b(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}\b/g;

        incRes.data.incidents.forEach((inc: any) => {
          const text = (inc.description || '') + ' ' + (inc.indicators || []).join(' ');
          const ips = text.match(ipPattern) || [];
          const domains = text.match(domainPattern) || [];

          ips.forEach((ip: string) => {
            if (!ip.startsWith('0.') && !ip.startsWith('127.') && !ip.startsWith('255.')) {
              iocs[ip] = (iocs[ip] || 0) + 1;
            }
          });
          domains.forEach((d: string) => {
            if (d.length > 5) iocs[d] = (iocs[d] || 0) + 1;
          });
        });

        const sortedIocs = Object.entries(iocs)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 10)
          .map(([value, count]) => ({ value, count }));

        setTopIocs(sortedIocs);
      }
    } catch (error) {
      console.error('Failed to fetch threat intel:', error);
      toast.error('Failed to load threat intelligence');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchAll();

    const interval = setInterval(() => {
      fetchAll();
    }, 30000);

    return () => clearInterval(interval);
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

  // Pagination for feeds
  const totalFeeds = feeds.length;
  const totalFeedPages = Math.ceil(totalFeeds / feedLimit);
  const paginatedFeeds = feeds.slice((feedPage - 1) * feedLimit, feedPage * feedLimit);

  // Group incidents for Incidents tab
  const getGroupedIncidents = () => {
    if (groupBy === 'none') return { 'All': incidents };

    const groups: Record<string, Incident[]> = {};
    incidents.forEach(inc => {
      let key = 'Unknown';
      if (groupBy === 'severity') key = inc.severity || 'unknown';
      else if (groupBy === 'source') key = inc.source || 'Unknown';
      else if (groupBy === 'ioc') {
        const text = (inc.description || '') + ' ' + (inc.indicators || []).join(' ');
        if (/\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b/.test(text)) key = 'IP Addresses';
        else if (/[a-zA-Z0-9-]+\.(com|net|org|io)/.test(text)) key = 'Domains';
        else if (/https?:\/\//.test(text)) key = 'URLs';
        else if (/[a-fA-F0-9]{32,64}/.test(text)) key = 'Hashes';
        else key = 'Other IOCs';
      }
      if (!groups[key]) groups[key] = [];
      groups[key].push(inc);
    });
    return groups;
  };

  const groupedIncidents = getGroupedIncidents();
  const totalSources = Object.keys(sourceStats).length;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-3">
        <div className="w-8 h-8 border-2 border-[#3b82f6] border-t-transparent rounded-full animate-spin" />
        <div className="text-[#64748b] text-sm">Loading threat intelligence...</div>
      </div>
    );
  }

  return (
    <div className="p-6 min-h-screen bg-[#080f1a] text-white">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2 bg-blue-500/10 rounded-xl border border-blue-500/20">
              <Shield className="w-6 h-6 text-[#3b82f6]" />
            </div>
            <h1 className="text-2xl font-bold text-white">Threat Intelligence</h1>
            <span className="px-2 py-0.5 bg-green-500/10 text-green-400 text-xs rounded-full border border-green-500/20 animate-pulse">LIVE</span>
            <span className="px-2 py-0.5 bg-red-500/10 text-red-400 text-xs rounded-full border border-red-500/20 animate-pulse">
              {liveCount} Live Attacks
            </span>
            <span className="px-2 py-0.5 bg-purple-500/10 text-purple-400 text-xs rounded-full border border-purple-500/20">{totalSources} Sources</span>
          </div>
          <p className="text-[#475569] text-sm ml-[52px]">
            {incidents.length} incidents • {feeds.length} feeds • {darkwebIncidents.length} dark web • {totalSources} active sources
          </p>
        </div>
        <button onClick={handleRefresh} disabled={refreshing}
          className="flex items-center gap-2 px-4 py-2 bg-[#3b82f6] hover:bg-[#2563eb] text-white rounded-xl text-sm font-semibold transition-all disabled:opacity-60">
          <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
          {refreshing ? 'Fetching...' : 'Refresh All'}
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3 mb-6">
        <StatCard label="Total Incidents" value={incidents.length} icon={Database} color="text-white" />
        <StatCard label="Critical" value={stats?.stats?.critical || 0} icon={AlertTriangle} color="text-red-400" trend={stats?.stats?.trend_pct} />
        <StatCard label="High" value={stats?.stats?.high || 0} icon={Zap} color="text-orange-400" />
        <StatCard label="Dark Web" value={darkwebIncidents.length} icon={Moon} color="text-purple-400" />
        <StatCard label="Feeds" value={feeds.length} icon={Rss} color="text-green-400" />
        <StatCard label="Sources" value={totalSources} icon={Layers} color="text-cyan-400" />
      </div>

      {/* All Sources Grid */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-white font-semibold flex items-center gap-2">
            <Database className="w-4 h-4 text-[#3b82f6]" />
            All Data Sources ({totalSources} Active)
          </h3>
          <button
            onClick={() => setShowAllSources(!showAllSources)}
            className="text-xs text-[#3b82f6] hover:text-[#60a5fa] transition-colors"
          >
            {showAllSources ? 'Show Less' : 'Show All'}
          </button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6 gap-3">
          {Object.entries(sourceStats)
            .sort((a, b) => b[1] - a[1])
            .slice(0, showAllSources ? 100 : 12)
            .map(([source, count]) => {
              const iconInfo = getSourceIcon(source);
              return (
                <SourceCard
                  key={source}
                  source={source}
                  count={count}
                  iconInfo={iconInfo}
                  onClick={() => router.push(`/threat-intel/source?id=${encodeURIComponent(source)}`)}
                />
              );
            })}
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-[#1e3a5f] mb-6 overflow-x-auto">
        <div className="flex gap-0.5 min-w-max">
          {[
            { id: 'dashboard', label: '📊 Dashboard', icon: PieChart },
            { id: 'livemap', label: '🌍 Live Map', icon: Globe, badge: null },
            { id: 'incidents', label: '📡 Incidents', icon: AlertTriangle, badge: incidents.length },
            { id: 'darkweb', label: '🌑 Dark Web', icon: Moon, badge: darkwebIncidents.length, danger: true },
            { id: 'feeds', label: '📰 Threat Feeds', icon: Rss, badge: feeds.length },
            { id: 'analysis', label: '🔍 Analysis', icon: Search, badge: null },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setFeedPage(1);
                if (tab.id === 'analysis') {
                  router.push('/threat-intel/analysis');
                }
              }}
              className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-all whitespace-nowrap ${
                activeTab === tab.id
                  ? tab.danger ? 'text-purple-400 border-purple-400' : 'text-[#3b82f6] border-[#3b82f6]'
                  : 'text-[#64748b] border-transparent hover:text-[#94a3b8]'
              }`}
            >
              <tab.icon className="w-4 h-4" />
              {tab.label}
              {tab.badge > 0 && (
                <span className={`text-xs px-1.5 py-0.5 rounded-full font-mono ${
                  activeTab === tab.id ? (tab.danger ? 'bg-purple-500/20 text-purple-400' : 'bg-[#3b82f6]/20 text-[#3b82f6]') : 'bg-[#1e293b] text-[#64748b]'
                }`}>
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* ============================================================ */}
      {/* LIVE MAP TAB - Animated Attack Map */}
      {/* ============================================================ */}
      {activeTab === 'livemap' && (
        <div className="w-full">
          <LiveMapView />
        </div>
      )}

      {/* ============================================================ */}
      {/* DASHBOARD TAB - Enhanced with World Map */}
      {/* ============================================================ */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* AI Summary */}
          <div className="bg-gradient-to-br from-purple-900/20 to-indigo-900/20 border border-purple-500/20 rounded-2xl p-5">
            <div className="flex items-center gap-3 mb-3">
              <Brain className="w-5 h-5 text-purple-400" />
              <h3 className="text-white font-semibold">AI Executive Summary</h3>
              <span className="text-xs px-2 py-0.5 bg-purple-500/20 text-purple-300 border border-purple-500/20 rounded-full">AI Generated</span>
            </div>
            <p className="text-[#94a3b8] text-sm">
              Currently monitoring <strong className="text-white">{incidents.length}</strong> incidents across <strong className="text-white">{totalSources}</strong> active sources.
              Critical: <span className="text-red-400">{stats?.stats?.critical || 0}</span> |
              High: <span className="text-orange-400">{stats?.stats?.high || 0}</span> |
              Dark Web: <span className="text-purple-400">{darkwebIncidents.length}</span> incidents.
              {topIocs && topIocs.length > 0 && ` Top IOC: ${topIocs[0]?.value} (${topIocs[0]?.count}x)`}
              <span className="block mt-2 text-green-400">🟢 {liveCount} live attacks detected in the last hour</span>
            </p>
          </div>

          {/* World Map Section - Full Width */}
          <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-white font-semibold flex items-center gap-2">
                <Globe className="w-5 h-5 text-[#3b82f6]" />
                Live Attack Map
                <span className="text-xs text-green-400 animate-pulse ml-2">● LIVE</span>
              </h3>
              <div className="flex items-center gap-2">
                <div className="flex items-center gap-1 text-xs text-[#64748b]">
                  <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
                  <span>Critical</span>
                </div>
                <div className="flex items-center gap-1 text-xs text-[#64748b]">
                  <span className="w-2 h-2 bg-orange-500 rounded-full"></span>
                  <span>High</span>
                </div>
                <div className="flex items-center gap-1 text-xs text-[#64748b]">
                  <span className="w-2 h-2 bg-blue-500 rounded-full"></span>
                  <span>Other</span>
                </div>
              </div>
            </div>
            <WorldMap
              data={geoData}
              flows={geoFlows}
              liveCount={liveCount}
              onCountryClick={(code) => {
                toast.info(`Showing attacks from ${code}`);
                const filtered = incidents.filter(i =>
                  i.description?.includes(`Country: ${code}`)
                );
                if (filtered.length > 0) {
                  setIncidents(filtered);
                  setActiveTab('incidents');
                }
              }}
            />
            <div className="flex justify-between mt-3 text-xs text-[#475569]">
              <span>🌍 {geoData.length} countries affected</span>
              <span>🔄 Auto-refreshes every 30 seconds</span>
              <span>📊 {incidents.length} total attacks mapped</span>
            </div>
          </div>

          {/* Source Stats + Top IOCs Row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-1 bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5">
              <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
                <Database className="w-4 h-4 text-[#3b82f6]" />
                Source Statistics
              </h3>
              <div className="space-y-2">
                {Object.entries(sourceStats)
                  .sort((a, b) => b[1] - a[1])
                  .slice(0, 8)
                  .map(([source, count]) => {
                    const iconInfo = getSourceIcon(source);
                    const Icon = iconInfo.icon;
                    return (
                      <div key={source} className="bg-[#1e293b] rounded-lg p-2 flex items-center justify-between hover:bg-[#1e3a5f] transition-colors cursor-pointer"
                        onClick={() => router.push(`/threat-intel/source?id=${encodeURIComponent(source)}`)}>
                        <div className="flex items-center gap-2">
                          <div className={`p-1 rounded ${iconInfo.bg}`}>
                            <Icon className={`w-3 h-3 ${iconInfo.color}`} />
                          </div>
                          <span className="text-xs text-[#94a3b8] truncate max-w-[100px]">{source}</span>
                        </div>
                        <span className="text-sm font-bold text-white">{count}</span>
                      </div>
                    );
                  })}
              </div>
            </div>

            <div className="lg:col-span-2 bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <h3 className="text-white font-semibold mb-3 flex items-center gap-2">
                    <Target className="w-4 h-4 text-red-400" />
                    Top IPs
                  </h3>
                  <div className="space-y-2">
                    {topIocs?.filter((item: any) => /\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b/.test(item.value)).slice(0, 5).map((item: any, idx: number) => (
                      <div key={idx} className="flex items-center justify-between p-2 bg-[#1e293b] rounded-lg">
                        <span className="text-xs text-[#94a3b8] font-mono truncate max-w-[120px]">{item.value}</span>
                        <span className="text-xs text-[#64748b] font-bold">{item.count}x</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="text-white font-semibold mb-3 flex items-center gap-2">
                    <Link2 className="w-4 h-4 text-blue-400" />
                    Top Domains
                  </h3>
                  <div className="space-y-2">
                    {topIocs?.filter((item: any) => /[a-zA-Z0-9-]+\.(com|net|org|io)/.test(item.value)).slice(0, 5).map((item: any, idx: number) => (
                      <div key={idx} className="flex items-center justify-between p-2 bg-[#1e293b] rounded-lg">
                        <span className="text-xs text-[#94a3b8] font-mono truncate max-w-[120px]">{item.value}</span>
                        <span className="text-xs text-[#64748b] font-bold">{item.count}x</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Recent Incidents */}
          <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5">
            <h3 className="text-white font-semibold mb-4 flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#3b82f6]" />
              Recent Incidents
            </h3>
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {incidents.slice(0, 8).map(incident => (
                <div
                  key={incident.id}
                  onClick={() => router.push(`/threat-intel/incident/${incident.id}`)}
                  className="flex items-center gap-3 p-2 bg-[#1e293b] rounded-lg hover:bg-[#1e3a5f] transition-colors cursor-pointer"
                >
                  <span className={`w-2 h-2 rounded-full flex-shrink-0 ${sev(incident.severity).dot}`} />
                  <div className="flex-1 min-w-0">
                    <span className="text-xs text-[#94a3b8] truncate block">{incident.title}</span>
                    <span className="text-[10px] text-[#475569]">{incident.source}</span>
                  </div>
                  <span className={`text-[10px] px-1.5 py-0.5 rounded ${sev(incident.severity).bg} ${sev(incident.severity).text}`}>
                    {incident.severity}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* INCIDENTS TAB */}
      {/* ============================================================ */}
      {activeTab === 'incidents' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2 bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-4">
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
            <select
              value={filters.source}
              onChange={e => setFilters(f => ({ ...f, source: e.target.value }))}
              className="px-3 py-2 bg-[#1e293b] border border-[#334155] rounded-xl text-sm text-[#94a3b8] focus:outline-none focus:border-[#3b82f6]"
            >
              <option value="">All Sources</option>
              {Object.keys(sourceStats).map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select
              value={groupBy}
              onChange={e => setGroupBy(e.target.value)}
              className="px-3 py-2 bg-[#1e293b] border border-[#334155] rounded-xl text-sm text-[#94a3b8] focus:outline-none focus:border-[#3b82f6]"
            >
              <option value="none">No Grouping</option>
              <option value="severity">Group by Severity</option>
              <option value="source">Group by Source</option>
              <option value="ioc">Group by IOC Type</option>
            </select>
          </div>

          {Object.entries(groupedIncidents).map(([group, items]) => {
            if (items.length === 0) return null;
            return (
              <div key={group}>
                {group !== 'All' && (
                  <div className="flex items-center gap-2 mb-2 mt-4">
                    <div className="h-px flex-1 bg-[#1e3a5f]" />
                    <span className="text-xs text-[#64748b] font-medium uppercase px-2">{group} ({items.length})</span>
                    <div className="h-px flex-1 bg-[#1e3a5f]" />
                  </div>
                )}
                <div className="space-y-2">
                  {items.map(incident => (
                    <div
                      key={incident.id}
                      onClick={() => router.push(`/threat-intel/incident/${incident.id}`)}
                      className="bg-[#0d1b2e] border border-[#1e3a5f] hover:border-[#3b82f6]/40 rounded-xl p-4 cursor-pointer transition-all group"
                    >
                      <div className="flex items-start gap-4">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap mb-1">
                            <span className={`text-xs px-2 py-0.5 rounded-full ${sev(incident.severity).bg} ${sev(incident.severity).text}`}>
                              {incident.severity?.toUpperCase()}
                            </span>
                            <span className="text-xs text-[#475569]">{incident.source}</span>
                            <span className="text-xs text-[#334155]">{incident.published_date?.split('T')[0]}</span>
                          </div>
                          <h3 className="text-white font-medium mb-1">{incident.title}</h3>
                          <p className="text-[#475569] text-sm line-clamp-2">{incident.description}</p>
                        </div>
                        <ExternalLink className="w-4 h-4 text-[#334155] group-hover:text-[#3b82f6] flex-shrink-0 mt-1" />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ============================================================ */}
      {/* DARK WEB TAB */}
      {/* ============================================================ */}
      {activeTab === 'darkweb' && (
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
                onClick={() => router.push(`/threat-intel/incident/${incident.id}`)}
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
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* FEEDS TAB */}
      {/* ============================================================ */}
      {activeTab === 'feeds' && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#475569]" />
              <input
                value={filters.search}
                onChange={e => setFilters(f => ({ ...f, search: e.target.value }))}
                placeholder="Search feeds..."
                className="w-full pl-10 pr-4 py-2 bg-[#1e293b] border border-[#334155] rounded-xl text-white placeholder-[#475569] text-sm focus:outline-none focus:border-[#3b82f6]"
              />
            </div>
            <select
              value={filters.source}
              onChange={e => setFilters(f => ({ ...f, source: e.target.value }))}
              className="px-3 py-2 bg-[#1e293b] border border-[#334155] rounded-xl text-sm text-[#94a3b8]"
            >
              <option value="">All Sources</option>
              {[...new Set(feeds.map(f => f.source))].map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>
            <select
              value={feedLimit}
              onChange={(e) => { setFeedLimit(Number(e.target.value)); setFeedPage(1); }}
              className="px-3 py-2 bg-[#1e293b] border border-[#334155] rounded-xl text-sm text-[#94a3b8]"
            >
              <option value={25}>25 per page</option>
              <option value={50}>50 per page</option>
              <option value={100}>100 per page</option>
              <option value={200}>200 per page</option>
            </select>
          </div>

          <div className="text-xs text-[#475569]">
            Showing {paginatedFeeds.length} of {feeds.length} RSS feeds from {new Set(feeds.map(f => f.source)).size} sources
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {paginatedFeeds.map(feed => (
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

          {totalFeedPages > 1 && (
            <div className="flex items-center justify-center gap-3 pt-4">
              <button
                onClick={() => setFeedPage(p => Math.max(1, p - 1))}
                disabled={feedPage === 1}
                className="px-3 py-1.5 bg-[#1e293b] border border-[#334155] rounded-lg text-[#64748b] hover:text-white disabled:opacity-40 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-sm text-[#64748b]">
                Page {feedPage} of {totalFeedPages}
              </span>
              <button
                onClick={() => setFeedPage(p => Math.min(totalFeedPages, p + 1))}
                disabled={feedPage === totalFeedPages}
                className="px-3 py-1.5 bg-[#1e293b] border border-[#334155] rounded-lg text-[#64748b] hover:text-white disabled:opacity-40 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
