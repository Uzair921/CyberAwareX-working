'use client';

import { useEffect, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search, Loader2, Users, AlertTriangle } from 'lucide-react';
import { api } from '@/lib/api';
import { shortDescription } from '@/lib/apt-format';

type AptGroup = {
  id: string;
  name: string;
  origin?: string;
  status?: string;
  description?: string;
  techniques?: string[];
  target_industries?: string[];
  mitre_id?: string | null;
  icon?: string;
};

export default function AptGroupsList() {
  const router = useRouter();
  const [groups, setGroups] = useState<AptGroup[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [originFilter, setOriginFilter] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        // Load a large page — API supports limit/offset
        const res = await api.get('/api/v1/apt/groups?limit=500&offset=0');
        if (cancelled) return;
        setGroups(res.data?.groups || []);
        setTotal(res.data?.total || 0);
        setError('');
      } catch (e: any) {
        if (!cancelled) setError(e?.message || 'Failed to load APT groups');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const origins = useMemo(() => {
    const s = new Set<string>();
    groups.forEach((g) => {
      if (g.origin) s.add(g.origin);
    });
    return [...s].sort();
  }, [groups]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return groups.filter((g) => {
      const matchQ =
        !q ||
        g.name?.toLowerCase().includes(q) ||
        g.origin?.toLowerCase().includes(q) ||
        (g.target_industries || []).some((i) => i.toLowerCase().includes(q));
      const matchO = !originFilter || g.origin === originFilter;
      return matchQ && matchO;
    });
  }, [groups, search, originFilter]);

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center gap-2 text-[#94A3B8] text-sm">
        <Loader2 className="w-5 h-5 animate-spin" /> Loading APT groups…
      </div>
    );
  }

  if (error) {
    return (
      <div className="py-12 text-center text-[#94A3B8] text-sm">
        <AlertTriangle className="w-8 h-8 mx-auto mb-2 opacity-50" />
        {error}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-[#2563EB]" />
          <h2 className="text-base font-semibold text-[#E5E7EB]">APT Groups</h2>
          <span className="text-[10px] text-[#94A3B8]">
            · {filtered.length} shown · {total} total
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="h-3.5 w-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-[#64748B]" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, origin, industry…"
              className="h-8 pl-8 pr-3 w-56 rounded-md bg-[#0F172A] border border-[#1F2937] text-xs text-[#E5E7EB] placeholder:text-[#64748B] focus:outline-none focus:border-[#2563EB]/60"
            />
          </div>
          <select
            value={originFilter}
            onChange={(e) => setOriginFilter(e.target.value)}
            className="h-8 px-2 rounded-md bg-[#0F172A] border border-[#1F2937] text-xs text-[#E5E7EB]"
          >
            <option value="">All origins</option>
            {origins.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="py-12 text-center text-[#94A3B8] text-sm">No groups match your filters</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
          {filtered.map((g) => {
            const industries = g.target_industries || [];
            return (
              <button
                key={g.id}
                type="button"
                onClick={() => router.push(`/threat-intel/actors/${g.id}`)}
                className="text-left rounded-lg border border-[#1F2937] bg-[#111827] p-4 hover:border-[#2563EB]/50 hover:bg-[#0F172A]/80 transition-all group"
              >
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-md bg-[#EF4444]/10 border border-[#EF4444]/25 flex items-center justify-center text-lg shrink-0">
                    {g.icon || '🎯'}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-[#E5E7EB] group-hover:text-[#2563EB] transition-colors truncate">
                        {g.name}
                      </span>
                      {g.status && (
                        <span className="text-[10px] text-[#22C55E]">{g.status}</span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                      {g.origin && (
                        <span className="text-[10px] font-medium uppercase tracking-wider text-[#F97316] border border-[#F97316]/30 bg-[#F97316]/10 rounded px-1.5 py-0.5">
                          {g.origin}
                        </span>
                      )}
                      {industries.slice(0, 2).map((ind) => (
                        <span
                          key={ind}
                          className="text-[10px] text-[#94A3B8] border border-[#1F2937] rounded px-1.5 py-0.5"
                        >
                          {ind}
                        </span>
                      ))}
                      {industries.length > 2 && (
                        <span className="text-[10px] text-[#64748B]">+{industries.length - 2}</span>
                      )}
                    </div>
                    <p className="mt-2 text-[11px] text-[#94A3B8] line-clamp-2 leading-relaxed">
                      {shortDescription(g.description) || 'No description available'}
                    </p>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
