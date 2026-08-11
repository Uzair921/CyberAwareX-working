// frontend/app/threat-intel/components/IOCTable.tsx
'use client';

import { useState } from 'react';
import { Search, Filter, Download, ExternalLink, Fingerprint, AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react';

interface IOCTableProps {
  incidents: any[];
}

export default function IOCTable({ incidents }: IOCTableProps) {
  const [activeCategory, setActiveCategory] = useState('All');
  const [selectedIoc, setSelectedIoc] = useState<any>(null);
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('');
  const [filterSource, setFilterSource] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(25);

  // Extract IOCs from incidents
  const iocs: any[] = [];
  const ipPattern = /\b(?:[0-9]{1,3}\.){3}[0-9]{1,3}\b/g;
  const domainPattern = /\b(?:[a-zA-Z0-9-]+\.)+[a-zA-Z]{2,}\b/g;
  const urlPattern = /https?:\/\/[^\s<>"{}|\\^`\[\]]+/g;
  const hashPattern = /\b[a-fA-F0-9]{32,64}\b/g;
  const cvePattern = /CVE-\d{4}-\d{4,7}/g;

  incidents.forEach(inc => {
    const text = (inc.description || '') + ' ' + (inc.indicators || []).join(' ');
    
    const ips = text.match(ipPattern) || [];
    ips.forEach(ip => {
      if (!ip.startsWith('0.') && !ip.startsWith('127.') && !ip.startsWith('255.')) {
        iocs.push({
          id: `ip-${ip}`,
          indicator: ip,
          type: 'IPv4',
          source: inc.source || 'Unknown',
          risk: inc.severity === 'critical' ? 95 : inc.severity === 'high' ? 80 : inc.severity === 'medium' ? 60 : 30,
          country: extractCountry(text),
          cc: extractCountryCode(text),
          firstSeen: inc.published_date || 'Unknown',
          lastSeen: inc.published_date || 'Unknown',
          status: inc.severity === 'critical' || inc.severity === 'high' ? 'Active' : 'Monitoring'
        });
      }
    });

    const domains = text.match(domainPattern) || [];
    domains.forEach(domain => {
      if (domain.length > 5 && !domain.includes('example')) {
        iocs.push({
          id: `domain-${domain}`,
          indicator: domain,
          type: 'Domain',
          source: inc.source || 'Unknown',
          risk: inc.severity === 'critical' ? 88 : inc.severity === 'high' ? 75 : inc.severity === 'medium' ? 55 : 25,
          country: extractCountry(text),
          cc: extractCountryCode(text),
          firstSeen: inc.published_date || 'Unknown',
          lastSeen: inc.published_date || 'Unknown',
          status: inc.severity === 'critical' ? 'Active' : 'Monitoring'
        });
      }
    });

    const urls = text.match(urlPattern) || [];
    urls.forEach(url => {
      iocs.push({
        id: `url-${url}`,
        indicator: url.length > 50 ? url.slice(0, 50) + '…' : url,
        type: 'URL',
        source: inc.source || 'Unknown',
        risk: inc.severity === 'critical' ? 90 : inc.severity === 'high' ? 70 : inc.severity === 'medium' ? 50 : 20,
        country: extractCountry(text),
        cc: extractCountryCode(text),
        firstSeen: inc.published_date || 'Unknown',
        lastSeen: inc.published_date || 'Unknown',
        status: inc.severity === 'critical' || inc.severity === 'high' ? 'Active' : 'Monitoring'
      });
    });

    const hashes = text.match(hashPattern) || [];
    hashes.forEach(hash => {
      const hashType = hash.length === 32 ? 'MD5' : hash.length === 40 ? 'SHA1' : 'SHA256';
      iocs.push({
        id: `hash-${hash}`,
        indicator: hash.length > 50 ? hash.slice(0, 50) + '…' : hash,
        type: hashType,
        source: inc.source || 'Unknown',
        risk: inc.severity === 'critical' ? 85 : inc.severity === 'high' ? 65 : inc.severity === 'medium' ? 45 : 15,
        country: extractCountry(text),
        cc: extractCountryCode(text),
        firstSeen: inc.published_date || 'Unknown',
        lastSeen: inc.published_date || 'Unknown',
        status: inc.severity === 'critical' ? 'Active' : 'Monitoring'
      });
    });
  });

  function extractCountry(text: string): string {
    const countryMap: Record<string, string> = {
      'US': 'United States',
      'RU': 'Russia',
      'CN': 'China',
      'IN': 'India',
      'GB': 'United Kingdom',
      'DE': 'Germany',
      'FR': 'France',
      'JP': 'Japan',
      'KR': 'South Korea',
      'BR': 'Brazil'
    };
    for (const [code, name] of Object.entries(countryMap)) {
      if (text.includes(code) || text.includes(name)) return name;
    }
    return 'Unknown';
  }

  function extractCountryCode(text: string): string {
    const countryMap: Record<string, string> = {
      'United States': 'US',
      'Russia': 'RU',
      'China': 'CN',
      'India': 'IN',
      'United Kingdom': 'GB',
      'Germany': 'DE',
      'France': 'FR',
      'Japan': 'JP',
      'South Korea': 'KR',
      'Brazil': 'BR'
    };
    for (const [name, code] of Object.entries(countryMap)) {
      if (text.includes(name)) return code;
    }
    return '??';
  }

  function categoryOf(type: string): string {
    if (type === 'IPv4' || type === 'IPv6') return 'IPs';
    if (type === 'Domain') return 'Domains';
    if (type === 'URL') return 'URLs';
    if (type === 'MD5' || type === 'SHA1' || type === 'SHA256') return 'Hashes';
    return 'Other';
  }

  const categoryCounts: Record<string, number> = { All: iocs.length, IPs: 0, Domains: 0, URLs: 0, Hashes: 0 };
  iocs.forEach(i => {
    const cat = categoryOf(i.type);
    if (categoryCounts[cat] !== undefined) categoryCounts[cat] += 1;
  });

  const filteredIocs = iocs.filter(ioc => {
    const matchCategory = activeCategory === 'All' || categoryOf(ioc.type) === activeCategory;
    const matchSearch = ioc.indicator.toLowerCase().includes(search.toLowerCase()) ||
                        ioc.source.toLowerCase().includes(search.toLowerCase());
    const matchType = !filterType || ioc.type === filterType;
    const matchSource = !filterSource || ioc.source === filterSource;
    return matchCategory && matchSearch && matchType && matchSource;
  });

  const sources = [...new Set(iocs.map(i => i.source))];
  const types = [...new Set(iocs.filter(i => activeCategory === 'All' || categoryOf(i.type) === activeCategory).map(i => i.type))];

  // Pagination
  const totalPages = Math.ceil(filteredIocs.length / rowsPerPage);
  const paginatedIocs = filteredIocs.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage);

  const getRiskBar = (risk: number) => {
    if (risk >= 85) return 'bg-[#EF4444]';
    if (risk >= 70) return 'bg-[#F97316]';
    if (risk >= 40) return 'bg-[#EAB308]';
    return 'bg-[#22C55E]';
  };

  const getStatusPill = (status: string) => {
    const map = {
      Active: 'text-[#EF4444] border-[#EF4444]/30 bg-[#EF4444]/10',
      Monitoring: 'text-[#EAB308] border-[#EAB308]/30 bg-[#EAB308]/10',
      Contained: 'text-[#38BDF8] border-[#38BDF8]/30 bg-[#38BDF8]/10',
      Dismissed: 'text-[#94A3B8] border-[#1F2937] bg-[#111827]',
    } as const;
    return map[status as keyof typeof map] || map.Dismissed;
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
        {['All', 'IPs', 'Domains', 'URLs', 'Hashes'].map(cat => (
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
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search indicators…"
              className="h-7 pl-6 pr-2 w-44 rounded-md bg-[#0F172A] border border-[#1F2937] text-[11px] text-[#E5E7EB] placeholder:text-[#64748B] focus:outline-none focus:border-[#2563EB]/60"
            />
          </div>
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="h-7 px-2 rounded-md bg-[#0F172A] border border-[#1F2937] text-[11px] text-[#E5E7EB] focus:outline-none focus:border-[#2563EB]/60"
          >
            <option value="">All Types</option>
            {types.map(t => <option key={t} value={t}>{t}</option>)}
          </select>
          <select
            value={filterSource}
            onChange={(e) => setFilterSource(e.target.value)}
            className="h-7 px-2 rounded-md bg-[#0F172A] border border-[#1F2937] text-[11px] text-[#E5E7EB] focus:outline-none focus:border-[#2563EB]/60"
          >
            <option value="">All Sources</option>
            {sources.slice(0, 10).map(s => <option key={s} value={s}>{s}</option>)}
          </select>
          <button className="h-7 px-2 rounded-md border border-[#1F2937] text-[11px] text-[#94A3B8] hover:text-[#E5E7EB] flex items-center gap-1 transition-colors">
            <Download className="h-3 w-3" /> Export
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-xs">
          <thead>
            <tr className="text-[10px] uppercase tracking-wider text-[#94A3B8] bg-[#0F172A]/60 border-b border-[#1F2937]">
              {['Indicator', 'Type', 'Source', 'Risk', 'Country', 'First Seen', 'Last Seen', 'Status', ''].map(h => (
                <th key={h} className="text-left font-medium px-3 py-2 whitespace-nowrap">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {paginatedIocs.map((r) => (
              <tr key={r.id} className="border-b border-[#1F2937] last:border-b-0 hover:bg-[#0F172A]/50 transition-colors">
                <td className="px-3 py-2.5">
                  <div className="font-mono text-[11px] truncate max-w-[260px] text-[#E5E7EB]">{r.indicator}</div>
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
                      <div className={`h-full ${getRiskBar(r.risk)}`} style={{ width: `${r.risk}%` }} />
                    </div>
                    <span className="text-[10px] font-mono tabular-nums font-medium text-[#E5E7EB]">{r.risk}</span>
                  </div>
                </td>
                <td className="px-3 py-2.5 text-[#94A3B8]">
                  <span className="font-mono text-[10px] mr-1.5">{r.cc}</span>
                  {r.country}
                </td>
                <td className="px-3 py-2.5 font-mono text-[10px] text-[#64748B]">{r.firstSeen}</td>
                <td className="px-3 py-2.5 font-mono text-[10px] text-[#64748B]">{r.lastSeen}</td>
                <td className="px-3 py-2.5">
                  <span className={`inline-flex items-center gap-1 text-[10px] font-medium px-1.5 py-0.5 rounded border ${getStatusPill(r.status)}`}>
                    <span className="h-1 w-1 rounded-full bg-current" />
                    {r.status}
                  </span>
                </td>
                <td className="px-3 py-2.5 text-right">
                  <button onClick={() => setSelectedIoc(r)} className="text-[#94A3B8] hover:text-[#E5E7EB] text-[10px] flex items-center gap-1 transition-colors">
                    Investigate <ExternalLink className="h-3 w-3" />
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
          <p>No indicators found</p>
        </div>
      )}

      <div className="h-9 px-3 border-t border-[#1F2937] flex items-center justify-between text-[10px] text-[#94A3B8]">
        <div className="flex items-center gap-2">
          <span>Rows per page:</span>
          <select
            value={rowsPerPage}
            onChange={(e) => { setRowsPerPage(Number(e.target.value)); setCurrentPage(1); }}
            className="bg-[#0F172A] border border-[#1F2937] rounded px-1 py-0.5 text-[10px] text-[#E5E7EB]"
          >
            <option value={25}>25</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
          <span>1-{Math.min(rowsPerPage, filteredIocs.length)} of {filteredIocs.length}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="h-6 px-2 rounded border border-[#1F2937] hover:bg-[#1F2937] disabled:opacity-40 transition-colors"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <span className="px-2">Page {currentPage} of {totalPages || 1}</span>
          <button
            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages || totalPages === 0}
            className="h-6 px-2 rounded border border-[#1F2937] hover:bg-[#1F2937] disabled:opacity-40 transition-colors"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {selectedIoc && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div className="absolute inset-0 bg-black/60" onClick={() => setSelectedIoc(null)} />
          <div className="relative w-full max-w-sm h-full bg-[#111827] border-l border-[#1F2937] overflow-y-auto">
            <div className="flex items-center justify-between p-4 border-b border-[#1F2937]">
              <h3 className="text-sm font-semibold text-[#E5E7EB]">IOC Details</h3>
              <button onClick={() => setSelectedIoc(null)} className="text-[#94A3B8] hover:text-[#E5E7EB] text-lg leading-none">&times;</button>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <p className="text-[10px] uppercase text-[#64748B] mb-1">Indicator</p>
                <p className="font-mono text-[13px] text-[#E5E7EB] break-all">{selectedIoc.indicator}</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[10px] uppercase text-[#64748B] mb-1">Type</p>
                  <span className="text-[11px] font-mono px-1.5 py-0.5 rounded border border-[#1F2937] bg-[#0F172A] text-[#94A3B8]">{selectedIoc.type}</span>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-[#64748B] mb-1">Status</p>
                  <span className={`inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded border ${getStatusPill(selectedIoc.status)}`}>
                    <span className="h-1 w-1 rounded-full bg-current" />
                    {selectedIoc.status}
                  </span>
                </div>
              </div>
              <div>
                <p className="text-[10px] uppercase text-[#64748B] mb-1">Risk Score</p>
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1.5 bg-[#1F2937] rounded overflow-hidden">
                    <div className={`h-full ${getRiskBar(selectedIoc.risk)}`} style={{ width: `${selectedIoc.risk}%` }} />
                  </div>
                  <span className="text-[11px] font-mono font-medium text-[#E5E7EB]">{selectedIoc.risk}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[10px] uppercase text-[#64748B] mb-1">Source</p>
                  <p className="text-[12px] text-[#E5E7EB]">{selectedIoc.source}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-[#64748B] mb-1">Country</p>
                  <p className="text-[12px] text-[#E5E7EB]">{selectedIoc.cc} {selectedIoc.country}</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-[10px] uppercase text-[#64748B] mb-1">First Seen</p>
                  <p className="text-[12px] font-mono text-[#E5E7EB]">{selectedIoc.firstSeen}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-[#64748B] mb-1">Last Seen</p>
                  <p className="text-[12px] font-mono text-[#E5E7EB]">{selectedIoc.lastSeen}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
