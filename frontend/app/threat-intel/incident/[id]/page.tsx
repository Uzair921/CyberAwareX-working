'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import Layout from '@/components/Layout';
import {
  ArrowLeft, ExternalLink, Shield, AlertTriangle, Globe,
  Clock, FileText, Hash, Link2, Mail, Target, Zap,
  Users, Calendar, BarChart2, Info, Flag, BookOpen,
  Download, Sparkles, Copy, Check, AlertCircle
} from 'lucide-react';
import toast from 'react-hot-toast';

const SEV_COLORS: Record<string, string> = {
  critical: 'bg-red-500/15 text-red-400 border-red-500/30',
  high: 'bg-orange-500/15 text-orange-400 border-orange-500/30',
  medium: 'bg-yellow-500/15 text-yellow-400 border-yellow-500/30',
  low: 'bg-blue-500/15 text-blue-400 border-blue-500/30',
};

function Badge({ label, variant, icon }: { label: string; variant?: string; icon?: any }) {
  const cls = variant ? SEV_COLORS[variant] : 'bg-blue-500/15 text-blue-400 border-blue-500/30';
  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border flex items-center gap-1 ${cls}`}>
      {icon && <span>{icon}</span>}{label}
    </span>
  );
}

function Section({ title, icon: Icon, children, accent = 'blue' }: any) {
  const accents: Record<string, string> = {
    blue: 'text-blue-400 bg-blue-500/10',
    red: 'text-red-400 bg-red-500/10',
    green: 'text-green-400 bg-green-500/10',
    purple: 'text-purple-400 bg-purple-500/10',
    orange: 'text-orange-400 bg-orange-500/10',
    cyan: 'text-cyan-400 bg-cyan-500/10',
    yellow: 'text-yellow-400 bg-yellow-500/10',
  };
  return (
    <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5">
      <div className="flex items-center gap-2.5 mb-4">
        <div className={`p-1.5 rounded-lg ${accents[accent]}`}>
          <Icon className="w-4 h-4" />
        </div>
        <h3 className="text-white font-semibold">{title}</h3>
      </div>
      {children}
    </div>
  );
}

function IOCChip({ value, type }: { value: string; type: 'ip' | 'domain' | 'url' | 'hash' | 'email' }) {
  const [copied, setCopied] = useState(false);
  const colors: Record<string, string> = {
    ip: 'bg-red-500/10 text-red-300 border-red-500/20',
    domain: 'bg-blue-500/10 text-blue-300 border-blue-500/20',
    url: 'bg-purple-500/10 text-purple-300 border-purple-500/20',
    hash: 'bg-green-500/10 text-green-300 border-green-500/20',
    email: 'bg-yellow-500/10 text-yellow-300 border-yellow-500/20',
  };
  const copy = () => {
    navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };
  return (
    <div className={`flex items-center gap-1.5 px-2 py-1 rounded-md border font-mono text-xs ${colors[type]} group cursor-pointer`} onClick={copy}>
      <span className="truncate max-w-[180px]">{value}</span>
      {copied ? <Check className="w-3 h-3 flex-shrink-0" /> : <Copy className="w-3 h-3 flex-shrink-0 opacity-0 group-hover:opacity-100 transition-opacity" />}
    </div>
  );
}

export default function IncidentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const incidentId = params.id as string;

  const [incident, setIncident] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<any>(null);
  const [iocs, setIocs] = useState<any>(null);
  const [enhanced, setEnhanced] = useState<any>(null);
  const [activeTab, setActiveTab] = useState('overview');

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
          setIocs(reportRes.data?.iocs || {});
          // Parse indicators from incident directly
          if (inc.indicators && inc.indicators.length > 0) {
            const iocObj = { ips: [], domains: [], urls: [], hashes: [], emails: [], cves: [] };
            inc.indicators.forEach((ind: any) => {
              const val = typeof ind === 'string' ? ind : (ind.indicator || ind);
              if (typeof val === 'string') {
                if (val.includes('IPv4') || val.match(/\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b/)) {
                  iocObj.ips.push(val);
                } else if (val.includes('domain')) {
                  iocObj.domains.push(val);
                } else if (val.includes('URL') || val.includes('://')) {
                  iocObj.urls.push(val);
                } else if (val.includes('FileHash') || val.match(/[a-fA-F0-9]{32,64}/)) {
                  iocObj.hashes.push(val);
                } else if (val.includes('@')) {
                  iocObj.emails.push(val);
                } else if (val.includes('CVE-')) {
                  iocObj.cves.push(val);
                }
              }
            });
            if (Object.values(iocObj).some(arr => arr.length > 0)) {
              setIocs(iocObj);
            }
          }
          // Parse indicators from incident
          if (inc.indicators && inc.indicators.length > 0) {
            const iocObj = { ips: [], domains: [], urls: [], hashes: [], emails: [], cves: [] };
            inc.indicators.forEach((ind: any) => {
              const val = typeof ind === 'string' ? ind : (ind.indicator || ind);
              if (typeof val === 'string') {
                // Check for IPv4
                if (val.match(/\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b/)) {
                  iocObj.ips.push(val);
                }
                // Check for email
                else if (val.includes('@')) {
                  iocObj.emails.push(val);
                }
                // Check for URL
                else if (val.includes('://')) {
                  iocObj.urls.push(val);
                }
                // Check for hash (MD5, SHA1, SHA256)
                else if (val.match(/[a-fA-F0-9]{32,64}/)) {
                  iocObj.hashes.push(val);
                }
                // Check for CVE
                else if (val.startsWith('CVE-')) {
                  iocObj.cves.push(val);
                }
                // Check for domain
                else if (val.includes('.') && !val.includes(' ') && !val.includes('/') && !val.includes('@')) {
                  iocObj.domains.push(val);
                }
              }
            });
            // Only set if we found actual IOCs
            if (Object.values(iocObj).some(arr => arr.length > 0)) {
              setIocs(iocObj);
            }
          }
        } catch (e) {
          console.log('Report not available');
        }
      } else {
        toast.error('Incident not found');
      }
    } catch (error) {
      console.error('Failed to fetch incident:', error);
      toast.error('Failed to load incident details');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (incidentId) fetchData();
  }, [incidentId]);

  const generateEnhanced = async () => {
    toast.loading('Generating enhanced report...');
    try {
      const res = await api.get(`/api/v1/threat-intel/incident/${incidentId}/enhanced-report`);
      setEnhanced(res.data);
      toast.dismiss();
      toast.success('Enhanced report ready!');
    } catch {
      toast.dismiss();
      toast.error('Failed to generate enhanced report');
    }
  };

  const downloadReport = async (fmt: 'md' | 'pdf' | 'docx') => {
    try {
      const res = await api.get(`/api/v1/threat-intel/incident/${incidentId}/report/${fmt}`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `incident_${incidentId.slice(0, 8)}.${fmt}`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success(`Downloaded as .${fmt}`);
    } catch { toast.error('Download failed'); }
  };

  if (loading) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center h-96 gap-3">
          <div className="w-8 h-8 border-2 border-[#3b82f6] border-t-transparent rounded-full animate-spin" />
          <div className="text-[#64748b] text-sm">Loading incident details...</div>
        </div>
      </Layout>
    );
  }

  if (!incident) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center h-96 gap-4">
          <AlertCircle className="w-12 h-12 text-red-400" />
          <p className="text-red-400 font-semibold">Incident not found</p>
          <button onClick={() => router.push('/threat-intel')}
            className="px-4 py-2 bg-[#1e293b] text-[#94a3b8] rounded-xl hover:text-white transition-colors text-sm">
            ← Back to Threat Intelligence
          </button>
        </div>
      </Layout>
    );
  }

  const sev = incident.severity?.toLowerCase() || 'low';
  const totalIocs = Object.values(iocs || {}).reduce((s: number, v: any) => s + (v?.length || 0), 0);

  return (
    <Layout>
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
          <div className="flex items-center gap-2">
            <button onClick={generateEnhanced} className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600/20 hover:bg-purple-600/40 border border-purple-500/30 text-purple-300 rounded-xl text-sm transition-all">
              <Sparkles className="w-4 h-4" /> Enhanced
            </button>
          </div>
        </div>

        <div className="border-b border-[#1e3a5f]">
          <div className="flex gap-0.5">
            {[
              { id: 'overview', label: 'Overview', icon: Info },
              { id: 'iocs', label: `IOCs (${totalIocs})`, icon: Target },
              { id: 'report', label: 'Report', icon: FileText },
            ].map(tab => (
              <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium transition-all border-b-2 -mb-px ${activeTab === tab.id ? 'text-[#3b82f6] border-[#3b82f6]' : 'text-[#64748b] border-transparent hover:text-white'}`}>
                <tab.icon className="w-4 h-4" />{tab.label}
              </button>
            ))}
          </div>
        </div>

        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            <div className="lg:col-span-2 space-y-5">
              <Section title="Description" icon={FileText} accent="blue">
                <p className="text-[#94a3b8] text-sm leading-relaxed whitespace-pre-wrap">{incident.description}</p>
              </Section>
              {incident.indicators?.length > 0 && (
                <Section title="Indicators" icon={Flag} accent="orange">
                  <div className="flex flex-wrap gap-2">
                    {incident.indicators.map((ind: string, i: number) => (
                      <span key={i} className="px-2.5 py-1 bg-[#1e293b] border border-[#334155] rounded-lg text-xs text-[#94a3b8] font-mono">{ind}</span>
                    ))}
                  </div>
                </Section>
              )}
              {incident.mitigation && (
                <Section title="Mitigation Steps" icon={Shield} accent="green">
                  <div className="space-y-2">
                    {incident.mitigation.split('\n').map((step: string, i: number) => (
                      <div key={i} className="flex items-start gap-2 text-sm text-[#94a3b8]">
                        <span className="w-5 h-5 rounded-full bg-green-500/20 text-green-400 text-xs flex items-center justify-center flex-shrink-0 mt-0.5">{i + 1}</span>
                        {step}
                      </div>
                    ))}
                  </div>
                </Section>
              )}
            </div>
            <div className="space-y-5">
              <Section title="Risk Assessment" icon={BarChart2} accent="red">
                <div className="space-y-3">
                  <div className="flex justify-between text-xs mb-1.5">
                    <span className="text-[#64748b]">Severity</span>
                    <span className={`text-white font-mono font-bold ${sev === 'critical' ? 'text-red-400' : sev === 'high' ? 'text-orange-400' : sev === 'medium' ? 'text-yellow-400' : 'text-blue-400'}`}>
                      {incident.severity?.toUpperCase()}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <div className="bg-[#1e293b] rounded-xl p-3 text-center">
                      <div className="text-xs text-[#64748b]">Status</div>
                      <div className="text-sm text-white font-medium">{incident.status || 'Active'}</div>
                    </div>
                    <div className="bg-[#1e293b] rounded-xl p-3 text-center">
                      <div className="text-xs text-[#64748b]">Source</div>
                      <div className="text-sm text-white font-medium">{incident.source}</div>
                    </div>
                  </div>
                </div>
              </Section>
              <Section title="Source Information" icon={Globe} accent="cyan">
                <div className="space-y-2 text-sm">
                  {[
                    { label: 'Source Name', value: incident.source },
                    { label: 'Published', value: incident.published_date?.split('T')[0] },
                    { label: 'Status', value: incident.status || 'Active' },
                  ].map(({ label, value }) => (
                    <div key={label} className="flex justify-between items-center py-1.5 border-b border-[#1e3a5f] last:border-0">
                      <span className="text-[#64748b]">{label}</span>
                      <span className="text-[#94a3b8]">{value || '—'}</span>
                    </div>
                  ))}
                  {incident.source_url && incident.source_url.startsWith('http') && (
                    <a href={incident.source_url} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-1.5 text-[#3b82f6] hover:text-[#60a5fa] text-xs pt-2 transition-colors">
                      <ExternalLink className="w-3 h-3" /> View on OTX
                    </a>
                  )}
                </div>
              </Section>
            </div>
          </div>
        )}

        {activeTab === 'iocs' && (
          <div className="space-y-5">
            <div className="grid grid-cols-3 md:grid-cols-5 gap-3">
              {[
                { label: 'IPs', count: iocs?.ips?.length || 0, color: 'text-red-400', bg: 'bg-red-500/10' },
                { label: 'Domains', count: iocs?.domains?.length || 0, color: 'text-blue-400', bg: 'bg-blue-500/10' },
                { label: 'URLs', count: iocs?.urls?.length || 0, color: 'text-purple-400', bg: 'bg-purple-500/10' },
                { label: 'Hashes', count: iocs?.hashes?.length || 0, color: 'text-green-400', bg: 'bg-green-500/10' },
                { label: 'Emails', count: iocs?.emails?.length || 0, color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
              ].map(({ label, count, color, bg }) => (
                <div key={label} className={`${bg} border border-transparent rounded-xl p-3 text-center`}>
                  <div className={`text-2xl font-bold font-mono ${color}`}>{count}</div>
                  <div className="text-xs text-[#64748b]">{label}</div>
                </div>
              ))}
            </div>
            {totalIocs === 0 ? (
              <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-12 text-center">
                <Target className="w-12 h-12 text-[#334155] mx-auto mb-3" />
                <p className="text-[#64748b]">No IOCs extracted from this incident.</p>
              </div>
            ) : (
              <div className="bg-[#0d1b2e] border border-[#1e3a5f] rounded-2xl p-5 space-y-4">
                {iocs?.ips?.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <Globe className="w-4 h-4 text-red-400" />
                      <p className="text-sm font-semibold text-white">IP Addresses <span className="text-[#475569] font-normal">({iocs.ips.length})</span></p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">{iocs.ips.map((ip: string, i: number) => <IOCChip key={i} value={ip} type="ip" />)}</div>
                  </div>
                )}
                {iocs?.domains?.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <Link2 className="w-4 h-4 text-blue-400" />
                      <p className="text-sm font-semibold text-white">Domains <span className="text-[#475569] font-normal">({iocs.domains.length})</span></p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">{iocs.domains.slice(0, 20).map((d: string, i: number) => <IOCChip key={i} value={d} type="domain" />)}</div>
                  </div>
                )}
                {iocs?.hashes?.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <Hash className="w-4 h-4 text-green-400" />
                      <p className="text-sm font-semibold text-white">File Hashes <span className="text-[#475569] font-normal">({iocs.hashes.length})</span></p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">{iocs.hashes.map((h: string, i: number) => <IOCChip key={i} value={h} type="hash" />)}</div>
                  </div>
                )}
                {iocs?.urls?.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <ExternalLink className="w-4 h-4 text-purple-400" />
                      <p className="text-sm font-semibold text-white">URLs <span className="text-[#475569] font-normal">({iocs.urls.length})</span></p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">{iocs.urls.slice(0, 10).map((u: string, i: number) => <IOCChip key={i} value={u} type="url" />)}</div>
                  </div>
                )}
                {iocs?.emails?.length > 0 && (
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <Mail className="w-4 h-4 text-yellow-400" />
                      <p className="text-sm font-semibold text-white">Emails <span className="text-[#475569] font-normal">({iocs.emails.length})</span></p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">{iocs.emails.map((e: string, i: number) => <IOCChip key={i} value={e} type="email" />)}</div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'report' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm text-[#64748b]">Download as:</span>
              {(['md', 'pdf', 'docx'] as const).map(fmt => (
                <button key={fmt} onClick={() => downloadReport(fmt)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1e293b] hover:bg-[#334155] border border-[#334155] text-[#94a3b8] hover:text-white rounded-lg text-sm transition-all">
                  <Download className="w-3.5 h-3.5" /> .{fmt.toUpperCase()}
                </button>
              ))}
            </div>
            {report?.report && (
              <div className="bg-[#0a1628] border border-[#1e3a5f] rounded-xl p-4 max-h-96 overflow-y-auto">
                <pre className="text-[#94a3b8] text-xs font-mono leading-relaxed whitespace-pre-wrap">{report.report}</pre>
              </div>
            )}
            {enhanced?.report && (
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <Sparkles className="w-4 h-4 text-purple-400" />
                  <span className="text-sm font-semibold text-white">Enhanced Report Preview</span>
                </div>
                <div className="bg-[#0a1628] border border-purple-500/20 rounded-xl p-4 max-h-64 overflow-y-auto">
                  <pre className="text-[#94a3b8] text-xs font-mono leading-relaxed whitespace-pre-wrap">{enhanced.report.slice(0, 2000)}</pre>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </Layout>
  );
}
