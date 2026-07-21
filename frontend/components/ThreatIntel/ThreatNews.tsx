'use client';

import { Rss, ExternalLink } from 'lucide-react';

export default function ThreatNews({ feeds, limit = 6 }: any) {
  const newsItems = feeds.slice(0, limit).map((feed: any) => ({
    id: feed.id,
    title: feed.title,
    source: feed.source,
    time: feed.published_date?.split('T')[0] || 'Today',
    tags: [feed.category || 'News'],
    severity: 'medium' as const,
    link: feed.link
  }));

  return (
    <div className="bg-[#111827] border border-[#1F2937] rounded-lg">
      <div className="flex items-center justify-between p-3 border-b border-[#1F2937]">
        <div className="flex items-center gap-2">
          <Rss className="w-4 h-4 text-[#2563EB]" />
          <h3 className="text-sm font-semibold">Threat News</h3>
          <span className="text-[10px] text-[#94A3B8]">· {feeds.length} sources</span>
        </div>
        <button className="text-[10px] text-[#94A3B8] hover:text-[#E5E7EB] transition-colors">
          Manage sources
        </button>
      </div>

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
                    <span key={tag} className="text-[9px] px-1.5 py-0.5 rounded border border-[#EAB308]/30 bg-[#EAB308]/10 text-[#EAB308]">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
              {item.link && (
                <a 
                  href={item.link} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="text-[#94A3B8] opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={(e) => e.stopPropagation()}
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
