// frontend/app/threat-intel/components/CVESection.tsx
'use client';

import { useState } from 'react';
import { Bug, Flag, HardDrive, ExternalLink, AlertTriangle } from 'lucide-react';

const CVES_DATA = [
  { id: 'CVE-2025-42781', title: 'F5 BIG-IP iControl REST unauthenticated RCE', cvss: 9.8, vendor: 'F5', product: 'BIG-IP 15.x–17.x', exploit: 'Weaponized', kev: true, published: '2h ago' },
  { id: 'CVE-2025-40219', title: 'Fortinet FortiGate SSL-VPN heap overflow', cvss: 9.6, vendor: 'Fortinet', product: 'FortiOS 7.2/7.4', exploit: 'PoC', kev: true, published: '9h ago' },
  { id: 'CVE-2025-39984', title: 'Microsoft Exchange Server privilege escalation', cvss: 8.8, vendor: 'Microsoft', product: 'Exchange 2019 CU14', exploit: 'Weaponized', kev: false, published: '1d ago' },
  { id: 'CVE-2025-38127', title: 'Atlassian Confluence template injection', cvss: 8.1, vendor: 'Atlassian', product: 'Confluence 8.5+', exploit: 'PoC', kev: false, published: '1d ago' },
  { id: 'CVE-2025-37610', title: 'VMware vCenter Server DCERPC memory corruption', cvss: 9.1, vendor: 'Broadcom', product: 'vCenter 7.0/8.0', exploit: 'None', kev: false, published: '2d ago' },
];

export default function CVESection() {
  const [activeFilter, setActiveFilter] = useState('All');

  const filteredCves = CVES_DATA.filter(c => {
    if (activeFilter === 'CISA KEV') return c.kev;
    if (activeFilter === 'Weaponized') return c.exploit === 'Weaponized';
    return true;
  });

  const severityColor = (score: number) => {
    if (score >= 9) return 'text-[#EF4444]';
    if (score >= 7) return 'text-[#F97316]';
    if (score >= 4) return 'text-[#EAB308]';
    return 'text-[#22C55E]';
  };

  const severityBg = (score: number) => {
    if (score >= 9) return 'bg-[#EF4444]';
    if (score >= 7) return 'bg-[#F97316]';
    if (score >= 4) return 'bg-[#EAB308]';
    return 'bg-[#22C55E]';
  };

  return (
    <div className="bg-[#111827] border border-[#1F2937] rounded-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 border-b border-[#1F2937]">
        <div className="flex items-center gap-2">
          <Bug className="w-4 h-4 text-[#2563EB]" />
          <h3 className="text-sm font-semibold">Critical Vulnerabilities</h3>
          <span className="text-[10px] text-[#94A3B8]">· CVEs last 7 days · CVSS ≥ 7.5</span>
        </div>
        <div className="flex items-center gap-1.5">
          {['All', 'CISA KEV', 'Weaponized'].map(filter => (
            <button
              key={filter}
              onClick={() => setActiveFilter(filter)}
              className={`px-2.5 py-1 text-[10px] rounded-md transition-colors ${
                activeFilter === filter 
                  ? 'bg-[#2563EB] text-white' 
                  : 'text-[#94A3B8] hover:text-[#E5E7EB] hover:bg-[#1F2937]'
              }`}
            >
              {filter}
            </button>
          ))}
          <button className="text-[10px] text-[#94A3B8] hover:text-[#E5E7EB] ml-2 transition-colors">
            Open CVE library →
          </button>
        </div>
      </div>

      <ul className="divide-y divide-[#1F2937]">
        {filteredCves.map((c) => {
          const sev = c.cvss >= 9 ? 'critical' : c.cvss >= 7 ? 'high' : 'medium';
          const color = severityColor(c.cvss);
          const bg = severityBg(c.cvss);
          
          return (
            <li key={c.id} className="p-3.5 hover:bg-[#0F172A]/50 transition-colors group">
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded border border-[#1F2937] flex flex-col items-center justify-center shrink-0 bg-[#0F172A]">
                  <span className={`text-sm font-mono font-semibold ${color}`}>
                    {c.cvss.toFixed(1)}
                  </span>
                  <span className="text-[8px] uppercase tracking-wider text-[#94A3B8]">CVSS</span>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                    <span className="font-mono text-[11px] text-[#2563EB]">{c.id}</span>
                    <span className={`text-[9.5px] font-semibold uppercase tracking-wider ${color}`}>
                      {sev}
                    </span>
                    {c.kev && (
                      <span className="text-[9.5px] font-semibold uppercase tracking-wider text-[#EF4444] border border-[#EF4444]/40 bg-[#EF4444]/10 rounded px-1 py-0.5 flex items-center gap-1">
                        <Flag className="h-2.5 w-2.5" /> CISA KEV
                      </span>
                    )}
                    <span className="text-[10px] text-[#94A3B8] ml-auto">{c.published}</span>
                  </div>
                  <div className="text-xs font-medium leading-snug text-[#E5E7EB]">{c.title}</div>
                  <div className="flex items-center gap-3 mt-1 text-[10px] text-[#94A3B8]">
                    <span className="flex items-center gap-1">
                      <HardDrive className="h-3 w-3" /> {c.vendor}
                    </span>
                    <span>·</span>
                    <span>{c.product}</span>
                    <span>·</span>
                    <span className={c.exploit === 'Weaponized' ? 'text-[#EF4444]' : c.exploit === 'PoC' ? 'text-[#F97316]' : 'text-[#94A3B8]'}>
                      Exploit: {c.exploit}
                    </span>
                  </div>
                </div>
                <button className="text-[10px] text-[#94A3B8] hover:text-[#E5E7EB] shrink-0 mt-1 transition-colors">
                  Details →
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {filteredCves.length === 0 && (
        <div className="py-8 text-center text-[#94A3B8]">
          <AlertTriangle className="w-8 h-8 mx-auto mb-2 text-[#94A3B8]/50" />
          <p>No CVEs match the current filter</p>
        </div>
      )}
    </div>
  );
}
