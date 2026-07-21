// frontend/app/threat-intel/components/ThreatSidebar.tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  LayoutDashboard, Fingerprint, Bug, Users, ShieldAlert,
  Rss, Target, Bookmark, SlidersHorizontal, AlertTriangle,
  Globe, Activity, Database, FileText, RefreshCw,
  ChevronDown, ChevronRight, Circle, Settings, LogOut
} from 'lucide-react';

interface NavItem {
  label: string;
  icon: any;
  active?: boolean;
  count?: number;
  children?: { label: string; count?: number; path?: string }[];
  path?: string;
}

const NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard', icon: LayoutDashboard, active: true, path: '/threat-intel' },
  {
    label: 'IOC Intelligence',
    icon: Fingerprint,
    children: [
      { label: 'IP Addresses', count: 1284, path: '/threat-intel/iocs/ip' },
      { label: 'Domains', count: 942, path: '/threat-intel/iocs/domain' },
      { label: 'URLs', count: 3120, path: '/threat-intel/iocs/url' },
      { label: 'File Hashes', count: 5786, path: '/threat-intel/iocs/hash' },
      { label: 'Certificates', count: 214, path: '/threat-intel/iocs/cert' },
    ],
  },
  {
    label: 'Vulnerability Intelligence',
    icon: Bug,
    children: [
      { label: 'CVEs', count: 218, path: '/threat-intel/cves' },
      { label: 'CISA KEV', count: 34, path: '/threat-intel/kev' },
    ],
  },
  { label: 'Threat Actors', icon: Users, count: 148, path: '/threat-intel/actors' },
  { label: 'Malware Intelligence', icon: ShieldAlert, count: 612, path: '/threat-intel/malware' },
  { label: 'Security News', icon: Rss, path: '/threat-intel/news' },
  { label: 'Threat Campaigns', icon: Target, count: 27, path: '/threat-intel/campaigns' },
  { label: 'Reports', icon: Bookmark, path: '/threat-intel/reports' },
  { label: 'Feed Management', icon: SlidersHorizontal, path: '/threat-intel/feeds' },
];

export default function ThreatSidebar({ activeTab, onTabChange }: any) {
  const router = useRouter();
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    'IOC Intelligence': true,
    'Vulnerability Intelligence': true,
  });

  const toggleSection = (label: string) => {
    setOpenSections(prev => ({ ...prev, [label]: !prev[label] }));
  };

  return (
    <aside className="w-56 shrink-0 border-r border-[#1F2937] bg-[#0F172A] min-h-[calc(100vh-56px)] sticky top-14 self-start hidden md:block">
      <div className="p-3 border-b border-[#1F2937]">
        <div className="text-[10px] uppercase tracking-[0.14em] text-[#94A3B8] mb-1.5 px-1">
          Workspace
        </div>
        <button className="w-full flex items-center gap-2 h-8 px-2 rounded-md bg-[#111827] border border-[#1F2937] hover:border-[#1F2937] transition-colors">
          <div className="h-5 w-5 rounded bg-[#2563EB]/20 border border-[#2563EB]/40 flex items-center justify-center text-[10px] font-semibold text-[#2563EB]">
            AC
          </div>
          <div className="text-left flex-1">
            <div className="text-[11px] font-medium">Acme Corp</div>
            <div className="text-[10px] text-[#64748B]">Production</div>
          </div>
          <ChevronDown className="h-3.5 w-3.5 text-[#64748B]" />
        </button>
      </div>

      <nav className="p-2">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const hasChildren = !!item.children?.length;
          const isOpen = openSections[item.label];
          const isActive = activeTab === item.label.toLowerCase().replace(/ /g, '_');

          return (
            <div key={item.label} className="mb-0.5">
              <button
                onClick={() => {
                  if (hasChildren) {
                    toggleSection(item.label);
                  } else if (item.path) {
                    router.push(item.path);
                  }
                  onTabChange?.(item.label.toLowerCase().replace(/ /g, '_'));
                }}
                className={`w-full flex items-center gap-2 h-8 px-2 rounded-md text-[11.5px] transition-colors ${
                  isActive
                    ? 'bg-[#2563EB]/10 text-[#E5E7EB] border-l-2 border-[#2563EB] -ml-[2px] pl-[10px]'
                    : 'text-[#94A3B8] hover:text-[#E5E7EB] hover:bg-[#1F2937]'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="flex-1 text-left truncate">{item.label}</span>
                {item.count !== undefined && (
                  <span className="text-[10px] font-mono text-[#64748B]">
                    {item.count.toLocaleString()}
                  </span>
                )}
                {hasChildren && (
                  <ChevronRight
                    className={`h-3.5 w-3.5 transition-transform ${isOpen ? 'rotate-90' : ''}`}
                  />
                )}
              </button>

              {hasChildren && isOpen && (
                <div className="ml-6 mt-0.5 mb-1 border-l border-[#1F2937] pl-2">
                  {item.children!.map((child) => (
                    <button
                      key={child.label}
                      onClick={() => child.path && router.push(child.path)}
                      className="w-full flex items-center h-7 px-2 rounded-md text-[11px] text-[#94A3B8] hover:text-[#E5E7EB] hover:bg-[#1F2937] transition-colors"
                    >
                      <span className="flex-1 text-left">{child.label}</span>
                      <span className="text-[10px] font-mono text-[#64748B]">
                        {child.count?.toLocaleString()}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="mx-3 my-4 p-3 rounded-md border border-[#1F2937] bg-[#111827]">
        <div className="flex items-center gap-2 mb-1.5">
          <div className="h-1.5 w-1.5 rounded-full bg-[#22C55E] animate-pulse" />
          <span className="text-[10px] font-medium">Feed Ingestion</span>
        </div>
        <div className="text-[10px] text-[#94A3B8] mb-2">
          14 of 14 feeds healthy · 42s ago
        </div>
        <div className="h-1 bg-[#1F2937] rounded overflow-hidden">
          <div className="h-full w-[92%] bg-[#22C55E]" />
        </div>
      </div>

      <div className="mx-3 mb-3">
        <button className="w-full flex items-center gap-2 px-3 py-2 rounded-md hover:bg-[#1F2937] text-[11px] text-[#94A3B8] hover:text-[#E5E7EB] transition-colors">
          <Settings className="h-3.5 w-3.5" />
          Settings
        </button>
        <button className="w-full flex items-center gap-2 px-3 py-2 rounded-md hover:bg-[#1F2937] text-[11px] text-[#94A3B8] hover:text-[#E5E7EB] transition-colors">
          <LogOut className="h-3.5 w-3.5" />
          Logout
        </button>
      </div>
    </aside>
  );
}
