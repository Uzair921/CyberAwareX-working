// frontend/app/threat-intel/components/ThreatOverviewCards.tsx
'use client';

import { Activity, AlertTriangle, Bug, Fingerprint, Target, Siren, TrendingUp, TrendingDown } from 'lucide-react';

interface MetricCardProps {
  title: string;
  value: string | number;
  sub: string;
  delta: number;
  severity: 'critical' | 'high' | 'medium' | 'low' | 'info';
  spark: number[];
  updated: string;
  icon: any;
}

const METRICS: MetricCardProps[] = [
  {
    title: 'Overall Threat Score',
    value: '78',
    sub: '/ 100 · Elevated',
    delta: 4.2,
    severity: 'high',
    spark: [62, 65, 63, 68, 70, 72, 71, 74, 76, 75, 77, 78],
    updated: '42s ago',
    icon: Activity,
  },
  {
    title: 'Active Threats',
    value: '1,284',
    sub: '312 new in last 24h',
    delta: 6.8,
    severity: 'critical',
    spark: [900, 950, 980, 1020, 1060, 1080, 1110, 1150, 1180, 1210, 1240, 1284],
    updated: '1m ago',
    icon: Siren,
  },
  {
    title: 'New CVEs Today',
    value: '47',
    sub: '9 critical · 14 high',
    delta: -2.1,
    severity: 'medium',
    spark: [52, 48, 55, 50, 46, 49, 47],
    updated: '3m ago',
    icon: Bug,
  },
  {
    title: 'IOC Detections',
    value: '8,912',
    sub: '3.2% match rate',
    delta: 1.4,
    severity: 'info',
    spark: [7200, 7500, 7800, 8000, 8200, 8500, 8700, 8912],
    updated: '12s ago',
    icon: Fingerprint,
  },
  {
    title: 'Active Campaigns',
    value: '27',
    sub: '4 targeting your industry',
    delta: 0,
    severity: 'high',
    spark: [22, 23, 24, 24, 25, 26, 27, 27],
    updated: '5m ago',
    icon: Target,
  },
];

