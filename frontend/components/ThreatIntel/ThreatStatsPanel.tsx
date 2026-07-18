'use client';

import { Attack } from '@/lib/attackService';

interface ThreatStatsPanelProps {
  attacks: Attack[];
}

export default function ThreatStatsPanel({ attacks }: ThreatStatsPanelProps) {
  const activeCount = attacks.filter(a => Date.now() - a.timestamp <= 1500).length;
  
  // Calculate stats
  const sourceCounts = new Map<string, number>();
  const targetCounts = new Map<string, number>();
  const typeCounts = new Map<string, { count: number; color: string }>();
  
  for (const attack of attacks) {
    sourceCounts.set(attack.sourceCountry, (sourceCounts.get(attack.sourceCountry) || 0) + 1);
    targetCounts.set(attack.targetCountry, (targetCounts.get(attack.targetCountry) || 0) + 1);
    const current = typeCounts.get(attack.type) || { count: 0, color: attack.color };
    typeCounts.set(attack.type, { count: current.count + 1, color: attack.color });
  }

  const topAttackers = Array.from(sourceCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const topTargets = Array.from(targetCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const topTypes = Array.from(typeCounts.entries())
    .map(([name, data]) => ({ name, count: data.count, color: data.color }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 5);

  const maxAttackerCount = topAttackers[0]?.count || 1;
  const maxTargetCount = topTargets[0]?.count || 1;
  const maxTypeCount = topTypes[0]?.count || 1;

  return (
    <div className="h-full flex flex-col gap-3">
      {/* Active Threats Counter */}
      <div className="bg-[#0f172a]/90 backdrop-blur-md border border-slate-800 rounded-xl p-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="relative flex h-4 w-4">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-4 w-4 bg-red-500"></span>
          </div>
          <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Active Threats</h3>
        </div>
        <div className="text-2xl font-mono font-bold text-white tracking-widest">
          {activeCount}
        </div>
      </div>

      {/* Top Attackers */}
      <div className="flex-1 bg-[#0f172a]/90 backdrop-blur-md border border-slate-800 rounded-xl p-4">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
          <svg className="w-4 h-4 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
          </svg>
          Top Attack Sources
        </h3>
        <div className="space-y-3">
          {topAttackers.map((item) => (
            <div key={item.name}>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">{item.name}</span>
                <span className="text-slate-500 font-mono">{item.count}</span>
              </div>
              <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-red-500/80 rounded-full transition-all duration-500"
                     style={{ width: `${(item.count / maxAttackerCount) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Top Targets */}
      <div className="flex-1 bg-[#0f172a]/90 backdrop-blur-md border border-slate-800 rounded-xl p-4">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
          <svg className="w-4 h-4 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
          </svg>
          Top Targeted Countries
        </h3>
        <div className="space-y-3">
          {topTargets.map((item) => (
            <div key={item.name}>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">{item.name}</span>
                <span className="text-slate-500 font-mono">{item.count}</span>
              </div>
              <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-blue-500/80 rounded-full transition-all duration-500"
                     style={{ width: `${(item.count / maxTargetCount) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Attack Vectors */}
      <div className="flex-1 bg-[#0f172a]/90 backdrop-blur-md border border-slate-800 rounded-xl p-4">
        <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-4 flex items-center gap-2">
          <svg className="w-4 h-4 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
          </svg>
          Attack Vectors
        </h3>
        <div className="space-y-3">
          {topTypes.map((item) => (
            <div key={item.name}>
              <div className="flex justify-between text-xs mb-1">
                <span className="text-slate-300">{item.name}</span>
                <span className="text-slate-500 font-mono">{item.count}</span>
              </div>
              <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full rounded-full transition-all duration-500"
                     style={{ backgroundColor: item.color, width: `${(item.count / maxTypeCount) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
