'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import Layout from '@/components/Layout';
import {
  ArrowLeft, Shield, AlertTriangle, Globe, Clock,
  ExternalLink, Download, Copy, Check, Filter
} from 'lucide-react';
import toast from 'react-hot-toast';

const SEV_COLORS: Record<string, string> = {
  critical: 'bg-red-500/15 text-red-400 border-red-500/30',
  high: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  medium: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30',
  low: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
};

const SEV_ICONS: Record<string, string> = {
  critical: '🔴',
  high: '🟠',
  medium: '🟡',
  low: '🔵',
};

const SOURCE_ICONS: Record<string, string> = {
  'NVD': '🛡️',
  'AlienVault OTX': '👽',
  'AbuseIPDB': '🚫',
  'VirusTotal': '🧬',
  'Shodan': '🔭',
  'URLScan': '🔍',
  'MalwareBazaar': '💀',
  'ThreatFox': '🦊',
  'URLhaus': '🕸️',
  'RansomWatch (Dark Web)': '🌑',
  'RansomLook (Dark Web)': '🌑',
  'GreyNoise': '📡',
  'OpenPhish': '🎣',
  'Feodo Tracker': '🤖',
  'SSL Blacklist (abuse.ch)': '🔐',
  'CISA Alerts': '🇺🇸',
  'SANS ISC': '📻',
  'NCSC UK': '🇬🇧',
};

const srcIcon = (s: string) => SOURCE_ICONS[s] || '📄';

export default function SourceDetailPage() {
  const params = useParams();
  const router = useRouter();
  const sourceName = decodeURIComponent(params.slug as string);
  
  const [incidents, setIncidents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({ total: 0, critical: 0, high: 0, medium: 0, low: 0 });
  
  useEffect(() => {
    fetchSourceData();
  }, [sourceName]);
  
  const fetchSourceData = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/api/v1/threat-intel/incidents?source=${encodeURIComponent(sourceName)}&limit=500`);
      const data = res.data.incidents || [];
      setIncidents(data);
      
      const critical = data.filter((i: any) => i.severity === 'critical').length;
      const high = data.filter((i: any) => i.severity === 'high').length;
      const medium = data.filter((i: any) => i.severity === 'medium').length;
      const low = data.filter((i: any) => i.severity === 'low').length;
      
      setStats({ total: data.length, critical, high, medium, low });
    } catch (error) {
      toast.error('Failed to load source data');
    } finally {
      setLoading(false);
    }
  };
  
  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-96">
          <div className="text-[#64748b]">Loading...</div>
        </div>
      </Layout>
    );
  }
  
  return (
    <Layout>
      <div className="max-w-[1400px] mx-auto p-6 space-y-5">
        <button onClick={() => router.back()} className="flex items-center gap-2 text-[#64748b] hover:text-white transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Threat Intel
        </button>
        
        <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-6">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-4">
              <div className="text-5xl">{srcIcon(sourceName)}</div>
              <div>
                <h1 className="text-2xl font-bold text-white">{sourceName}</h1>
                <p className="text-[#64748b]">{stats.total} incidents</p>
              </div>
            </div>
            <div className="flex gap-3">
              <div className="bg-red-500/10 border border-red-500/20 rounded-xl px-4 py-2 text-center">
                <div className="text-red-400 font-bold">{stats.critical}</div>
                <div className="text-xs text-[#64748b]">Critical</div>
              </div>
              <div className="bg-orange-500/10 border border-orange-500/20 rounded-xl px-4 py-2 text-center">
                <div className="text-orange-400 font-bold">{stats.high}</div>
                <div className="text-xs text-[#64748b]">High</div>
              </div>
              <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-xl px-4 py-2 text-center">
                <div className="text-yellow-400 font-bold">{stats.medium}</div>
                <div className="text-xs text-[#64748b]">Medium</div>
              </div>
              <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl px-4 py-2 text-center">
                <div className="text-blue-400 font-bold">{stats.low}</div>
                <div className="text-xs text-[#64748b]">Low</div>
              </div>
            </div>
          </div>
        </div>
        
        <div className="space-y-2">
          {incidents.map((incident: any) => (
            <div key={incident.id} onClick={() => router.push(`/threat-intel/incident/${incident.id}`)}
              className="bg-[#0d1b2e] border border-[#1e3a5f] hover:border-[#3b82f6]/40 rounded-xl p-3 cursor-pointer transition-all group">
              <div className="flex items-center gap-3">
                <span className={SEV_COLORS[incident.severity] || SEV_COLORS.low}>
                  {SEV_ICONS[incident.severity] || '🔵'} {incident.severity?.toUpperCase()}
                </span>
                <span className="text-[#e2e8f0] text-sm flex-1">{incident.title}</span>
                <span className="text-xs text-[#475569]">{incident.published_date?.split('T')[0]}</span>
                <ExternalLink className="w-3.5 h-3.5 text-[#334155] group-hover:text-[#3b82f6] transition-colors flex-shrink-0" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </Layout>
  );
}
