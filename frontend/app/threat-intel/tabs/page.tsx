'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import { Shield, RefreshCw, Loader2, Download } from 'lucide-react';
import toast from 'react-hot-toast';

import ThreatOverviewCards from '@/components/ThreatIntel/ThreatOverviewCards';
import ThreatMap from '@/components/ThreatIntel/ThreatMap';
import ThreatTimeline from '@/components/ThreatIntel/ThreatTimeline';
import IOCTable from '@/components/ThreatIntel/IOCTable';
import CVESection from '@/components/ThreatIntel/CVESection';
import ThreatNews from '../components/ThreatNews';
import ThreatActorPanel from '@/components/ThreatIntel/ThreatActorPanel';
import AptGroupsList from '@/components/ThreatIntel/AptGroupsList';
import RelationshipGraph from '@/components/ThreatIntel/RelationshipGraph';

const TABS = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'iocs', label: 'IOC Intelligence' },
  { id: 'cves', label: 'Vulnerabilities' },
  { id: 'actors', label: 'Threat Actors' },
  { id: 'news', label: 'News Feed' },
];
export default function ThreatIntelTabsPage() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  
  const [tiSettings, setTiSettings] = useState({
    auto_fetch_enabled: true,
    interval_minutes: 60,
    last_fetch_at: null as string | null,
    last_fetch_status: null as string | null,
    last_fetch_message: null as string | null,
  });
  const [savingTi, setSavingTi] = useState(false);

  const loadTiSettings = async () => {
    try {
      const res = await api.get('/api/v1/threat-intel/settings');
      setTiSettings((s) => ({ ...s, ...res.data }));
    } catch (e) {
      console.error(e);
    }
  };

  const saveTiSettings = async () => {
    setSavingTi(true);
    try {
      const res = await api.put('/api/v1/threat-intel/settings', {
        auto_fetch_enabled: tiSettings.auto_fetch_enabled,
        interval_minutes: tiSettings.interval_minutes,
      });
      setTiSettings((s) => ({ ...s, ...res.data }));
    } catch (e) {
      console.error(e);
    } finally {
      setSavingTi(false);
    }
  };

  const [fetchingSources, setFetchingSources] = useState(false);

  const downloadTiPdf = async (path: string, filename: string) => {
    try {
      const res = await api.get(path, { responseType: "blob" as any });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url; a.download = filename; a.click();
      URL.revokeObjectURL(url);
    } catch (e) { console.error(e); }
  };

  const [data, setData] = useState<any>({});
  const visibleRef = useRef(true);

  const fetchData = useCallback(async () => {
    try {
      const [statsRes, incRes, feedRes, darkRes, geoRes] = await Promise.allSettled([
        api.get('/api/v1/threat-intel/stats'),
        api.get('/api/v1/threat-intel/incidents?limit=500'),
        api.get('/api/v1/threat-intel/feeds?limit=500'),
        api.get('/api/v1/threat-intel/darkweb?limit=200'),
        api.get('/api/v1/geo/attack-data?hours=24'),
      ]);

      const incidents = (() => {
        if (incRes.status !== 'fulfilled') return [];
        const d = incRes.value?.data;
        if (Array.isArray(d)) return d;
        if (Array.isArray(d?.incidents)) return d.incidents;
        if (Array.isArray(d?.items)) return d.items;
        return [];
      })();
      const feeds =
        feedRes.status === 'fulfilled' ? feedRes.value.data?.feeds || [] : [];
      const darkweb =
        darkRes.status === 'fulfilled' ? darkRes.value.data?.incidents || [] : [];
      const stats =
        statsRes.status === 'fulfilled' ? statsRes.value.data || {} : {};
      const geo =
        geoRes.status === 'fulfilled' ? geoRes.value.data || {} : {};

      const sourceStats: Record<string, number> = {};
      incidents.forEach((inc: any) => {
        const src = inc.source || 'Unknown';
        sourceStats[src] = (sourceStats[src] || 0) + 1;
      });

      setData({
        incidents,
        feeds,
        darkweb,
        stats,
        sourceStats,
        geoData: geo.countries || [],
        geoFlows: geo.flows || [],
        liveCount: geo.live_count || 0,
        totalSources: Object.keys(sourceStats).length,
      });
    } catch (error) {
      console.error('Failed to fetch threat data:', error);
      toast.error('Failed to load threat intelligence');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTiSettings();
    fetchData();

    const onVis = () => {
      visibleRef.current = document.visibilityState === 'visible';
    };
    document.addEventListener('visibilitychange', onVis);

    const interval = setInterval(() => {
      if (visibleRef.current) fetchData();
    }, 60000); // 60s, only when tab visible

    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, [fetchData]);

  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
    toast.success('Threat intelligence refreshed');
  };

  const handleFetchSources = async () => {
    setFetchingSources(true);
    try {
      const res = await api.post('/api/v1/threat-intel/fetch');
      toast.success(
        `Fetched: ${res.data?.new_incidents ?? 0} incidents, ${res.data?.new_feeds ?? 0} feeds`
      );
      await fetchData();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || 'Fetch failed');
    } finally {
      setFetchingSources(false);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-96">
          <Loader2 className="w-8 h-8 text-[#2563EB] animate-spin" />
          <span className="text-[#94A3B8] text-sm ml-2">Loading threat intelligence...</span>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-[#2563EB]/10 rounded-lg border border-[#2563EB]/20">
              <Shield className="w-5 h-5 text-[#2563EB]" />
            </div>
            <div>
              <h1 className="text-xl font-semibold text-[#E5E7EB]">Threat Intelligence</h1>
              <p className="text-xs text-[#94A3B8]">
                {data.incidents?.length || 0} incidents · {data.feeds?.length || 0} feeds ·{' '}
                {data.darkweb?.length || 0} dark web · {data.totalSources || 0} sources
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={!!tiSettings.auto_fetch_enabled}
                  onChange={(e) =>
                    setTiSettings((s) => ({ ...s, auto_fetch_enabled: e.target.checked }))
                  }
                />
                Auto-update
              </label>
              <select
                className="bg-[#1F2937] border border-[#334155] rounded px-2 py-1 text-white"
                value={tiSettings.interval_minutes}
                onChange={(e) =>
                  setTiSettings((s) => ({
                    ...s,
                    interval_minutes: parseInt(e.target.value, 10),
                  }))
                }
              >
                <option value={15}>Every 15 min</option>
                <option value={30}>Every 30 min</option>
                <option value={60}>Every 60 min</option>
                <option value={120}>Every 2 hours</option>
                <option value={360}>Every 6 hours</option>
                <option value={1440}>Daily</option>
              </select>
              <button
                type="button"
                onClick={saveTiSettings}
                disabled={savingTi}
                className="px-2 py-1 rounded bg-[#334155] text-white hover:bg-[#475569]"
              >
                {savingTi ? "Saving…" : "Save schedule"}
              </button>
              {tiSettings.last_fetch_at && (
                <span className="text-[10px] text-[#64748B]">
                  Last: {new Date(tiSettings.last_fetch_at).toLocaleString()} ·{" "}
                  {tiSettings.last_fetch_status || "—"}
                </span>
              )}
            </div>

<button
              onClick={handleFetchSources}
              disabled={fetchingSources}
              className="px-3 py-1.5 bg-[#0F172A] border border-[#1F2937] hover:border-[#2563EB]/50 text-[#E5E7EB] rounded-md text-xs font-medium transition-colors disabled:opacity-60 flex items-center gap-1.5"
            >
              <Download className={`w-3.5 h-3.5 ${fetchingSources ? 'animate-pulse' : ''}`} />
              {fetchingSources ? 'Fetching…' : 'Fetch sources'}
            </button>
              <button type="button" onClick={() => downloadTiPdf("/api/v1/threat-intel/export/iocs?limit=500", "ioc_report.pdf")}
                className="px-2.5 py-1.5 rounded-md border border-[#334155] text-xs text-[#E5E7EB]">Export IOCs PDF</button>
              <button type="button" onClick={() => downloadTiPdf("/api/v1/threat-intel/export/cves?limit=500", "cve_report.pdf")}
                className="px-2.5 py-1.5 rounded-md border border-[#334155] text-xs text-[#E5E7EB]">Export CVEs PDF</button>

            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="px-3 py-1.5 bg-[#2563EB] hover:bg-[#2563EB]/90 text-white rounded-md text-xs font-medium transition-colors disabled:opacity-60 flex items-center gap-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              {refreshing ? '...' : 'Refresh'}
            </button>
          </div>
        </div>

        <div className="border-b border-[#1F2937]">
          <div className="flex gap-0.5 overflow-x-auto">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2.5 text-xs font-medium border-b-2 transition-all whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'text-[#2563EB] border-[#2563EB]'
                    : 'text-[#94A3B8] border-transparent hover:text-[#E5E7EB]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {activeTab === 'dashboard' && (
          <div className="space-y-5">
            <ThreatOverviewCards data={data} />
            <div className="grid grid-cols-12 gap-5">
              <div className="col-span-12 xl:col-span-8">
                <ThreatMap
                  data={data.geoData}
                  flows={data.geoFlows}
                  liveCount={data.liveCount}
                />
              </div>
              <div className="col-span-12 xl:col-span-4">
                <ThreatTimeline incidents={data.incidents || []} />
              </div>
            </div>
            <IOCTable incidents={data.incidents || []} />
            <div className="grid grid-cols-12 gap-5">
              <div className="col-span-12 xl:col-span-7">
                <CVESection incidents={data.incidents || []} />
              </div>
              <div className="col-span-12 xl:col-span-5">
                <ThreatNews feeds={data.feeds || []} />
              </div>
            </div>
            <div className="grid grid-cols-12 gap-5">
              <div className="col-span-12 xl:col-span-5">
                <ThreatActorPanel />
              </div>
              <div className="col-span-12 xl:col-span-7">
                <RelationshipGraph incidents={data.incidents || []} />
              </div>
            </div>
          </div>
        )}

        {activeTab === 'iocs' && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-[#E5E7EB]">IOC Intelligence</h2>
            <IOCTable incidents={data.incidents || []} />
          </div>
        )}

        {activeTab === 'cves' && (
          <div className="space-y-4">
            <h2 className="text-base font-semibold text-[#E5E7EB]">Vulnerability Intelligence</h2>
            <CVESection incidents={data.incidents || []} />
          </div>
        )}

        {activeTab === 'actors' && (
          <div className="space-y-4">
            <AptGroupsList />
          </div>
        )}

        {activeTab === 'news' && (
          <div className="space-y-4">
            <ThreatNews />
          </div>
        )}
      </div>
    </Layout>
  );
}
