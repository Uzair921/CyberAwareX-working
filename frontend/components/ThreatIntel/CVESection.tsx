'use client';

import { useEffect, useMemo, useState } from 'react';
import { Bug, ExternalLink, AlertTriangle, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';

type CveItem = {
  id: string;
  cve_id: string;
  title: string;
  cvss: number;
  severity: string;
  description?: string;
  source?: string;
  published?: string;
  source_url?: string;
};

function parseCvss(indicators: any[]): number {
  if (!Array.isArray(indicators)) return 0;
  for (const ind of indicators) {
    const s = String(ind);
    const m = s.match(/CVSS[:\s]*([0-9.]+)/i);
    if (m) return parseFloat(m[1]) || 0;
  }
  return 0;
}

function extractCveId(title: string, indicators: any[]): string {
  const blob = `${title || ''} ${(indicators || []).join(' ')}`;
  const m = blob.match(/CVE-\d{4}-\d{4,7}/i);
  return m ? m[0].toUpperCase() : title || 'Unknown';
}

export default function CVESection({ incidents }: { incidents?: any[] }) {
  const [activeFilter, setActiveFilter] = useState('All');
  const [remote, setRemote] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // If parent already passed incidents, skip extra fetch
    if (incidents && incidents.length > 0) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await api.get('/api/v1/threat-intel/incidents?limit=200');
        if (!cancelled) setRemote(res.data?.incidents || []);
      } catch {
        if (!cancelled) setRemote([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [incidents]);

  const sourceList = incidents && incidents.length > 0 ? incidents : remote;

  const cves: CveItem[] = useMemo(() => {
    const out: CveItem[] = [];
    for (const inc of sourceList || []) {
      const src = (inc.source || '').toLowerCase();
      const cat = (inc.category || '').toLowerCase();
      const title = inc.title || '';
      const isVuln =
        src === 'nvd' ||
        cat.includes('vuln') ||
        /CVE-\d{4}-\d+/i.test(title) ||
        (Array.isArray(inc.indicators) &&
          inc.indicators.some((x: any) => /CVE-\d{4}-\d+/i.test(String(x))));

      if (!isVuln) continue;

      const cvss = parseCvss(inc.indicators) || 0;
      const severity =
        (inc.severity || '').toLowerCase() ||
        (cvss >= 9 ? 'critical' : cvss >= 7 ? 'high' : cvss >= 4 ? 'medium' : 'low');

      out.push({
        id: inc.id,
        cve_id: extractCveId(title, inc.indicators),
        title: title.replace(/^CVE-CVE-/i, 'CVE-'),
        cvss,
        severity,
        description: inc.description,
        source: inc.source,
        published: inc.published_date || inc.published,
        source_url: inc.source_url,
      });
    }
    // sort by cvss desc
    out.sort((a, b) => (b.cvss || 0) - (a.cvss || 0));
    return out;
  }, [sourceList]);

  const filtered = cves.filter((c) => {
    if (activeFilter === 'Critical') return c.severity === 'critical' || c.cvss >= 9;
    if (activeFilter === 'High+') return c.cvss >= 7 || ['critical', 'high'].includes(c.severity);
    return true;
  });

  const severityColor = (score: number, sev: string) => {
    if (score >= 9 || sev === 'critical') return 'text-[#EF4444]';
    if (score >= 7 || sev === 'high') return 'text-[#F97316]';
    if (score >= 4 || sev === 'medium') return 'text-[#EAB308]';
    return 'text-[#22C55E]';
  };

  return (
    <div className="bg-[#111827] border border-[#1F2937] rounded-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 border-b border-[#1F2937]">
        <div className="flex items-center gap-2">
          <Bug className="w-4 h-4 text-[#2563EB]" />
          <h3 className="text-sm font-semibold">Critical Vulnerabilities</h3>
          <span className="text-[10px] text-[#94A3B8]">· {cves.length} from threat intel</span>
        </div>
        <div className="flex items-center gap-1.5">
          {['All', 'Critical', 'High+'].map((filter) => (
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
        </div>
      </div>

      {loading ? (
        <div className="py-10 flex items-center justify-center gap-2 text-[#94A3B8] text-xs">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading CVEs…
        </div>
      ) : filtered.length === 0 ? (
        <div className="py-8 text-center text-[#94A3B8]">
          <AlertTriangle className="w-8 h-8 mx-auto mb-2 text-[#94A3B8]/50" />
          <p className="text-xs">No vulnerability incidents found</p>
          <p className="text-[10px] mt-1">Run NVD fetch on backend to populate</p>
        </div>
      ) : (
        <ul className="divide-y divide-[#1F2937] max-h-[480px] overflow-y-auto">
          {filtered.slice(0, 30).map((c) => {
            const color = severityColor(c.cvss, c.severity);
            return (
              <li key={c.id} className="p-3.5 hover:bg-[#0F172A]/50 transition-colors">
                <div className="flex items-start gap-3">
                  <div className="w-11 h-11 rounded border border-[#1F2937] flex flex-col items-center justify-center shrink-0 bg-[#0F172A]">
                    <span className={`text-sm font-mono font-semibold ${color}`}>
                      {c.cvss ? c.cvss.toFixed(1) : '—'}
                    </span>
                    <span className="text-[8px] uppercase tracking-wider text-[#94A3B8]">CVSS</span>
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                      <span className="font-mono text-[11px] text-[#2563EB]">{c.cve_id}</span>
                      <span className={`text-[9.5px] font-semibold uppercase tracking-wider ${color}`}>
                        {c.severity}
                      </span>
                      {c.published && (
                        <span className="text-[10px] text-[#94A3B8] ml-auto">
                          {String(c.published).split('T')[0]}
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-medium leading-snug text-[#E5E7EB] line-clamp-2">
                      {c.title}
                    </div>
                    <div className="flex items-center gap-2 mt-1 text-[10px] text-[#94A3B8]">
                      <span>{c.source || 'NVD'}</span>
                    </div>
                  </div>
                  {c.source_url && (
                    <a
                      href={c.source_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] text-[#94A3B8] hover:text-[#E5E7EB] shrink-0 mt-1 flex items-center gap-1"
                    >
                      Details <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
