// frontend/app/threat-intel/components/RelationshipGraph.tsx
'use client';

import { useState } from 'react';
import { Link2, UserCircle2, ShieldAlert, Fingerprint, Bug, Siren, ExternalLink, ZoomIn, ZoomOut, Maximize2 } from 'lucide-react';

interface GraphNode {
  id: string;
  label: string;
  sub: string;
  x: number;
  y: number;
  kind: 'actor' | 'malware' | 'ioc' | 'cve' | 'incident';
}

interface RelationshipGraphProps {
  incidents?: any[];
}

export default function RelationshipGraph({ incidents = [] }: RelationshipGraphProps) {
  const [zoom, setZoom] = useState(1);

  const nodes: GraphNode[] = [
    { id: 'actor', label: 'APT29', sub: 'Threat Actor', x: 120, y: 60, kind: 'actor' },
    { id: 'mal1', label: 'EMBERBEAR', sub: 'Malware', x: 340, y: 40, kind: 'malware' },
    { id: 'mal2', label: 'SnakeLoader', sub: 'Malware', x: 340, y: 130, kind: 'malware' },
    { id: 'ioc1', label: '185.220.101.42', sub: 'IPv4', x: 560, y: 30, kind: 'ioc' },
    { id: 'ioc2', label: 'svc-update.cn', sub: 'Domain', x: 560, y: 100, kind: 'ioc' },
    { id: 'ioc3', label: 'a3f9…c81d', sub: 'SHA-256', x: 560, y: 170, kind: 'ioc' },
    { id: 'cve1', label: 'CVE-2025-42781', sub: 'CVSS 9.8', x: 340, y: 240, kind: 'cve' },
    { id: 'inc1', label: 'INC-8842', sub: 'Incident · EU-WEST-2', x: 560, y: 260, kind: 'incident' },
  ];

  const edges: [string, string][] = [
    ['actor', 'mal1'],
    ['actor', 'mal2'],
    ['mal1', 'ioc1'],
    ['mal1', 'ioc2'],
    ['mal2', 'ioc3'],
    ['actor', 'cve1'],
    ['cve1', 'inc1'],
    ['ioc2', 'inc1'],
  ];

  const nodeMap = Object.fromEntries(nodes.map(n => [n.id, n]));

  const kindStyle: Record<string, { fill: string; stroke: string; text: string; icon: React.ReactNode }> = {
    actor: {
      fill: 'rgba(239,68,68,0.10)',
      stroke: '#EF4444',
      text: '#FCA5A5',
      icon: <UserCircle2 className="h-3 w-3" />,
    },
    malware: {
      fill: 'rgba(249,115,22,0.10)',
      stroke: '#F97316',
      text: '#FDBA74',
      icon: <ShieldAlert className="h-3 w-3" />,
    },
    ioc: {
      fill: 'rgba(37,99,235,0.10)',
      stroke: '#2563EB',
      text: '#93C5FD',
      icon: <Fingerprint className="h-3 w-3" />,
    },
    cve: {
      fill: 'rgba(234,179,8,0.10)',
      stroke: '#EAB308',
      text: '#FDE68A',
      icon: <Bug className="h-3 w-3" />,
    },
    incident: {
      fill: 'rgba(34,197,94,0.10)',
      stroke: '#22C55E',
      text: '#86EFAC',
      icon: <Siren className="h-3 w-3" />,
    },
  };

  return (
    <div className="bg-[#111827] border border-[#1F2937] rounded-lg">
      <div className="flex items-center justify-between p-3 border-b border-[#1F2937]">
        <div className="flex items-center gap-2">
          <Link2 className="w-4 h-4 text-[#2563EB]" />
          <h3 className="text-sm font-semibold">Threat Relationship Graph</h3>
          <span className="text-[10px] text-[#94A3B8]">· APT29 investigation · pivoted view</span>
        </div>
        <div className="flex items-center gap-1.5">
          <div className="flex items-center rounded-md border border-[#1F2937] overflow-hidden">
            {['Graph', 'Table', 'Timeline'].map(option => (
              <button
                key={option}
                className={`px-2.5 py-1 text-[10px] transition-colors ${
                  option === 'Graph' 
                    ? 'bg-[#2563EB] text-white' 
                    : 'text-[#94A3B8] hover:text-[#E5E7EB] hover:bg-[#1F2937]'
                }`}
              >
                {option}
              </button>
            ))}
          </div>
          <button className="text-[10px] text-[#94A3B8] hover:text-[#E5E7EB] transition-colors">
            Open in Analyst →
          </button>
        </div>
      </div>

      <div className="relative bg-[#0A0F1C]">
        <svg viewBox="0 0 720 320" className="w-full h-[340px]">
          <defs>
            <pattern id="graph-grid" width="24" height="24" patternUnits="userSpaceOnUse">
              <path d="M 24 0 L 0 0 0 24" fill="none" stroke="#1F2937" strokeWidth="1" />
            </pattern>
          </defs>
          <rect width="720" height="320" fill="url(#graph-grid)" />

          {edges.map(([a, b], i) => {
            const s = nodeMap[a];
            const t = nodeMap[b];
            if (!s || !t) return null;
            return (
              <g key={i}>
                <line
                  x1={s.x + 60}
                  y1={s.y + 18}
                  x2={t.x}
                  y2={t.y + 18}
                  stroke="#1F2937"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
                <circle r="2" fill="#2563EB" opacity="0.6">
                  <animate 
                    attributeName="cx" 
                    from={s.x + 60} 
                    to={t.x} 
                    dur="3s" 
                    repeatCount="indefinite" 
                  />
                  <animate 
                    attributeName="cy" 
                    from={s.y + 18} 
                    to={t.y + 18} 
                    dur="3s" 
                    repeatCount="indefinite" 
                  />
                </circle>
              </g>
            );
          })}
        </svg>

        <div className="absolute inset-0">
          {nodes.map((n) => {
            const st = kindStyle[n.kind];
            if (!st) return null;
            
            return (
              <div
                key={n.id}
                className="absolute rounded-md border px-2 py-1.5 text-[10px] backdrop-blur-sm cursor-pointer hover:scale-105 transition-transform"
                style={{
                  left: `${(n.x / 720) * 100}%`,
                  top: `${(n.y / 320) * 100}%`,
                  width: 130,
                  background: st.fill,
                  borderColor: st.stroke,
                  color: st.text,
                  transform: 'translate(-50%, -50%)',
                }}
              >
                <div className="flex items-center gap-1.5 font-medium truncate">
                  {st.icon}
                  <span className="truncate">{n.label}</span>
                </div>
                <div className="text-[9px] text-[#94A3B8] truncate">{n.sub}</div>
              </div>
            );
          })}
        </div>

        <div className="absolute bottom-2 left-2 flex items-center gap-3 bg-[#0F172A]/90 border border-[#1F2937] rounded px-2 py-1.5 text-[9px]">
          {[
            { l: 'Actor', c: '#EF4444' },
            { l: 'Malware', c: '#F97316' },
            { l: 'IOC', c: '#2563EB' },
            { l: 'CVE', c: '#EAB308' },
            { l: 'Incident', c: '#22C55E' },
          ].map((x) => (
            <span key={x.l} className="flex items-center gap-1">
              <span className="h-1.5 w-1.5 rounded-sm" style={{ background: x.c }} />
              <span className="text-[#94A3B8]">{x.l}</span>
            </span>
          ))}
        </div>

        <div className="absolute top-2 right-2 flex flex-col gap-1">
          <button 
            onClick={() => setZoom(Math.min(zoom + 0.1, 2))}
            className="h-7 w-7 rounded border border-[#1F2937] bg-[#0F172A] text-[#94A3B8] hover:text-[#E5E7EB] flex items-center justify-center transition-colors"
          >
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button 
            onClick={() => setZoom(Math.max(zoom - 0.1, 0.5))}
            className="h-7 w-7 rounded border border-[#1F2937] bg-[#0F172A] text-[#94A3B8] hover:text-[#E5E7EB] flex items-center justify-center transition-colors"
          >
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button className="h-7 w-7 rounded border border-[#1F2937] bg-[#0F172A] text-[#94A3B8] hover:text-[#E5E7EB] flex items-center justify-center transition-colors">
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
