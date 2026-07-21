// frontend/app/threat-intel/components/ThreatMap.tsx
'use client';

import { useState, useMemo } from 'react';
import { Globe, Maximize2, Minimize2 } from 'lucide-react';

interface ThreatMapProps {
  data: any[];
  flows: any[];
  liveCount: number;
  fullscreen?: boolean;
  onCountryClick?: (code: string) => void;
}

export default function ThreatMap({ data, flows, liveCount, fullscreen = false, onCountryClick }: ThreatMapProps) {
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const maxCount = Math.max(...(data?.map((d: any) => d.count) || [1]), 1);

  const getCountryColor = (count: number) => {
    const ratio = count / maxCount;
    if (ratio > 0.8) return 'bg-[#EF4444]';
    if (ratio > 0.5) return 'bg-[#F97316]';
    if (ratio > 0.2) return 'bg-[#EAB308]';
    return 'bg-[#22C55E]';
  };

  // Generate world map dots
  const worldDots = useMemo(() => {
    const dots: { x: number; y: number }[] = [];
    const regions: Array<[number, number, number, number, number]> = [
      [10, 25, 28, 55, 0.45],
      [22, 50, 38, 78, 0.5],
      [42, 20, 62, 55, 0.55],
      [42, 45, 55, 72, 0.45],
      [60, 20, 90, 55, 0.55],
      [75, 60, 88, 75, 0.35],
    ];
    let seed = 1337;
    const rand = () => {
      seed = (seed * 9301 + 49297) % 233280;
      return seed / 233280;
    };
    for (const [x1, y1, x2, y2, d] of regions) {
      for (let x = x1; x <= x2; x += 1.6) {
        for (let y = y1; y <= y2; y += 2.4) {
          if (rand() < d) dots.push({ x: +x.toFixed(2), y: +y.toFixed(2) });
        }
      }
    }
    return dots;
  }, []);

  return (
    <div className="bg-[#111827] border border-[#1F2937] rounded-lg overflow-hidden">
      <div className="flex items-center justify-between p-3 border-b border-[#1F2937]">
        <div className="flex items-center gap-2">
          <Globe className="w-4 h-4 text-[#2563EB]" />
          <h3 className="text-sm font-semibold">Global Threat Activity</h3>
          <span className="text-[10px] text-[#22C55E] animate-pulse">● LIVE</span>
          <span className="text-[10px] text-[#94A3B8]">{data?.length || 0} countries affected</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 text-[10px] text-[#94A3B8]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#EF4444] animate-pulse" />
            <span>Critical</span>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-[#94A3B8]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#F97316]" />
            <span>High</span>
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-[#94A3B8]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#EAB308]" />
            <span>Medium</span>
          </div>
          <button 
            onClick={() => setIsFullscreen(!isFullscreen)}
            className="p-1 rounded hover:bg-[#1F2937] transition-colors"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5 text-[#94A3B8]" /> : <Maximize2 className="w-3.5 h-3.5 text-[#94A3B8]" />}
          </button>
        </div>
      </div>

      <div className={`relative ${isFullscreen ? 'h-[600px]' : 'aspect-[16/8]'} bg-[#0A0F1C]`}>
        <svg viewBox="0 0 100 60" className="absolute inset-0 w-full h-full">
          {worldDots.map((p, i) => (
            <circle key={i} cx={p.x} cy={p.y} r="0.35" fill="#1F2937" />
          ))}
        </svg>

        {data?.map((country: any) => {
          const color = getCountryColor(country.count);
          const size = Math.max(6, Math.min(20, Math.log10(country.count + 1) * 4));
          const x = (country.lng + 180) / 360 * 100;
          const y = (90 - country.lat) / 180 * 100;

          return (
            <div
              key={country.code}
              className="absolute -translate-x-1/2 -translate-y-1/2 group cursor-pointer"
              style={{ left: `${x}%`, top: `${y}%` }}
              onClick={() => {
                setSelectedCountry(country.code);
                onCountryClick?.(country.code);
              }}
            >
              <div 
                className={`absolute rounded-full animate-pulse ${color}`}
                style={{ width: size * 2, height: size * 2, left: -size / 2, top: -size / 2, opacity: 0.25 }}
              />
              <div
                className={`block rounded-full border border-white/30 shadow-lg ${color}`}
                style={{ width: size, height: size }}
              />
              <div className="absolute left-3 top-3 hidden group-hover:block bg-[#111827] border border-[#1F2937] rounded-md px-2 py-1 whitespace-nowrap text-[11px] shadow-lg z-10">
                <div className="font-medium text-[#E5E7EB]">{country.name}</div>
                <div className="text-[#94A3B8] font-mono">{country.count.toLocaleString()} events</div>
              </div>
            </div>
          );
        })}

        {/* Top countries list */}
        <div className="absolute bottom-2 left-2 bg-[#0F172A]/90 backdrop-blur-sm border border-[#1F2937] rounded px-2 py-1.5 max-w-[200px]">
          <div className="text-[10px] text-[#94A3B8] uppercase tracking-wider mb-1">Top Sources</div>
          <div className="space-y-0.5">
            {data?.slice(0, 5).map((country: any, i: number) => (
              <div key={country.code} className="flex items-center gap-2 text-[10px]">
                <span className="text-[#64748B] w-3">{i + 1}</span>
                <span className="text-[#94A3B8] font-mono w-5">{country.code}</span>
                <div className="flex-1 h-1 bg-[#1F2937] rounded overflow-hidden">
                  <div className={`h-full ${getCountryColor(country.count)}`} style={{ width: `${(country.count / maxCount) * 100}%` }} />
                </div>
                <span className="text-[#E5E7EB] font-mono text-[9px]">{country.count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Live counter */}
        <div className="absolute top-2 left-2 bg-[#0F172A]/90 backdrop-blur-sm border border-[#1F2937] rounded px-2 py-1.5 flex items-center gap-2 text-[10px]">
          <span className="w-1.5 h-1.5 bg-[#22C55E] rounded-full animate-pulse" />
          <span className="text-[#94A3B8] uppercase tracking-wider">Live Attacks:</span>
          <span className="text-[#E5E7EB] font-bold">{liveCount || 0}</span>
        </div>
      </div>
    </div>
  );
}