function Sparkline({ data, className = '' }: { data: number[]; className?: string }) {
  const w = 80;
  const h = 24;
  const max = Math.max(...data);
  const min = Math.min(...data);
  const range = max - min || 1;
  const pts = data
    .map((d, i) => {
      const x = (i / (data.length - 1)) * w;
      const y = h - ((d - min) / range) * (h - 2) - 1;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  return (
    <svg width={w} height={h} className={className}>
      <polyline
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

export default function ThreatOverviewCards({ data }: any) {
  const stats = data?.stats?.stats || {};
  const incidents = data?.incidents || [];
  
  const criticalCount = incidents.filter((i: any) => i.severity === 'critical').length;
  const highCount = incidents.filter((i: any) => i.severity === 'high').length;
  const darkwebCount = data?.darkweb?.length || 0;

  const realMetrics = [
    {
      title: 'Overall Threat Score',
      value: stats.trend_pct ? Math.min(100, Math.max(0, 50 + stats.trend_pct)) : 78,
      sub: '/ 100 · Elevated',
      delta: stats.trend_pct || 4.2,
      severity: criticalCount > 5 ? 'critical' : 'high',
      spark: [62, 65, 63, 68, 70, 72, 71, 74, 76, 75, 77, Math.min(100, 50 + (stats.trend_pct || 28))],
      updated: '42s ago',
      icon: Activity,
    },
    {
      title: 'Active Threats',
      value: incidents.length.toLocaleString(),
      sub: `${incidents.filter((i: any) => i.published_date && new Date(i.published_date) > new Date(Date.now() - 86400000)).length} new in last 24h`,
      delta: stats.trend_pct || 6.8,
      severity: criticalCount > 10 ? 'critical' : 'high',
      spark: [900, 950, 980, 1020, 1060, 1080, 1110, 1150, 1180, 1210, 1240, incidents.length],
      updated: '1m ago',
      icon: Siren,
    },
    {
      title: 'Critical Incidents',
      value: criticalCount,
      sub: `${criticalCount > 0 ? Math.round((criticalCount / incidents.length) * 100) : 0}% of total`,
      delta: criticalCount > 5 ? 15 : -5,
      severity: 'critical',
      spark: [0, 2, 1, 3, 4, 2, 5, 3, 6, 8, 7, criticalCount],
      updated: '3m ago',
      icon: AlertTriangle,
    },
    {
      title: 'IOC Detections',
      value: incidents.reduce((acc: number, i: any) => acc + (i.indicators?.length || 0), 0).toLocaleString(),
      sub: `${Object.keys(data?.sourceStats || {}).length} sources`,
      delta: 12,
      severity: 'info',
      spark: [720, 750, 780, 800, 820, 850, 870, 891, 920, 950, 980, incidents.reduce((acc: number, i: any) => acc + (i.indicators?.length || 0), 0)],
      updated: '12s ago',
      icon: Fingerprint,
    },
    {
      title: 'Dark Web Activity',
      value: darkwebCount,
      sub: `${Math.round((darkwebCount / incidents.length) * 100)}% of incidents`,
      delta: darkwebCount > 3 ? 20 : -10,
      severity: darkwebCount > 5 ? 'high' : 'medium',
      spark: [0, 1, 0, 2, 1, 3, 2, 4, 3, 5, 4, darkwebCount],
      updated: '5m ago',
      icon: Target,
    },
  ];

  const severityColors = {
    critical: 'text-[#EF4444]',
    high: 'text-[#F97316]',
    medium: 'text-[#EAB308]',
    low: 'text-[#22C55E]',
    info: 'text-[#38BDF8]',
  };

  const severityBg = {
    critical: 'bg-[#EF4444]',
    high: 'bg-[#F97316]',
    medium: 'bg-[#EAB308]',
    low: 'bg-[#22C55E]',
    info: 'bg-[#38BDF8]',
  };

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
      {realMetrics.map((m, idx) => {
        const Icon = m.icon;
        const sevColor = severityColors[m.severity] || 'text-[#94A3B8]';
        const sevBg = severityBg[m.severity] || 'bg-[#94A3B8]';

        return (
          <div key={idx} className="relative rounded-md border border-[#1F2937] bg-[#111827] p-3.5 overflow-hidden hover:border-[#2563EB]/40 transition-all group">
            <div className={`absolute top-0 left-0 right-0 h-[2px] ${sevBg} opacity-80`} />
            <div className="flex items-start justify-between mb-2.5">
              <div className="flex items-center gap-1.5">
                <Icon className={`h-3.5 w-3.5 ${sevColor}`} />
                <span className="text-[10px] uppercase tracking-wider text-[#94A3B8]">{m.title}</span>
              </div>
              <span className={`text-[10px] font-medium uppercase ${sevColor}`}>{m.severity}</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <div className="text-2xl font-semibold font-mono tracking-tight tabular-nums">
                {m.value}
              </div>
              <div className="text-[11px] text-[#94A3B8]">{m.sub}</div>
            </div>
            <div className="mt-2 flex items-end justify-between gap-2">
              <Sparkline data={m.spark} className={sevColor} />
              <div className="text-right">
                <div className={`text-[11px] font-medium flex items-center gap-0.5 justify-end ${
                  m.delta > 0 ? 'text-[#EF4444]' : m.delta < 0 ? 'text-[#22C55E]' : 'text-[#94A3B8]'
                }`}>
                  {m.delta > 0 ? <TrendingUp className="h-3 w-3" /> : m.delta < 0 ? <TrendingDown className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                  {m.delta === 0 ? '0.0%' : `${m.delta > 0 ? '+' : ''}${m.delta.toFixed(1)}%`}
                </div>
                <div className="text-[10px] text-[#64748B] mt-0.5">{m.updated}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
