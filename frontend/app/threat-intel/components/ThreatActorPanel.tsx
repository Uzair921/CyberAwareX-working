// frontend/app/threat-intel/components/ThreatActorPanel.tsx
'use client';

import { useState } from 'react';
import { UserCircle2, AlertTriangle, Share2, Bookmark, ExternalLink, Shield, Target, Globe } from 'lucide-react';

const ACTOR_DATA = {
  id: 'apt29',
  name: 'APT29 · Cozy Bear',
  aliases: ['Nobelium', 'Midnight Blizzard', 'The Dukes'],
  origin: 'Russia',
  status: 'Active',
  description: 'Attributed: SVR (Russia) · Active since 2008. State-sponsored espionage group targeting governments, military, and technology sectors.',
  techniques: [
    { id: 'T1566.001', name: 'Spearphishing Attachment' },
    { id: 'T1059.001', name: 'PowerShell' },
    { id: 'T1071.001', name: 'Web Protocols C2' },
    { id: 'T1486', name: 'Data Encrypted for Impact' },
    { id: 'T1567.002', name: 'Exfiltration to Cloud' },
    { id: 'T1027', name: 'Obfuscated Files' }
  ],
  target_industries: ['Government', 'Defense', 'Technology', 'NGO', 'Financial'],
  target_regions: ['North America', 'European Union', 'United Kingdom', 'Ukraine'],
  malware: ['EMBERBEAR', 'SnakeLoader', 'SlateWisp', 'CobaltStrike'],
  indicators: ['185.220.101.42', 'svc-update.cn', 'a3f9…c81d2b7e', 'invoice-billpay.top']
};

export default function ThreatActorPanel() {
  const [actorType, setActorType] = useState('APT');

  return (
    <div className="bg-[#111827] border border-[#1F2937] rounded-lg">
      <div className="flex items-center justify-between p-3 border-b border-[#1F2937]">
        <div className="flex items-center gap-2">
          <UserCircle2 className="w-4 h-4 text-[#2563EB]" />
          <h3 className="text-sm font-semibold">Threat Actor Intelligence</h3>
          <span className="text-[10px] text-[#94A3B8]">· Featured adversary profile</span>
        </div>
        <div className="flex items-center gap-1.5">
          {['APT', 'Cybercrime', 'Hacktivist'].map(type => (
            <button
              key={type}
              onClick={() => setActorType(type)}
              className={`px-2.5 py-1 text-[10px] rounded-md transition-colors ${
                actorType === type 
                  ? 'bg-[#2563EB] text-white' 
                  : 'text-[#94A3B8] hover:text-[#E5E7EB] hover:bg-[#1F2937]'
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4">
        <div className="flex items-start gap-3 pb-3 border-b border-[#1F2937]">
          <div className="h-11 w-11 rounded bg-[#EF4444]/10 border border-[#EF4444]/30 flex items-center justify-center shrink-0">
            <AlertTriangle className="h-5 w-5 text-[#EF4444]" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm font-semibold text-[#E5E7EB]">{ACTOR_DATA.name}</h4>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#EF4444] border border-[#EF4444]/40 bg-[#EF4444]/10 rounded px-1.5 py-0.5">
                {ACTOR_DATA.origin} · Nation-state
              </span>
            </div>
            <div className="text-[11px] text-[#94A3B8] mt-0.5">
              {ACTOR_DATA.description}
            </div>
          </div>
          <button className="text-[10px] text-[#2563EB] hover:underline shrink-0 transition-colors">
            Full profile →
          </button>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 py-3 border-b border-[#1F2937] text-xs">
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-[#94A3B8]">Aliases</dt>
            <dd className="mt-0.5 text-[#E5E7EB]">{ACTOR_DATA.aliases.join(' · ')}</dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-[#94A3B8]">Motivation</dt>
            <dd className="mt-0.5 text-[#E5E7EB]">Espionage · Intelligence collection</dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-[#94A3B8]">Target Industries</dt>
            <dd className="mt-0.5 text-[#E5E7EB]">{ACTOR_DATA.target_industries.join(' · ')}</dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-[#94A3B8]">Target Regions</dt>
            <dd className="mt-0.5 text-[#E5E7EB]">{ACTOR_DATA.target_regions.join(' · ')}</dd>
          </div>
        </dl>

        <div className="py-3 border-b border-[#1F2937]">
          <div className="text-[10px] uppercase tracking-wider text-[#94A3B8] mb-2">
            MITRE ATT&CK Techniques
          </div>
          <div className="flex flex-wrap gap-1.5">
            {ACTOR_DATA.techniques.map((t) => (
              <span
                key={t.id}
                className="text-[10px] px-2 py-1 rounded border border-[#1F2937] bg-[#0F172A] hover:border-[#2563EB]/40 hover:bg-[#2563EB]/5 cursor-default transition-colors"
                title={t.name}
              >
                <span className="font-mono text-[#2563EB]">{t.id}</span>
                <span className="text-[#94A3B8]"> · {t.name}</span>
              </span>
            ))}
          </div>
        </div>

        <div className="py-3 border-b border-[#1F2937] grid grid-cols-2 gap-4">
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#94A3B8] mb-1.5">
              Related Malware
            </div>
            <div className="flex flex-wrap gap-1.5">
              {ACTOR_DATA.malware.map((m) => (
                <span
                  key={m}
                  className="text-[10px] px-1.5 py-0.5 rounded bg-[#F97316]/10 border border-[#F97316]/30 text-[#F97316] font-mono"
                >
                  {m}
                </span>
              ))}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#94A3B8] mb-1.5">
              Associated Indicators
            </div>
            <ul className="space-y-1">
              {ACTOR_DATA.indicators.slice(0, 4).map((i) => (
                <li key={i} className="text-[10px] font-mono text-[#94A3B8] truncate">
                  {i}
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="pt-3 flex items-center gap-2">
          <button className="h-7 px-2.5 rounded border border-[#1F2937] text-[10px] hover:bg-[#1F2937] flex items-center gap-1 transition-colors">
            <Share2 className="h-3 w-3" /> Pivot to Graph
          </button>
          <button className="h-7 px-2.5 rounded border border-[#1F2937] text-[10px] hover:bg-[#1F2937] flex items-center gap-1 transition-colors">
            <Bookmark className="h-3 w-3" /> Watchlist
          </button>
        </div>
      </div>
    </div>
  );
}
