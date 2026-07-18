'use client';

import { useEffect, useRef } from 'react';
import { Attack } from '@/lib/attackService';

interface ThreatLogProps {
  attacks: Attack[];
}

export default function ThreatLog({ attacks }: ThreatLogProps) {
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = 0;
    }
  }, [attacks]);

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return date.toTimeString().split(' ')[0] + '.' + String(date.getMilliseconds()).padStart(3, '0');
  };

  return (
    <div className="h-full flex flex-col bg-[#0f172a]/90 backdrop-blur-md border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
      <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between bg-slate-900/50">
        <h2 className="text-sm font-semibold text-slate-200 uppercase tracking-wider flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
          Live Threat Log
        </h2>
        <span className="text-xs font-mono text-slate-500">{attacks.length} events</span>
      </div>
      
      <div ref={logRef} className="flex-1 overflow-y-auto p-2 space-y-1 scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent">
        {attacks.slice(0, 50).map((attack) => (
          <div key={attack.id} className="text-xs font-mono p-2 rounded hover:bg-slate-800/50 transition-colors border-l-2"
               style={{ borderLeftColor: attack.color }}>
            <div className="flex justify-between items-start mb-1">
              <span className="text-slate-400">{formatTime(attack.timestamp)}</span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold"
                    style={{ color: attack.color, backgroundColor: attack.color + '20' }}>
                {attack.type}
              </span>
            </div>
            <div className="flex items-center gap-2 text-slate-300">
              <span className="truncate w-20" title={attack.sourceCountry}>{attack.sourceCountry}</span>
              <span className="text-slate-600">→</span>
              <span className="truncate w-20" title={attack.targetCountry}>{attack.targetCountry}</span>
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-slate-500">
              <span>IP: {attack.ip}</span>
              <span>PORT: {attack.port}</span>
            </div>
          </div>
        ))}
        {attacks.length === 0 && (
          <div className="text-center text-slate-500 text-sm py-8">Waiting for attacks...</div>
        )}
      </div>
    </div>
  );
}
