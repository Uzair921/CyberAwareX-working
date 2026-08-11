'use client';

import { Activity, AlertTriangle, Bug, Target, Siren, TrendingUp, TrendingDown, Minus } from 'lucide-react';

function Sparkline({ data, className = '' }: { data: number[]; className?: string }) {
  const w = 80;
  const h = 24;
  if (!data.length) return null;
  const max = Math.max(...data, 1);
  const min = Math.min(...data);
  const range = max - min || 1;
  const pts = data
    .map((d, i) => {
      const x = data.length === 1 ? 0 : (i / (data.length - 1)) * w;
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
  const incidents = data?.incidents || [];
  const stats = data?.stats || {};
  const darkwebCount = data?.darkweb?.length || 0;
  const criticalCount = incidents.filter((i: any) => i.severity === 'critical').length;
  const iocCount = incidents.reduce(
    (acc: number, i: any) => acc + (Array.isArray(i.indicators) ? i.indicators.length : 0),
    0
  );
  const totalInc = incidents.length || 0;
  const darkPct = totalInc > 0 ? Math.round((darkwebCount / totalInc) * 100) : 0;
  const critPct = totalInc > 0 ? Math.round((criticalCount / totalInc) * 100) : 0;

  // Prefer backend stats when present
  const scoreRaw = typeof stats.trend_pct === 'number' ? 50 + stats.trend_pct : null;
  const threatScore = scoreRaw != null ? Math.min(100, Math.max(0, Math.round(scoreRaw))) : Math.min(100, 40 + criticalCount * 5 + Math.min(30, totalInc / 10));

  const metrics = [
    {
      title: 'Overall Threat Score',
      value: threatScore,
      sub: '/ 100',
      delta: typeof stats.trend_pct === 'number' ? stats.trend_pct : 0,
      severity: criticalCount > 5 ? 'critical' : criticalCount > 0 ? 'high' : 'medium',
      spark: [threatScore - 8, threatScore - 5, threatScore - 3, threatScore - 2, threatScore],
      icon: Activity,
    },
    {
      title: 'Active Threats',
      value: totalInc.toLocaleString(),
      sub: `${stats.recent_7_days ?? '—'} last 7d`,
      delta: 0,
      severity: totalInc > 50 ? 'high' : 'medium',
      spark: [Math.max(0, totalInc - 20), Math.max(0, totalInc - 10), totalInc],
      icon: Siren,
    },
    {
      title: 'Critical Incidents',
      value: criticalCount,
      sub: `${critPct}% of total`,
      delta: 0,
      severity: 'critical',
      spark: [0, Math.max(0, criticalCount - 1), criticalCount],
      icon: AlertTriangle,
    },
    {
      title: 'IOC Detections',
      value: iocCount.toLocaleString(),
      sub: `${Object.keys(data?.sourceStats || {}).length} sources`,
      delta: 0,
      severity: 'info',
      spark: [Math.max(0, iocCount - 5), iocCount],
      icon: Bug,
    },
    {
      title: 'Dark Web Activity',
      value: darkwebCount,
      sub: `${darkPct}% of incidents`,
      delta: 0,
      severity: darkwebCount > 5 ? 'high' : 'medium',
      spark: [0, darkwebCount],
      icon: Target,
    },
  ];

  const severityColors: Record<string, string> = {
    critical: 'text-[#EF4444]',
    high: 'text-[#F97316]',
    medium: 'text-[#EAB308]',
    low: 'text-[#22C55E]',
    info: 'text-[#38BDF8]',
  };
  const severityBg: Record<string, string> = {
    critical: 'bg-[#EF4444]',
    high: 'bg-[#F97316]',
    medium: 'bg-[#EAB308]',
    low: 'bg-[#22C55E]',
    info: 'bg-[#38BDF8]',
  };

  return (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
      {metrics.map((m, idx) => {
        const Icon = m.icon;
        const sevColor = severityColors[m.severity] || 'text-[#94A3B8]';
        const sevBg = severityBg[m.severity] || 'bg-[#94A3B8]';
        return (
          <div
            key={idx}
            className="relative rounded-md border border-[#1F2937] bg-[#111827] p-3.5 overflow-hidden hover:border-[#2563EB]/40 transition-all"
          >
            <div className={`absolute top-0 left-0 right-0 h-[2px] ${sevBg} opacity-80`} />
            <div className="flex items-start justify-between mb-2.5">
              <div className="flex items-center gap-1.5">
                <Icon className={`h-3.5 w-3.5 ${sevColor}`} />
                <span className="text-[10px] uppercase tracking-wider text-[#94A3B8]">{m.title}</span>
              </div>
              <span className={`text-[10px] font-medium uppercase ${sevColor}`}>{m.severity}</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <div className="text-2xl font-semibold font-mono tracking-tight tabular-nums">{m.value}</div>
              <div className="text-[11px] text-[#94A3B8]">{m.sub}</div>
            </div>
            <div className="mt-2 flex items-end justify-between gap-2">
              <Sparkline data={m.spark} className={sevColor} />
              <div className="text-right">
                <div
                  className={`text-[11px] font-medium flex items-center gap-0.5 justify-end ${
                    m.delta > 0 ? 'text-[#EF4444]' : m.delta < 0 ? 'text-[#22C55E]' : 'text-[#94A3B8]'
                  }`}
                >
                  {m.delta > 0 ? (
                    <TrendingUp className="h-3 w-3" />
                  ) : m.delta < 0 ? (
                    <TrendingDown className="h-3 w-3" />
                  ) : (
                    <Minus className="h-3 w-3" />
                  )}
                  {m.delta === 0 ? '0.0%' : `${m.delta > 0 ? '+' : ''}${Number(m.delta).toFixed(1)}%`}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
