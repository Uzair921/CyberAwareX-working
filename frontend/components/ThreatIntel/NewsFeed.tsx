// frontend/components/ThreatIntel/NewsFeed.tsx
'use client';

interface NewsItem {
  id: string;
  title: string;
  source: string;
  time: string;
  tags: string[];
  severity: 'critical' | 'high' | 'medium' | 'low';
  link?: string;
}

interface NewsFeedProps {
  feeds: any[];
  limit?: number;
}

export default function NewsFeed({ feeds, limit = 6 }: NewsFeedProps) {
  const newsItems: NewsItem[] = feeds.slice(0, limit).map(feed => ({
    id: feed.id,
    title: feed.title,
    source: feed.source,
    time: feed.published_date?.split('T')[0] || 'Today',
    tags: [feed.category || 'News'],
    severity: 'medium' as const,
    link: feed.link
  }));
  
  const severityColors = {
    critical: 'bg-critical/10 text-critical border-critical/30',
    high: 'bg-high/10 text-high border-high/30',
    medium: 'bg-medium/10 text-medium border-medium/30',
    low: 'bg-low/10 text-low border-low/30'
  };
  
  const severityDots = {
    critical: 'bg-critical',
    high: 'bg-high',
    medium: 'bg-medium',
    low: 'bg-low'
  };
  
  return (
    <div className="bg-panel border border-border rounded-2xl">
      <div className="flex items-center justify-between p-4 border-b border-border">
        <div className="flex items-center gap-2">
          <Rss className="w-4 h-4 text-primary" />
          <h3 className="text-foreground font-semibold">Threat News</h3>
          <span className="text-xs text-muted-foreground">· {feeds.length} sources</span>
        </div>
        <button className="text-xs text-muted-foreground hover:text-foreground transition-colors">
          Manage sources
        </button>
      </div>
      
      <ul className="divide-y divide-border max-h-[440px] overflow-y-auto">
        {newsItems.map((item, i) => {
          const dotColor = severityDots[item.severity] || 'bg-muted';
          const tagColor = severityColors[item.severity] || severityColors.medium;
          
          return (
            <li key={item.id || i} className="p-3.5 hover:bg-surface/50 group transition-colors">
              <div className="flex items-start gap-3">
                <span className={`mt-1.5 h-1.5 w-1.5 rounded-full shrink-0 ${dotColor}`} />
                <div className="flex-1 min-w-0">
                  <div className="text-[12.5px] font-medium leading-snug group-hover:text-primary transition-colors">
                    {item.title}
                  </div>
                  <div className="flex items-center gap-2 mt-1.5 text-[10.5px] text-muted-foreground">
                    <span className="font-medium text-foreground/80">{item.source}</span>
                    <span>·</span>
                    <span>{item.time}</span>
                  </div>
                  <div className="flex items-center gap-1 mt-1.5 flex-wrap">
                    {item.tags.map((tag) => (
                      <span
                        key={tag}
                        className={`text-[10px] px-1.5 py-0.5 rounded border ${tagColor}`}
                      >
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
                    className="text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// Import required icons
import { Rss, ExternalLink } from 'lucide-react';
