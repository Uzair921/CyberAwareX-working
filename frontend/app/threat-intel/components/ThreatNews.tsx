// frontend/app/threat-intel/components/ThreatNews.tsx
'use client';

import { Rss, ExternalLink } from 'lucide-react';
import GenerateTemplateButton from '@/components/threat-intel/GenerateTemplateButton';

interface ThreatNewsProps {
  feeds: any[];
  limit?: number;
}

export default function ThreatNews({ feeds, limit = 6 }: ThreatNewsProps) {
  const newsItems = feeds.slice(0, limit).map((feed) => ({
    id: feed.id,
    title: feed.title,
    source: feed.source,
    time: feed.published_date?.split('T')[0] || 'Today',
    tags: [feed.category || 'News'],
    severity: 'medium' as const,
    link: feed.link,
  }));

  const severityColors = {
    critical: 'bg-[#EF4444]/10 text-[#EF4444] border-[#EF4444]/30',
    high: 'bg-[#F97316]/10 text-[#F97316] border-[#F97316]/30',
    medium: 'bg-[#EAB308]/10 text-[#EAB308] border-[#EAB308]/30',
    low: 'bg-[#22C55E]/10 text-[#22C55E] border-[#22C55E]/30',
  };

  const severityDots = {
    critical: 'bg-[#EF4444]',
    high: 'bg-[#F97316]',
    medium: 'bg-[#EAB308]',
    low: 'bg-[#22C55E]',
  };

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
        {newsItems.map((item, i) => {
          const dotColor = severityDots[item.severity] || 'bg-[#94A3B8]';
          const tagColor = severityColors[item.severity] || severityColors.medium;

          return (
            <li
              key={item.id || i}
              className="p-3 hover:bg-[#0F172A]/50 transition-colors group"
            >
              <div className="flex items-start gap-3">
                <span
                  className={`mt-1.5 h-1.5 w-1.5 rounded-full shrink-0 ${dotColor}`}
                />

                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium leading-snug group-hover:text-[#2563EB] transition-colors text-[#E5E7EB]">
                    {item.title}
                  </div>
                  <div className="flex items-center gap-2 mt-1 text-[10px] text-[#94A3B8]">
                    <span className="font-medium text-[#E5E7EB]/80">
                      {item.source}
                    </span>
                    <span>·</span>
                    <span>{item.time}</span>
                  </div>
                  <div className="flex items-center gap-1 mt-1 flex-wrap">
                    {item.tags.map((tag) => (
                      <span
                        key={tag}
                        className={`text-[9px] px-1.5 py-0.5 rounded border ${tagColor}`}
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>

                {/* Actions: Generate Template + external link */}
                <div className="flex items-center gap-2 shrink-0">
                  {item.id && (
                    <GenerateTemplateButton
                      sourceType="feed"
                      sourceId={item.id}
                    />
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
          );
        })}
      </ul>
    </div>
  );
}
