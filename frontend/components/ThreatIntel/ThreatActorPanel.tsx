'use client';

import { useEffect, useState } from 'react';
import { UserCircle2, AlertTriangle, Loader2, ChevronLeft, ChevronRight } from 'lucide-react';
import { api } from '@/lib/api';

type AptGroup = {
  id: string;
  name: string;
  origin?: string;
  status?: string;
  description?: string;
  techniques?: string[];
  target_industries?: string[];
  mitre_id?: string;
  aliases?: string[];
  software?: string[];
  icon?: string;
};

export default function ThreatActorPanel() {
  const [groups, setGroups] = useState<AptGroup[]>([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await api.get('/api/v1/apt/groups?limit=50');
        const list: AptGroup[] = res.data?.groups || [];
        if (!cancelled) {
          setGroups(list);
          setIndex(0);
          setError('');
        }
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

  const actor = groups[index];

  if (loading) {
    return (
      <div className="bg-[#111827] border border-[#1F2937] rounded-lg p-8 flex items-center justify-center gap-2 text-[#94A3B8] text-xs">
        <Loader2 className="w-4 h-4 animate-spin" /> Loading threat actors…
      </div>
    );
  }

  if (error || !actor) {
    return (
      <div className="bg-[#111827] border border-[#1F2937] rounded-lg p-8 text-center text-[#94A3B8] text-xs">
        <AlertTriangle className="w-6 h-6 mx-auto mb-2 opacity-50" />
        {error || 'No APT groups found. Sync from backend (POST /api/v1/apt/sync).'}
      </div>
    );
  }

  const techniques = Array.isArray(actor.techniques) ? actor.techniques : [];
  const industries = Array.isArray(actor.target_industries) ? actor.target_industries : [];

  return (
    <div className="bg-[#111827] border border-[#1F2937] rounded-lg">
      <div className="flex items-center justify-between p-3 border-b border-[#1F2937]">
        <div className="flex items-center gap-2">
          <UserCircle2 className="w-4 h-4 text-[#2563EB]" />
          <h3 className="text-sm font-semibold">Threat Actor Intelligence</h3>
          <span className="text-[10px] text-[#94A3B8]">
            · {index + 1}/{groups.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => setIndex((i) => Math.max(0, i - 1))}
            disabled={index === 0}
            className="h-6 w-6 flex items-center justify-center rounded border border-[#1F2937] disabled:opacity-40 hover:bg-[#1F2937]"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => setIndex((i) => Math.min(groups.length - 1, i + 1))}
            disabled={index >= groups.length - 1}
            className="h-6 w-6 flex items-center justify-center rounded border border-[#1F2937] disabled:opacity-40 hover:bg-[#1F2937]"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="p-4">
        <div className="flex items-start gap-3 pb-3 border-b border-[#1F2937]">
          <div className="h-11 w-11 rounded bg-[#EF4444]/10 border border-[#EF4444]/30 flex items-center justify-center shrink-0 text-lg">
            {actor.icon || '🎯'}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h4 className="text-sm font-semibold text-[#E5E7EB]">{actor.name}</h4>
              {actor.origin && (
                <span className="text-[10px] font-semibold uppercase tracking-wider text-[#EF4444] border border-[#EF4444]/40 bg-[#EF4444]/10 rounded px-1.5 py-0.5">
                  {actor.origin}
                </span>
              )}
              {actor.status && (
                <span className="text-[10px] text-[#22C55E]">{actor.status}</span>
              )}
            </div>
            <div className="text-[11px] text-[#94A3B8] mt-0.5 line-clamp-3">
              {actor.description || 'No description'}
            </div>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-x-4 gap-y-2.5 py-3 border-b border-[#1F2937] text-xs">
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-[#94A3B8]">MITRE ID</dt>
            <dd className="mt-0.5 text-[#E5E7EB] font-mono text-[11px]">{actor.mitre_id || '—'}</dd>
          </div>
          <div>
            <dt className="text-[10px] uppercase tracking-wider text-[#94A3B8]">Target Industries</dt>
            <dd className="mt-0.5 text-[#E5E7EB]">{industries.length ? industries.join(' · ') : '—'}</dd>
          </div>
        </dl>

        <div className="py-3">
          <div className="text-[10px] uppercase tracking-wider text-[#94A3B8] mb-2">Techniques</div>
          <div className="flex flex-wrap gap-1.5">
            {techniques.length === 0 && (
              <span className="text-[10px] text-[#64748B]">No techniques listed</span>
            )}
            {techniques.map((t, i) => (
              <span
                key={i}
                className="text-[10px] px-2 py-1 rounded border border-[#1F2937] bg-[#0F172A] text-[#E5E7EB]"
              >
                {typeof t === 'string' ? t : (t as any)?.name || String(t)}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
