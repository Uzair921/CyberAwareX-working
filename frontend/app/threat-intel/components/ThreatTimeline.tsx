// frontend/app/threat-intel/components/ThreatTimeline.tsx
'use client';

import { Activity, AlertTriangle, Shield, Target, Bug, FileText, Clock } from 'lucide-react';

interface ThreatTimelineProps {
  incidents: any[];
  limit?: number;
}

export default function ThreatTimeline({ incidents, limit = 8 }: ThreatTimelineProps) {
  const getEventType = (incident: any): 'IOC' | 'CVE' | 'CAMPAIGN' | 'INCIDENT' | 'REPORT' => {
    const title = (incident.title || '').toLowerCase();
    const desc = (incident.description || '').toLowerCase();
    if (title.includes('cve') || desc.includes('vulnerability')) return 'CVE';
    if (title.includes('campaign')) return 'CAMPAIGN';
    if (title.includes('report')) return 'REPORT';
    if (incident.indicators?.length > 0) return 'IOC';
    return 'INCIDENT';
  };

  const getSeverity = (incident: any): 'critical' | 'high' | 'medium' | 'low' => {
    const sev = incident.severity?.toLowerCase() || 'medium';
    if (sev === 'critical') return 'critical';
    if (sev === 'high') return 'high';
    if (sev === 'medium') return 'medium';
    return 'low';
  };

  const getTimeAgo = (dateStr: string): string => {
    if (!dateStr) return 'Unknown';
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'Just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    return `${Math.floor(hrs / 24)}d ago`;
  };

  const events = incidents.slice(0, limit).map(inc => ({
    id: inc.id,
    time: inc.published_date?.split('T')[1]?.slice(0, 8) || '00:00:00',
    ago: getTimeAgo(inc.published_date),
    type: getEventType(inc),
    severity: getSeverity(inc),
    title: inc.title || 'Unknown Event',
    body: inc.description?.slice(0, 150) || '',
    source: inc.source || 'Unknown'
  }));

  const typeIcons = {
    IOC: Target,
    CVE: Bug,
    CAMPAIGN: Shield,
    INCIDENT: AlertTriangle,
    REPORT: FileText
  };

  const typeColors = {
    IOC: 'text-[#2563EB]',
    CVE: 'text-[#F97316]',
    CAMPAIGN: 'text-[#8B5CF6]',
    INCIDENT: 'text-[#EF4444]',
    REPORT: 'text-[#22C55E]'
  };

  const severityDot = {
    critical: 'bg-[#EF4444]',
    high: 'bg-[#F97316]',
    medium: 'bg-[#EAB308]',
    low: 'bg-[#22C55E]'
  };

  const severityText = {
    critical: 'text-[#EF4444]',
    high: 'text-[#F97316]',
    medium: 'text-[#EAB308]',
    low: 'text-[#22C55E]'
  };

  return (
    <div className="bg-[#111827] border border-[#1F2937] rounded-lg">
      <div className="flex items-center justify-between p-3 border-b border-[#1F2937]">
        <div className="flex items-center gap-2">
          <Activity className="w-4 h-4 text-[#2563EB]" />
          <h3 className="text-sm font-semibold">Threat Activity Timeline</h3>
          <span className="text-[10px] text-[#94A3B8]">· Chronological</span>
        </div>
        <button className="text-[10px] text-[#94A3B8] hover:text-[#E5E7EB] transition-colors">
          View all
        </button>
      </div>

      <div className="max-h-[440px] overflow-y-auto">
        <ol className="relative px-4 py-3">
          <span className="absolute left-[26px] top-2 bottom-2 w-px bg-[#1F2937]" />
          {events.map((event, i) => {
            const Icon = typeIcons[event.type] || Activity;
            const dotColor = severityDot[event.severity] || 'bg-[#94A3B8]';
            const textColor = severityText[event.severity] || 'text-[#94A3B8]';
            const iconColor = typeColors[event.type] || 'text-[#94A3B8]';

            return (
              <li key={event.id} className="relative pl-8 pb-4 last:pb-0">
                <span className={`absolute left-[18px] top-1.5 h-3 w-3 rounded-full border-2 border-[#111827] ${dotColor}`} />
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-[10px] font-mono text-[#94A3B8]">{event.time}</span>
                  <span className={`text-[9.5px] font-semibold uppercase tracking-wider ${textColor}`}>
                    {event.type}
                  </span>
                  <span className="text-[10px] text-[#94A3B8] ml-auto">{event.ago}</span>
                </div>
                <div className="flex items-start gap-2">
                  <Icon className={`w-3.5 h-3.5 mt-0.5 ${iconColor}`} />
                  <div className="flex-1">
                    <div className="text-xs font-medium leading-snug text-[#E5E7EB]">
                      {event.title}
                    </div>
                    {event.body && (
                      <div className="text-[11px] text-[#94A3B8] mt-0.5 leading-snug">
                        {event.body}
                      </div>
                    )}
                    <div className="text-[10px] text-[#64748B] mt-1 font-mono">
                      src: {event.source}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}
