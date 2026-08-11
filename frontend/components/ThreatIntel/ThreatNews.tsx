'use client';

import { Rss, ExternalLink } from 'lucide-react';
import GenerateTemplateButton from '@/components/threat-intel/GenerateTemplateButton';

function decodeHtml(html: string): string {
  if (!html) return '';
  if (typeof window === 'undefined') {
    return html
      .replace(/&#x27;/gi, "'")
      .replace(/&#39;/g, "'")
      .replace(/&quot;/g, '"')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>');
  }
  const txt = document.createElement('textarea');
  txt.innerHTML = html;
  return txt.value;
}

export default function ThreatNews({ feeds = [], limit = 6 }: any) {
  const list = Array.isArray(feeds) ? feeds : [];
  const newsItems = list.slice(0, limit).map((feed: any) => ({
    id: feed.id,
    title: decodeHtml(feed.title || ''),
    source: feed.source || 'Unknown',
    time: feed.published_date?.split?.('T')?.[0] || 'Today',
    tags: [feed.category || 'News'],
    link: feed.link,
  }));

  return (
    <div className="bg-[#111827] border border-[#1F2937] rounded-lg">
      <div className="flex items-center justify-between p-3 border-b border-[#1F2937]">
        <div className="flex items-center gap-2">
          <Rss className="w-4 h-4 text-[#2563EB]" />
          <h3 className="text-sm font-semibold">Threat News</h3>
          <span className="text-[10px] text-[#94A3B8]">· {list.length} items</span>
        </div>
      </div>

      {newsItems.length === 0 ? (
        <div className="py-10 text-center text-[11px] text-[#94A3B8]">No threat news available</div>
      ) : (
        <ul className="divide-y divide-[#1F2937] max-h-[440px] overflow-y-auto">
          {newsItems.map((item: any, i: number) => (
            <li key={item.id || i} className="p-3 hover:bg-[#0F172A]/50 transition-colors group">
              <div className="flex items-start gap-3">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full shrink-0 bg-[#EAB308]" />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium leading-snug group-hover:text-[#2563EB] transition-colors text-[#E5E7EB]">
                    {item.title}
                  </div>
                  <div className="flex items-center gap-2 mt-1 text-[10px] text-[#94A3B8]">
                    <span className="font-medium text-[#E5E7EB]/80">{item.source}</span>
                    <span>·</span>
                    <span>{item.time}</span>
                  </div>
                  <div className="flex items-center gap-1 mt-1 flex-wrap">
                    {item.tags.map((tag: string) => (
                      <span
                        key={tag}
                        className="text-[9px] px-1.5 py-0.5 rounded border border-[#EAB308]/30 bg-[#EAB308]/10 text-[#EAB308]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {item.id && (
                    <GenerateTemplateButton sourceType="feed" sourceId={String(item.id)} />
                  )}
                  {item.link && (
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#94A3B8] hover:text-[#E5E7EB] transition-opacity"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
