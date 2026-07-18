'use client';

import { useState, useEffect, useRef } from 'react';
import { useAttackStore, generateAttack } from '@/lib/attackService';
import AttackCanvas from './AttackCanvas';
import ThreatStatsPanel from './ThreatStatsPanel';
import ThreatLog from './ThreatLog';

export default function LiveMapView() {
  const { attacks, addAttack, getActiveCount, getRecentAttacks } = useAttackStore();
  const [isGenerating, setIsGenerating] = useState(true);

  // Generate attacks continuously
  useEffect(() => {
    // Initial batch
    for (let i = 0; i < 30; i++) {
      addAttack(generateAttack());
    }

    const interval = setInterval(() => {
      addAttack(generateAttack());
    }, 200 + Math.random() * 600);

    return () => clearInterval(interval);
  }, [addAttack]);

  const activeCount = getActiveCount();
  const recentAttacks = getRecentAttacks();

  return (
    <div className="relative w-full h-[600px] bg-[#0a0f18] rounded-xl overflow-hidden border border-slate-800">
      {/* Background grid */}
      <div className="absolute inset-0 z-0 opacity-20 pointer-events-none"
           style={{
             backgroundImage: 'linear-gradient(#1e293b 1px, transparent 1px), linear-gradient(90deg, #1e293b 1px, transparent 1px)',
             backgroundSize: '40px 40px'
           }} />
      
      {/* Canvas for attack animations */}
      <AttackCanvas attacks={attacks} width={1200} height={600} />

      {/* Live badge */}
      <div className="absolute top-4 left-4 z-20 flex items-center gap-2 bg-black/50 px-3 py-1.5 rounded-full border border-red-500/30">
        <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
        <span className="text-xs font-mono text-white">LIVE</span>
        <span className="text-xs font-mono text-red-400">{activeCount} attacks/sec</span>
      </div>

      {/* Stats Panel - Left */}
      <div className="absolute top-4 left-4 z-20 w-72 h-[calc(100%-80px)] pointer-events-none">
        <div className="pointer-events-auto h-full overflow-y-auto scrollbar-thin scrollbar-thumb-slate-700 scrollbar-track-transparent">
          <ThreatStatsPanel attacks={attacks} />
        </div>
      </div>

      {/* Log Panel - Right */}
      <div className="absolute top-4 right-4 z-20 w-80 h-[calc(100%-80px)] pointer-events-none">
        <div className="pointer-events-auto h-full">
          <ThreatLog attacks={recentAttacks} />
        </div>
      </div>

      {/* Bottom info */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 bg-black/50 px-4 py-1.5 rounded-full border border-slate-700/50">
        <span className="text-xs text-slate-400 font-mono">
          🌍 {attacks.length} attacks • {new Date().toLocaleTimeString()}
        </span>
      </div>
    </div>
  );
}
