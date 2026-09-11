'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import GenerateTemplateButton from '@/components/threat-intel/GenerateTemplateButton';
import { ExternalLink, Loader2, Rss, ChevronLeft, ChevronRight } from 'lucide-react';

type FeedItem = {
  id: string;
  title?: string;
  source?: string;
  summary?: string;
  category?: string;
  published_date?: string;
  source_url?: string;
  link?: string;
  link?: string;
  severity?: string;
};

const PAGE_SIZE = 25;

export default function ThreatNews() {
  const [items, setItems] = useState<FeedItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [source, setSource] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const offset = (page - 1) * PAGE_SIZE;
      const res = await api.get('/api/v1/threat-intel/feeds', {
        params: {
          offset,
          limit: PAGE_SIZE,
          search: search || undefined,
          source: source || undefined,
        },
      });
      const data = res.data;
      const list = data.feeds || data.items || (Array.isArray(data) ? data : []);
      setItems(list);
      setTotal(typeof data.total === 'number' ? data.total : list.length);
    } catch (e: any) {
      setError(e?.response?.data?.detail || e?.message || 'Failed to load feeds');
      setItems([]);
      setTotal(0);
    } finally {
      setLoading(false);
    }
  }, [page, search, source]);

  useEffect(() => {
    load();
  }, [load]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE) || 1);

  return (
    <div className="rounded-xl border border-[#1F2937] bg-[#111827] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[#1F2937]">
        <div className="flex items-center gap-2">
          <Rss className="w-4 h-4 text-[#3b82f6]" />
          <h3 className="text-sm font-semibold text-[#E5E7EB]">Threat News</h3>
          <span className="text-xs text-[#64748B]">· {total} items</span>
        </div>
        <div className="flex flex-wrap gap-2">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (setPage(1), load())}
            placeholder="Search…"
            className="rounded-lg bg-[#0F172A] border border-[#1F2937] px-2.5 py-1 text-xs text-[#E5E7EB] w-40"
          />
          <input
            value={source}
            onChange={(e) => setSource(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && (setPage(1), load())}
            placeholder="Source filter"
            className="rounded-lg bg-[#0F172A] border border-[#1F2937] px-2.5 py-1 text-xs text-[#E5E7EB] w-32"
          />
          <button
            type="button"
            onClick={() => { setPage(1); load(); }}
            className="px-2.5 py-1 text-xs rounded-lg bg-[#3B82F6] text-white"
          >
            Apply
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-16 text-[#94A3B8] gap-2 text-sm">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading feeds…
        </div>
      ) : error ? (
        <p className="px-4 py-8 text-sm text-red-400">{error}</p>
      ) : items.length === 0 ? (
        <p className="px-4 py-8 text-sm text-[#64748B] text-center">No feeds in this page.</p>
      ) : (
        <ul className="divide-y divide-[#1F2937]">
          {items.map((item) => (
            <li key={item.id} className="px-4 py-3 hover:bg-[#1e293b]/40 flex gap-3 items-start justify-between">
              <Link
                href={`/threat-intel/feed-detail/${item.id}`}
                className="flex-1 min-w-0"
              >
                <div className="flex items-start gap-2">
                  <span className="mt-1.5 w-2 h-2 rounded-full bg-amber-400 shrink-0" />
                  <div className="min-w-0">
                    <h4 className="text-sm text-[#E5E7EB] font-medium leading-snug hover:text-[#3b82f6]">
                      {item.title || 'Untitled'}
                    </h4>
                    <p className="text-xs text-[#94A3B8] mt-0.5">
                      {item.source || 'Unknown'}
                      {item.published_date ? ` · ${String(item.published_date).slice(0, 10)}` : ''}
                    </p>
                    {item.category && (
                      <span className="inline-block mt-1 text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300">
                        {item.category}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
              <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                <GenerateTemplateButton sourceType="feed" sourceId={String(item.id)} />
                {(item.link || item.source_url) && (
                  <a
                    href={item.link || item.source_url}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 rounded text-[#94A3B8] hover:text-white"
                    title="Open source"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex items-center justify-between px-4 py-3 border-t border-[#1F2937] text-xs text-[#94A3B8]">
        <span>
          {total === 0
            ? '0 items'
            : `Showing ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, total)} of ${total}`}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#1F2937] disabled:opacity-40"
          >
            <ChevronLeft className="w-3.5 h-3.5" /> Prev
          </button>
          <span>
            Page {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => setPage((p) => p + 1)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#1F2937] disabled:opacity-40"
          >
            Next <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
