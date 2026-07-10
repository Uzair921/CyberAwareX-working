'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import {
  ArrowLeft, ExternalLink, Shield, AlertTriangle, Globe,
  Clock, FileText, Hash, Link2, Mail, Target, Zap,
  Users, Calendar, BarChart2, Info, Flag, BookOpen,
  Download, Sparkles, AlertCircle
} from 'lucide-react';
import toast from 'react-hot-toast';

const SEV_COLORS: Record<string, string> = {
  critical: 'bg-red-500/15 text-red-400 border-red-500/30',
  high: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  medium: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30',
  low: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
};

function Badge({ label, variant }: { label: string; variant?: string }) {
  const cls = variant ? SEV_COLORS[variant] : 'bg-blue-500/15 text-blue-400 border-blue-500/30';
  return <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${cls}`}>{label}</span>;
}

export default function IncidentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const incidentId = params.id as string;

  const [incident, setIncident] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<any>(null);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        const res = await api.get('/api/v1/threat-intel/incidents?limit=500');
        const inc = res.data.incidents?.find((i: any) => i.id === incidentId);
        if (inc) {
          setIncident(inc);
          try {
            const reportRes = await api.get(`/api/v1/threat-intel/incident/${incidentId}/report`);
            setReport(reportRes.data);
          } catch (e) {
            console.log('Report not available');
          }
        } else {
          toast.error('Incident not found');
        }
      } catch (error) {
        toast.error('Failed to load incident details');
      } finally {
        setLoading(false);
      }
    };
    if (incidentId) fetchData();
  }, [incidentId]);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-3">
        <div className="w-8 h-8 border-2 border-[#3b82f6] border-t-transparent rounded-full animate-spin" />
        <div className="text-[#64748b] text-sm">Loading incident details...</div>
      </div>
    );
  }

  if (!incident) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4">
        <AlertCircle className="w-12 h-12 text-red-400" />
        <p className="text-red-400 font-semibold">Incident not found</p>
        <button onClick={() => router.push('/threat-intel')}
          className="px-4 py-2 bg-[#1e293b] text-[#94a3b8] rounded-xl hover:text-white transition-colors text-sm">
          ← Back to Threat Intelligence
        </button>
      </div>
    );
  }

  const sev = incident.severity?.toLowerCase() || 'low';

  return (
    <div className="max-w-[1400px] mx-auto p-6 space-y-5">
      <div className="flex items-center gap-4">
        <button onClick={() => router.back()} className="text-[#64748b] hover:text-white transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex-1">
          <div className="flex items-center gap-2 flex-wrap mb-2">
            <Badge label={incident.severity?.toUpperCase()} variant={sev} />
            <span className="text-xs text-[#475569]">{incident.source}</span>
            <span className="text-xs text-[#475569]">{incident.published_date?.split('T')[0]}</span>
            {incident.is_darkweb && <Badge label="Dark Web" variant="purple" />}
          </div>
          <h1 className="text-2xl font-bold text-white leading-snug">{incident.title}</h1>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5">
            <h3 className="text-white font-semibold mb-3">Description</h3>
            <p className="text-[#94a3b8] text-sm leading-relaxed whitespace-pre-wrap">{incident.description}</p>
          </div>

          {incident.indicators?.length > 0 && (
            <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5">
              <h3 className="text-white font-semibold mb-3">Indicators</h3>
              <div className="flex flex-wrap gap-2">
                {incident.indicators.map((ind: string, i: number) => (
                  <span key={i} className="px-2.5 py-1 bg-[#1e293b] border border-[#334155] rounded-lg text-xs text-[#94a3b8] font-mono">{ind}</span>
                ))}
              </div>
            </div>
          )}

          {report?.report && (
            <div className="bg-[#0a1628] border border-[#1e3a5f] rounded-xl p-4 max-h-96 overflow-y-auto">
              <h3 className="text-white font-semibold mb-3">Report</h3>
              <pre className="text-[#94a3b8] text-xs font-mono leading-relaxed whitespace-pre-wrap">{report.report}</pre>
            </div>
          )}
        </div>

        <div className="space-y-5">
          <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5">
            <h3 className="text-white font-semibold mb-3">Details</h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between py-1.5 border-b border-[#1e3a5f]">
                <span className="text-[#64748b]">Severity</span>
                <span className={`font-bold ${sev === 'critical' ? 'text-red-400' : sev === 'high' ? 'text-orange-400' : sev === 'medium' ? 'text-yellow-400' : 'text-blue-400'}`}>
                  {incident.severity?.toUpperCase()}
                </span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#1e3a5f]">
                <span className="text-[#64748b]">Source</span>
                <span className="text-[#94a3b8]">{incident.source}</span>
              </div>
              <div className="flex justify-between py-1.5 border-b border-[#1e3a5f]">
                <span className="text-[#64748b]">Status</span>
                <span className="text-[#94a3b8]">{incident.status || 'Active'}</span>
              </div>
              <div className="flex justify-between py-1.5">
                <span className="text-[#64748b]">Published</span>
                <span className="text-[#94a3b8]">{incident.published_date?.split('T')[0]}</span>
              </div>
            </div>
          </div>

          {incident.source_url && incident.source_url.startsWith('http') && (
            <a href={incident.source_url} target="_blank" rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-[#3b82f6] hover:text-[#60a5fa] text-sm transition-colors">
              <ExternalLink className="w-3 h-3" /> View on OTX
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
