// frontend/app/threat-intel/incident/[id]/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import {
  ArrowLeft, ExternalLink, Shield, AlertTriangle, Globe,
  Clock, FileText, Hash, Link2, Mail, Target, Zap,
  Users, Calendar, BarChart2, Info, Flag, BookOpen,
  Download, Sparkles, AlertCircle, Copy, Check,
  Loader2, Server, Network, Bug, Eye
} from 'lucide-react';
import toast from 'react-hot-toast';
import ReactMarkdown from 'react-markdown';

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

function Badge({ label, variant, icon }: { label: string; variant?: string; icon?: string }) {
  const cls = variant ? SEV_COLORS[variant] : 'bg-blue-500/15 text-blue-400 border-blue-500/30';
  return (
    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border flex items-center gap-1 ${cls}`}>
      {icon && <span>{icon}</span>}{label}
    </span>
  );
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  
  const handleCopy = () => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    toast.success('Copied to clipboard!');
    setTimeout(() => setCopied(false), 2000);
  };
  
  return (
    <button
      onClick={handleCopy}
      className="p-1 text-muted-foreground hover:text-foreground transition-colors"
    >
      {copied ? <Check className="w-4 h-4 text-green-400" /> : <Copy className="w-4 h-4" />}
    </button>
  );
}

export default function IncidentDetailPage() {
  const params = useParams();
  const router = useRouter();
  const incidentId = params.id as string;

  const [incident, setIncident] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<any>(null);
  const [reportLoading, setReportLoading] = useState(false);
  const [activeTab, setActiveTab] = useState('overview');
  const [relatedIncidents, setRelatedIncidents] = useState<any[]>([]);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        // Fetch incidents list and find the specific one
        const res = await api.get('/api/v1/threat-intel/incidents?limit=500');
        const inc = res.data.incidents?.find((i: any) => i.id === incidentId);
        
        if (inc) {
          setIncident(inc);
          
          // Try to fetch report
          try {
            setReportLoading(true);
            const reportRes = await api.get(`/api/v1/threat-intel/incident/${incidentId}/report`);
            setReport(reportRes.data);
          } catch (e) {
            console.log('Report not available');
          } finally {
            setReportLoading(false);
          }
          
          // Find related incidents (same source or similar title)
          const related = res.data.incidents
            ?.filter((i: any) => 
              i.id !== incidentId && 
              (i.source === inc.source || 
               i.severity === inc.severity ||
               i.title?.toLowerCase().includes(inc.title?.toLowerCase().split(' ')[0] || ''))
            )
            .slice(0, 5) || [];
          setRelatedIncidents(related);
          
        } else {
          toast.error('Incident not found');
        }
      } catch (error) {
        console.error('Failed to load incident:', error);
        toast.error('Failed to load incident details');
      } finally {
        setLoading(false);
      }
    };
    
    if (incidentId) fetchData();
  }, [incidentId]);

  const handleDownloadReport = async () => {
    try {
      const response = await api.get(`/api/v1/threat-intel/incident/${incidentId}/report/md`, {
        responseType: 'blob'
      });
      
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `incident_report_${incidentId.slice(0, 8)}.md`);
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
        <div className="text-muted-foreground text-sm">Loading incident details...</div>
      </div>
    );
  }

  if (!incident) {
    return (
      <div className="flex flex-col items-center justify-center h-96 gap-4">
        <AlertCircle className="w-12 h-12 text-red-400" />
        <p className="text-red-400 font-semibold">Incident not found</p>
        <button 
          onClick={() => router.push('/threat-intel')}
          className="px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl text-sm font-medium transition-colors"
        >
          ← Back to Threat Intelligence
        </button>
      </div>
    );
  }

  const sev = incident.severity?.toLowerCase() || 'low';
  const sevIcon = SEV_ICONS[sev] || '🔵';

  return (
    <div className="max-w-[1400px] mx-auto p-6 space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-4">
        <button 
          onClick={() => router.push('/threat-intel')}
          className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors text-sm"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Dashboard
        </button>
        
        <div className="flex items-center gap-2">
          {incident.source_url && incident.source_url.startsWith('http') && (
            <a 
              href={incident.source_url} 
              target="_blank" 
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 px-3 py-1.5 bg-muted border border-border rounded-xl text-sm text-muted-foreground hover:text-foreground hover:border-primary transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" /> View Source
            </a>
          )}
          <button
            onClick={handleDownloadReport}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl text-sm font-medium transition-colors"
          >
            <Download className="w-3.5 h-3.5" /> Download Report
          </button>
        </div>
      </div>

      {/* Incident Header */}
      <div className="bg-panel border border-border rounded-2xl p-6">
        <div className="flex items-start gap-4">
          <div className="flex-1">
            <div className="flex items-center gap-2 flex-wrap mb-2">
              <Badge label={incident.severity?.toUpperCase()} variant={sev} icon={sevIcon} />
              <Badge label={incident.source} variant="info" />
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {incident.published_date?.split('T')[0] || 'Unknown'}
              </span>
              {incident.is_darkweb && (
                <Badge label="Dark Web" variant="purple" icon="🌑" />
              )}
              {incident.indicators?.length > 0 && (
                <Badge label={`${incident.indicators.length} IOCs`} variant="info" />
              )}
            </div>
            <h1 className="text-2xl font-bold text-foreground leading-snug">{incident.title}</h1>
            <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Server className="w-3.5 h-3.5" />
                Source: {incident.source}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                Status: {incident.status || 'Active'}
              </span>
            </div>
          </div>
          <div className="flex flex-col items-center gap-1 px-4 py-2 bg-surface-2 rounded-xl border border-border">
            <span className="text-2xl font-bold font-mono">{sevIcon}</span>
            <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
              {incident.severity}
            </span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-border">
        <div className="flex gap-0.5">
          {[
            { id: 'overview', label: '📋 Overview', icon: Info },
            { id: 'indicators', label: '🔍 Indicators', icon: Target, badge: incident.indicators?.length },
            { id: 'report', label: '📄 Report', icon: FileText },
            { id: 'related', label: '🔗 Related', icon: Link2, badge: relatedIncidents.length },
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
              <span>{tab.label}</span>
              {tab.badge > 0 && (
                <span className="text-xs px-1.5 py-0.5 bg-muted rounded-full text-muted-foreground">
                  {tab.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-5">
            {/* Description */}
            <div className="bg-panel border border-border rounded-2xl p-5">
              <h3 className="text-foreground font-semibold mb-3">Description</h3>
              <p className="text-muted-foreground text-sm leading-relaxed whitespace-pre-wrap">
                {incident.description || 'No description available'}
              </p>
            </div>

            {/* Mitigation */}
            {incident.mitigation && (
              <div className="bg-panel border border-border rounded-2xl p-5">
                <h3 className="text-foreground font-semibold mb-3 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-green-400" />
                  Mitigation Steps
                </h3>
                <div className="bg-green-500/5 border border-green-500/20 rounded-xl p-4">
                  <p className="text-muted-foreground text-sm whitespace-pre-wrap">
                    {incident.mitigation}
                  </p>
                </div>
              </div>
            )}

            {/* Indicators in Overview */}
            {incident.indicators?.length > 0 && (
              <div className="bg-panel border border-border rounded-2xl p-5">
                <h3 className="text-foreground font-semibold mb-3 flex items-center gap-2">
                  <Hash className="w-4 h-4 text-primary" />
                  Indicators
                </h3>
                <div className="flex flex-wrap gap-2">
                  {incident.indicators.map((ind: string, i: number) => (
                    <span 
                      key={i} 
                      className="px-3 py-1.5 bg-surface-2 border border-border rounded-lg text-xs text-muted-foreground font-mono flex items-center gap-2"
                    >
                      {ind}
                      <CopyButton text={ind} />
                    </span>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar */}
          <div className="space-y-5">
            <div className="bg-panel border border-border rounded-2xl p-5">
              <h3 className="text-foreground font-semibold mb-3">Details</h3>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between py-1.5 border-b border-border">
                  <span className="text-muted-foreground">Severity</span>
                  <span className={`font-bold ${
                    sev === 'critical' ? 'text-critical' : 
                    sev === 'high' ? 'text-high' : 
                    sev === 'medium' ? 'text-medium' : 'text-blue-400'
                  }`}>
                    {incident.severity?.toUpperCase()}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border">
                  <span className="text-muted-foreground">Source</span>
                  <span className="text-foreground">{incident.source}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border">
                  <span className="text-muted-foreground">Status</span>
                  <span className="text-foreground">{incident.status || 'Active'}</span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-border">
                  <span className="text-muted-foreground">Published</span>
                  <span className="text-muted-foreground font-mono text-xs">
                    {incident.published_date?.split('T')[0] || 'Unknown'}
                  </span>
                </div>
                {incident.is_darkweb && (
                  <div className="flex justify-between py-1.5 border-b border-border">
                    <span className="text-muted-foreground">Dark Web</span>
                    <span className="text-purple-400">Yes</span>
                  </div>
                )}
                <div className="flex justify-between py-1.5">
                  <span className="text-muted-foreground">IOCs</span>
                  <span className="text-foreground">{incident.indicators?.length || 0}</span>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="bg-panel border border-border rounded-2xl p-5">
              <h3 className="text-foreground font-semibold mb-3">Quick Actions</h3>
              <div className="space-y-2">
                <button 
                  onClick={() => setActiveTab('indicators')}
                  className="w-full px-4 py-2 bg-surface-2 hover:bg-surface-2/70 rounded-lg text-sm text-muted-foreground hover:text-foreground transition-colors text-left flex items-center gap-2"
                >
                  <Target className="w-4 h-4" />
                  View All Indicators
                </button>
                <button 
                  onClick={handleDownloadReport}
                  className="w-full px-4 py-2 bg-surface-2 hover:bg-surface-2/70 rounded-lg text-sm text-muted-foreground hover:text-foreground transition-colors text-left flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Download Report
                </button>
                <button 
                  onClick={() => window.open(incident.source_url, '_blank')}
                  className="w-full px-4 py-2 bg-surface-2 hover:bg-surface-2/70 rounded-lg text-sm text-muted-foreground hover:text-foreground transition-colors text-left flex items-center gap-2"
                >
                  <ExternalLink className="w-4 h-4" />
                  View Original Source
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Indicators Tab */}
      {activeTab === 'indicators' && (
        <div className="space-y-5">
          <div className="bg-panel border border-border rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-foreground font-semibold flex items-center gap-2">
                <Target className="w-4 h-4 text-primary" />
                Indicators of Compromise ({incident.indicators?.length || 0})
              </h3>
              <button
                onClick={() => {
                  const text = incident.indicators?.join('\n') || '';
                  navigator.clipboard.writeText(text);
                  toast.success('All indicators copied!');
                }}
                className="px-3 py-1.5 bg-surface-2 hover:bg-surface-2/70 rounded-lg text-sm text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1.5"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy All
              </button>
            </div>
            
            {incident.indicators?.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {incident.indicators.map((ind: string, i: number) => {
                  // Auto-detect indicator type
                  let type = 'Other';
                  let icon = <Hash className="w-4 h-4" />;
                  if (ind.match(/\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b/)) {
                    type = 'IP Address';
                    icon = <Globe className="w-4 h-4 text-red-400" />;
                  } else if (ind.match(/\b(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}\b/)) {
                    type = 'Domain';
                    icon = <Link2 className="w-4 h-4 text-blue-400" />;
                  } else if (ind.match(/https?:\/\//)) {
                    type = 'URL';
                    icon = <ExternalLink className="w-4 h-4 text-purple-400" />;
                  } else if (ind.match(/\b[a-fA-F0-9]{32,64}\b/)) {
                    type = 'Hash';
                    icon = <Hash className="w-4 h-4 text-green-400" />;
                  } else if (ind.match(/CVE-\d{4}-\d{4,7}/)) {
                    type = 'CVE';
                    icon = <Bug className="w-4 h-4 text-orange-400" />;
                  } else if (ind.match(/@/)) {
                    type = 'Email';
                    icon = <Mail className="w-4 h-4 text-yellow-400" />;
                  }
                  
                  return (
                    <div 
                      key={i} 
                      className="bg-surface-2 border border-border rounded-xl p-3 flex items-center justify-between group hover:border-primary/40 transition-all"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="p-1.5 bg-surface rounded-lg">
                          {icon}
                        </div>
                        <div>
                          <div className="text-foreground font-mono text-sm truncate">
                            {ind}
                          </div>
                          <div className="text-[10px] text-muted-foreground">{type}</div>
                        </div>
                      </div>
                      <CopyButton text={ind} />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <AlertCircle className="w-8 h-8 mx-auto mb-2 text-muted-foreground/50" />
                <p>No indicators available for this incident</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Report Tab */}
      {activeTab === 'report' && (
        <div className="space-y-5">
          <div className="bg-panel border border-border rounded-2xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-foreground font-semibold flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary" />
                Incident Report
              </h3>
              <button
                onClick={handleDownloadReport}
                className="px-3 py-1.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Download
              </button>
            </div>
            
            {reportLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 text-primary animate-spin" />
                <span className="ml-2 text-muted-foreground">Generating report...</span>
              </div>
            ) : report?.report ? (
              <div className="bg-surface-2 border border-border rounded-xl p-4 max-h-[600px] overflow-y-auto">
                <div className="prose prose-invert prose-sm max-w-none">
                  <ReactMarkdown>
                    {report.report}
                  </ReactMarkdown>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <FileText className="w-8 h-8 mx-auto mb-2 text-muted-foreground/50" />
                <p>No report available for this incident</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Related Tab */}
      {activeTab === 'related' && (
        <div className="space-y-5">
          <div className="bg-panel border border-border rounded-2xl p-5">
            <h3 className="text-foreground font-semibold mb-4 flex items-center gap-2">
              <Link2 className="w-4 h-4 text-primary" />
              Related Incidents ({relatedIncidents.length})
            </h3>
            
            {relatedIncidents.length > 0 ? (
              <div className="space-y-3">
                {relatedIncidents.map((inc: any) => (
                  <div
                    key={inc.id}
                    onClick={() => router.push(`/threat-intel/incident/${inc.id}`)}
                    className="bg-surface-2 border border-border hover:border-primary/40 rounded-xl p-4 cursor-pointer transition-all group"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap mb-1">
                          <span className={`text-xs px-2 py-0.5 rounded-full ${
                            inc.severity === 'critical' ? 'bg-red-500/15 text-red-400' :
                            inc.severity === 'high' ? 'bg-orange-500/15 text-orange-400' :
                            inc.severity === 'medium' ? 'bg-yellow-500/15 text-yellow-400' :
                            'bg-blue-500/15 text-blue-400'
                          }`}>
                            {inc.severity?.toUpperCase()}
                          </span>
                          <span className="text-xs text-muted-foreground">{inc.source}</span>
                          <span className="text-xs text-muted-foreground">{inc.published_date?.split('T')[0]}</span>
                        </div>
                        <h4 className="text-foreground font-medium group-hover:text-primary transition-colors">
                          {inc.title}
                        </h4>
                        {inc.description && (
                          <p className="text-muted-foreground text-sm line-clamp-1 mt-1">
                            {inc.description}
                          </p>
                        )}
                      </div>
                      <ExternalLink className="w-4 h-4 text-muted-foreground group-hover:text-primary flex-shrink-0 mt-1" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-muted-foreground">
                <Link2 className="w-8 h-8 mx-auto mb-2 text-muted-foreground/50" />
                <p>No related incidents found</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
