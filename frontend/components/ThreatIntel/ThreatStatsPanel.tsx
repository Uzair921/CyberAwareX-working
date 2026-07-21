// frontend/components/ThreatIntel/ThreatStatsPanel.tsx
'use client';

interface ThreatStatsPanelProps {
  totalIncidents: number;
  critical: number;
  high: number;
  medium: number;
  low: number;
  darkweb: number;
  feeds: number;
  sources: number;
  trend?: number;
  className?: string;
}

export default function ThreatStatsPanel({
  totalIncidents,
  critical,
  high,
  medium,
  low,
  darkweb,
  feeds,
  sources,
  trend = 0,
  className = ''
}: ThreatStatsPanelProps) {
  
  const statCards = [
    { label: 'Total Incidents', value: totalIncidents, color: 'text-foreground' },
    { label: 'Critical', value: critical, color: 'text-critical' },
    { label: 'High', value: high, color: 'text-high' },
    { label: 'Medium', value: medium, color: 'text-medium' },
    { label: 'Low', value: low, color: 'text-low' },
    { label: 'Dark Web', value: darkweb, color: 'text-purple-400' },
    { label: 'Feeds', value: feeds, color: 'text-blue-400' },
    { label: 'Sources', value: sources, color: 'text-cyan-400' },
  ];
  
  return (
    <div className={className}>
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
        {statCards.map((card) => (
          <div key={card.label} className="bg-panel border border-border rounded-xl p-4 hover:border-primary/40 transition-all">
            <div className="text-xs text-muted-foreground font-medium uppercase tracking-wide">
              {card.label}
            </div>
            <div className={`text-2xl font-bold font-mono ${card.color}`}>
              {card.value.toLocaleString()}
            </div>
          </div>
        ))}
      </div>
      
      {trend !== 0 && (
        <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
          <span>Trend:</span>
          <span className={trend > 0 ? 'text-critical' : 'text-green-400'}>
            {trend > 0 ? '↑' : '↓'} {Math.abs(trend)}% from last week
          </span>
        </div>
      )}
    </div>
  );
}
