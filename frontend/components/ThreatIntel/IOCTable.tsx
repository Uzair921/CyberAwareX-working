'use client';

import { useEffect, useMemo, useState } from 'react';
import { Search, Fingerprint, AlertTriangle, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { api } from '@/lib/api';

export default function IOCTable({ incidents = [] }: any) {
  const [activeCategory, setActiveCategory] = useState('All');
  const [selectedIoc, setSelectedIoc] = useState<any>(null);
  const [enrichment, setEnrichment] = useState<any>(null);
  const [enrichLoading, setEnrichLoading] = useState(false);

  useEffect(() => {
    if (!selectedIoc) {
      setEnrichment(null);
      return;
    }
    let cancelled = false;
    const fetchEnrichment = async () => {
      setEnrichLoading(true);
      setEnrichment(null);
      try {
        let res;
        if (selectedIoc.type === 'IPv4') {
          res = await api.get(`/api/v1/threat-intel/osint/ip/${selectedIoc.indicator}`);
        } else if (selectedIoc.type === 'Domain') {
          res = await api.get(`/api/v1/threat-intel/osint/domain/${selectedIoc.indicator}`);
        } else if (selectedIoc.type === 'CVE') {
          res = await api.get(`/api/v1/threat-intel/osint/cve/${selectedIoc.indicator}`);
        } else {
          setEnrichLoading(false);
          return;
        }
        if (!cancelled) setEnrichment(res.data);
      } catch (e) {
        if (!cancelled) setEnrichment({ error: 'Lookup failed' });
      } finally {
        if (!cancelled) setEnrichLoading(false);
      }
    };
    fetchEnrichment();
    return () => { cancelled = true; };
  }, [selectedIoc]);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterSource, setFilterSource] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(25);

  const iocs = useMemo(() => {
    const ipPattern =
      /\b(?:(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(?:25[0-5]|2[0-4]\d|[01]?\d\d?)\b/g;
    const domainPattern =
      /\b(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,}\b/g;
    const hashPattern =
      /\b[a-fA-F0-9]{32}\b|\b[a-fA-F0-9]{40}\b|\b[a-fA-F0-9]{64}\b/g;
    const cvePattern = /\bCVE-\d{4}-\d{4,7}\b/gi;

    const seen = new Set<string>();
    const out: any[] = [];

    const push = (row: any) => {
      const key = `${row.type}:${row.indicator}`;
      if (seen.has(key)) return;
      seen.add(key);
      out.push(row);
    };

    (incidents || []).forEach((inc: any) => {
      const inds = Array.isArray(inc.indicators) ? inc.indicators.map(String) : [];
      const text = `${inc.description || ''} ${inds.join(' ')} ${inc.title || ''}`;
      const sev = (inc.severity || '').toLowerCase();
      const riskBase =
        sev === 'critical' ? 95 : sev === 'high' ? 80 : sev === 'medium' ? 60 : 30;
      const status = sev === 'critical' || sev === 'high' ? 'Active' : 'Monitoring';
      const when = inc.published_date || '—';

      for (const ip of text.match(ipPattern) || []) {
        if (
          ip.startsWith('0.') ||
          ip.startsWith('127.') ||
          ip.startsWith('255.') ||
          ip.startsWith('10.') ||
          ip.startsWith('192.168.')
        ) {
          continue;
        }
        push({
          id: `ip-${ip}`,
          indicator: ip,
          type: 'IPv4',
          source: inc.source || 'Unknown',
          risk: riskBase,
          firstSeen: when,
          status,
        });
      }

      for (const d of text.match(domainPattern) || []) {
        const low = d.toLowerCase();
        if (low === 'example.com' || low === 'localhost') continue;
        if (/\.(png|jpg|jpeg|gif|css|js|svg|woff)$/i.test(low)) continue;
        push({
          id: `dom-${low}`,
          indicator: low,
          type: 'Domain',
          source: inc.source || 'Unknown',
          risk: Math.min(90, riskBase),
          firstSeen: when,
          status: 'Monitoring',
        });
      }

      for (const h of text.match(hashPattern) || []) {
        const hl = h.toLowerCase();
        push({
          id: `hash-${hl}`,
          indicator: hl,
          type: hl.length === 32 ? 'MD5' : hl.length === 40 ? 'SHA1' : 'SHA256',
          source: inc.source || 'Unknown',
          risk: 85,
          firstSeen: when,
          status: 'Active',
        });
      }

      for (const c of text.match(cvePattern) || []) {
        const cu = c.toUpperCase();
        push({
          id: `cve-${cu}`,
          indicator: cu,
          type: 'CVE',
          source: inc.source || 'Unknown',
          risk: 70,
          firstSeen: when,
          status: 'Monitoring',
        });
      }
    });

    return out;
  }, [incidents]);

  function categoryOf(type: string): string {
    if (type === 'IPv4' || type === 'IPv6') return 'IPs';
    if (type === 'Domain') return 'Domains';
    if (type === 'MD5' || type === 'SHA1' || type === 'SHA256') return 'Hashes';
    if (type === 'CVE') return 'CVEs';
    return 'Other';
  }

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: iocs.length, IPs: 0, Domains: 0, Hashes: 0, CVEs: 0 };
    iocs.forEach((i: any) => {
      const cat = categoryOf(i.type);
      if (counts[cat] !== undefined) counts[cat] += 1;
    });
    return counts;
  }, [iocs]);

  const filteredIocs = useMemo(() => {
    const q = search.toLowerCase();
    return iocs.filter((ioc: any) => {
      const matchCategory = activeCategory === 'All' || categoryOf(ioc.type) === activeCategory;
      const matchSearch =
        !q ||
        ioc.indicator.toLowerCase().includes(q) ||
        ioc.source.toLowerCase().includes(q);
      const matchType = !filterType || ioc.type === filterType;
      const matchSource = !filterSource || ioc.source === filterSource;
      return matchCategory && matchSearch && matchType && matchSource;
    });
  }, [iocs, search, filterType, filterSource, activeCategory]);

  const sources = useMemo(
    () => [...new Set(iocs.map((i: any) => i.source))],
    [iocs]
  );
  const types = useMemo(
    () => [...new Set(iocs.map((i: any) => i.type))],
    [iocs]
  );

  const totalPages = Math.max(1, Math.ceil(filteredIocs.length / rowsPerPage) || 1);
  const paginatedIocs = filteredIocs.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

  const getRiskBar = (risk: number) => {
    if (risk >= 85) return 'bg-[#EF4444]';
    if (risk >= 70) return 'bg-[#F97316]';
    if (risk >= 40) return 'bg-[#EAB308]';
    return 'bg-[#22C55E]';
  };

  const getStatusPill = (status: string) => {
    if (status === 'Active') {
      return 'text-[#EF4444] border-[#EF4444]/30 bg-[#EF4444]/10';
    }
    return 'text-[#EAB308] border-[#EAB308]/30 bg-[#EAB308]/10';
  };

  return (
    <div className="bg-[#111827] border border-[#1F2937] rounded-lg">
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 border-b border-[#1F2937]">
        <div className="flex items-center gap-2">
          <Fingerprint className="w-4 h-4 text-[#2563EB]" />
          <h3 className="text-sm font-semibold">IOC Intelligence</h3>
          <span className="text-[10px] text-[#94A3B8]">{iocs.length} indicators</span>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-1 px-3 py-2 border-b border-[#1F2937]">
        {['All', 'IPs', 'Domains', 'Hashes', 'CVEs'].map(cat => (
          <button
            key={cat}
            onClick={() => { setActiveCategory(cat); setCurrentPage(1); setFilterType(''); }}
            className={`px-3 py-1.5 rounded-md text-[11px] font-medium transition-colors ${
              activeCategory === cat
                ? 'bg-[#2563EB] text-white'
                : 'text-[#94A3B8] hover:bg-[#1F2937] hover:text-[#E5E7EB]'
            }`}
          >
            {cat} <span className="opacity-70">({categoryCounts[cat] ?? 0})</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-end gap-2 px-3 py-2 border-b border-[#1F2937]">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-3 w-3 absolute left-2 top-1/2 -translate-y-1/2 text-[#64748B]" />
            <input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Search indicators…"
              className="h-7 pl-6 pr-2 w-44 rounded-md bg-[#0F172A] border border-[#1F2937] text-[11px] text-[#E5E7EB] placeholder:text-[#64748B] focus:outline-none focus:border-[#2563EB]/60"
            />
          </div>
          <select
            value={filterType}
            onChange={(e) => {
              setFilterType(e.target.value);
              setCurrentPage(1);
            }}
            className="h-7 px-2 rounded-md bg-[#0F172A] border border-[#1F2937] text-[11px] text-[#E5E7EB]"
          >
            <option value="">All Types</option>
            {types.map((t: string) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <select
            value={filterSource}
            onChange={(e) => {
              setFilterSource(e.target.value);
              setCurrentPage(1);
            }}
            className="h-7 px-2 rounded-md bg-[#0F172A] border border-[#1F2937] text-[11px] text-[#E5E7EB]"
          >
            <option value="">All Sources</option>
            {sources.slice(0, 15).map((s: string) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-[10px] uppercase tracking-wider text-[#94A3B8] bg-[#0F172A]/60 border-b border-[#1F2937]">
              {['Indicator', 'Type', 'Source', 'Risk', 'First Seen', 'Status', ''].map(
                (h) => (
                  <th
                    key={h}
                    className="text-left font-medium px-3 py-2 whitespace-nowrap"
                  >
                    {h}
                  </th>
                )
              )}
            </tr>
          </thead>
          <tbody>
            {paginatedIocs.map((r: any) => (
              <tr
                key={r.id}
                className="border-b border-[#1F2937] last:border-b-0 hover:bg-[#0F172A]/50"
              >
                <td className="px-3 py-2.5">
                  <div className="font-mono text-[11px] truncate max-w-[280px] text-[#E5E7EB]">
                    {r.indicator}
                  </div>
                </td>
                <td className="px-3 py-2.5">
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded border border-[#1F2937] bg-[#0F172A] text-[#94A3B8]">
                    {r.type}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-[#94A3B8]">{r.source}</td>
                <td className="px-3 py-2.5">
                  <div className="flex items-center gap-2 w-28">
                    <div className="flex-1 h-1.5 bg-[#1F2937] rounded overflow-hidden">
                      <div
                        className={`h-full ${getRiskBar(r.risk)}`}
                        style={{ width: `${r.risk}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-mono tabular-nums text-[#E5E7EB]">
                      {r.risk}
                    </span>
                  </div>
                </td>
                <td className="px-3 py-2.5 font-mono text-[10px] text-[#64748B]">
                  {String(r.firstSeen).split('T')[0]}
                </td>
                <td className="px-3 py-2.5">
                  <span
                    className={`inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded border ${getStatusPill(
                      r.status
                    )}`}
                  >
                    <span className="h-1 w-1 rounded-full bg-current" />
                    {r.status}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-right">
                  <button
                    onClick={() => setSelectedIoc(r)}
                    className="text-[#94A3B8] hover:text-[#E5E7EB] text-[10px]"
                  >
                    Investigate
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {filteredIocs.length === 0 && (
        <div className="py-8 text-center text-[#94A3B8]">
          <AlertTriangle className="w-8 h-8 mx-auto mb-2 text-[#94A3B8]/50" />
          <p className="text-xs">No indicators found</p>
        </div>
      )}

      <div className="h-9 px-3 border-t border-[#1F2937] flex items-center justify-between text-[10px] text-[#94A3B8]">
        <div className="flex items-center gap-2">
          <span>Rows:</span>
          <select
            value={rowsPerPage}
            onChange={(e) => {
              setRowsPerPage(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="bg-[#0F172A] border border-[#1F2937] rounded px-1 py-0.5 text-[10px] text-[#E5E7EB]"
          >
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
          <span>
            {filteredIocs.length === 0
              ? 0
              : (currentPage - 1) * rowsPerPage + 1}
            –{Math.min(currentPage * rowsPerPage, filteredIocs.length)} of{' '}
            {filteredIocs.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="h-6 px-2 rounded border border-[#1F2937] hover:bg-[#1F2937] disabled:opacity-40"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="px-2">
            Page {currentPage} of {totalPages}
          </span>
          <button
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
            disabled={currentPage >= totalPages}
            className="h-6 px-2 rounded border border-[#1F2937] hover:bg-[#1F2937] disabled:opacity-40"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {selectedIoc && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="absolute inset-0 bg-black/60"
            onClick={() => setSelectedIoc(null)}
          />
          <div className="relative w-full max-w-sm h-full bg-[#111827] border-l border-[#1F2937] overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b border-[#1F2937]">
              <h3 className="text-sm font-semibold text-[#E5E7EB]">IOC Details</h3>
              <button
                onClick={() => setSelectedIoc(null)}
                className="text-[#94A3B8] hover:text-[#E5E7EB] text-lg leading-none"
              >
                &times;
              </button>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <p className="text-[10px] uppercase text-[#64748B] mb-1">Indicator</p>
                <p className="font-mono text-[13px] text-[#E5E7EB] break-all">{selectedIoc.indicator}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[10px] uppercase text-[#64748B] mb-1">Type</p>
                  <span className="text-[11px] font-mono px-1.5 py-0.5 rounded border border-[#1F2937] bg-[#0F172A] text-[#94A3B8]">
                    {selectedIoc.type}
                  </span>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-[#64748B] mb-1">Status</p>
                  <span
                    className={`inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded border ${getStatusPill(selectedIoc.status)}`}
                  >
                    <span className="h-1 w-1 rounded-full bg-current" />
                    {selectedIoc.status}
                  </span>
                </div>
              </div>
              <div>
                <p className="text-[10px] uppercase text-[#64748B] mb-1">Risk Score</p>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1.5 bg-[#1F2937] rounded overflow-hidden">
                    <div
                      className={`h-full ${getRiskBar(selectedIoc.risk)}`}
                      style={{ width: `${selectedIoc.risk}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-mono font-medium text-[#E5E7EB]">{selectedIoc.risk}</span>
                </div>
              </div>
              <div>
                <p className="text-[10px] uppercase text-[#64748B] mb-1">Source</p>
                <p className="text-[12px] text-[#E5E7EB]">{selectedIoc.source}</p>
              </div>
              <div>
                <p className="text-[10px] uppercase text-[#64748B] mb-1">First Seen</p>
                <p className="text-[12px] font-mono text-[#E5E7EB]">{String(selectedIoc.firstSeen).split('T')[0]}</p>
              </div>

              {(selectedIoc.type === 'IPv4' || selectedIoc.type === 'Domain' || selectedIoc.type === 'CVE') && (
                <div className="border-t border-[#1F2937] pt-4">
                  <p className="text-[10px] uppercase text-[#64748B] mb-2">Live Source Enrichment</p>
                  {enrichLoading && (
                    <div className="flex items-center gap-2 text-[#94A3B8] text-[11px]">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Fetching live data…
                    </div>
                  )}
                  {!enrichLoading && enrichment?.error && (
                    <p className="text-[11px] text-[#F97316]">{enrichment.error}</p>
                  )}
                  {!enrichLoading && enrichment && !enrichment.error && selectedIoc.type === 'IPv4' && (
                    <div className="space-y-2 text-[11px]">
                      <div className="flex justify-between"><span className="text-[#64748B]">Abuse Score</span><span className="text-[#E5E7EB] font-mono">{enrichment.abuse_confidence_score}%</span></div>
                      <div className="flex justify-between"><span className="text-[#64748B]">Country</span><span className="text-[#E5E7EB]">{enrichment.country_name} ({enrichment.country_code})</span></div>
                      <div className="flex justify-between"><span className="text-[#64748B]">ISP</span><span className="text-[#E5E7EB]">{enrichment.isp}</span></div>
                      <div className="flex justify-between"><span className="text-[#64748B]">Usage Type</span><span className="text-[#E5E7EB]">{enrichment.usage_type || '—'}</span></div>
                      <div className="flex justify-between"><span className="text-[#64748B]">Tor Exit Node</span><span className="text-[#E5E7EB]">{enrichment.is_tor ? 'Yes' : 'No'}</span></div>
                      <div className="flex justify-between"><span className="text-[#64748B]">Total Reports</span><span className="text-[#E5E7EB] font-mono">{enrichment.total_reports}</span></div>
                      <div className="flex justify-between"><span className="text-[#64748B]">Distinct Reporters</span><span className="text-[#E5E7EB] font-mono">{enrichment.num_distinct_users}</span></div>
                      <div className="flex justify-between"><span className="text-[#64748B]">Last Reported</span><span className="text-[#E5E7EB] font-mono">{enrichment.last_reported_at ? String(enrichment.last_reported_at).split('T')[0] : '—'}</span></div>
                      <p className="text-[10px] text-[#64748B] pt-1">Source: {enrichment.source}</p>
                    </div>
                  )}
                  {!enrichLoading && enrichment && !enrichment.error && selectedIoc.type === 'Domain' && (
                    <div className="space-y-2 text-[11px]">
                      <div className="flex justify-between"><span className="text-[#64748B]">Reputation Score</span><span className="text-[#E5E7EB] font-mono">{enrichment.reputation}</span></div>
                      <div className="flex justify-between"><span className="text-[#64748B]">Malicious Votes</span><span className="text-[#EF4444] font-mono">{enrichment.malicious_votes}</span></div>
                      <div className="flex justify-between"><span className="text-[#64748B]">Suspicious Votes</span><span className="text-[#EAB308] font-mono">{enrichment.suspicious_votes}</span></div>
                      <div className="flex justify-between"><span className="text-[#64748B]">Harmless Votes</span><span className="text-[#22C55E] font-mono">{enrichment.harmless_votes}</span></div>
                      {enrichment.categories && Object.keys(enrichment.categories).length > 0 && (
                        <div>
                          <p className="text-[#64748B] mb-1">Categories</p>
                          <div className="flex flex-wrap gap-1">
                            {Object.values(enrichment.categories).slice(0, 3).map((cat: any, i: number) => (
                              <span key={i} className="text-[10px] px-1.5 py-0.5 rounded border border-[#1F2937] bg-[#0F172A] text-[#94A3B8]">{cat}</span>
                            ))}
                          </div>
                        </div>
                      )}
                      <p className="text-[10px] text-[#64748B] pt-1">Source: {enrichment.source}</p>
                    </div>
                  )}
                  {!enrichLoading && enrichment && !enrichment.error && selectedIoc.type === 'CVE' && (
                    <div className="space-y-3 text-[11px]">
                      <div className="flex justify-between"><span className="text-[#64748B]">CVSS Score</span><span className="text-[#E5E7EB] font-mono">{enrichment.cvss_score ?? '—'}</span></div>
                      <div className="flex justify-between"><span className="text-[#64748B]">Severity</span><span className="text-[#E5E7EB] capitalize">{enrichment.severity}</span></div>
                      <div className="flex justify-between"><span className="text-[#64748B]">Published</span><span className="text-[#E5E7EB] font-mono">{enrichment.published_date ? String(enrichment.published_date).split('T')[0] : '—'}</span></div>
                      <div>
                        <p className="text-[#64748B] mb-1">Description</p>
                        <p className="text-[#E5E7EB] leading-relaxed">{enrichment.description}</p>
                      </div>
                      {enrichment.affected_products && enrichment.affected_products.length > 0 && (
                        <div>
                          <p className="text-[#64748B] mb-1">Affected Products</p>
                          <div className="space-y-1">
                            {enrichment.affected_products.slice(0, 6).map((p: any, i: number) => (
                              <div key={i} className="text-[10px] px-2 py-1 rounded border border-[#1F2937] bg-[#0F172A] text-[#94A3B8]">
                                {p.vendor} / {p.product}{p.version ? ' v' + p.version : ''}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                      {enrichment.references && enrichment.references.length > 0 && (
                        <div>
                          <p className="text-[#64748B] mb-1">References</p>
                          <div className="space-y-1">
                            {enrichment.references.slice(0, 3).map((url: string, i: number) => (
                              <a key={i} href={url} target="_blank" rel="noopener noreferrer" className="block text-[#2563EB] hover:underline truncate">{url}</a>
                            ))}
                          </div>
                        </div>
                      )}
                      <p className="text-[10px] text-[#64748B] pt-1">Source: {enrichment.source}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
