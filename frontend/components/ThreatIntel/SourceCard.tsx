'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Shield, AlertTriangle, Globe, Database, Rss, 
  Moon, Skull, Bug, Server, Link2, ShieldCheck,
  ArrowRight, TrendingUp, TrendingDown, Minus,
  Activity, Zap, Clock
} from 'lucide-react';

interface SourceCardProps {
  source: {
    name: string;
    total: number;
    critical: number;
    high: number;
    medium: number;
    low: number;
    iocs: string[];
    feeds?: number;
    lastUpdated?: string;
    trend?: number;
  };
  onClick?: () => void;
}

const SOURCE_ICONS: Record<string, any> = {
  'AbuseIPDB': { icon: ShieldCheck, color: 'text-red-400', bg: 'bg-red-500/10' },
  'OpenPhish': { icon: Globe, color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
  'RansomLook': { icon: Moon, color: 'text-purple-400', bg: 'bg-purple-500/10' },
  'RansomWatch': { icon: Moon, color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
  'NVD': { icon: Shield, color: 'text-blue-400', bg: 'bg-blue-500/10' },
  'AlienVault OTX': { icon: Bug, color: 'text-green-400', bg: 'bg-green-500/10' },
  'Feodo Tracker': { icon: Server, color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
  'VirusTotal': { icon: Shield, color: 'text-green-400', bg: 'bg-green-500/10' },
  'Shodan': { icon: Server, color: 'text-cyan-400', bg: 'bg-cyan-500/10' },
  'URLScan': { icon: Link2, color: 'text-indigo-400', bg: 'bg-indigo-500/10' },
};

export default function SourceCard({ source, onClick }: SourceCardProps) {
  const [isHovered, setIsHovered] = useState(false);
  const iconInfo = SOURCE_ICONS[source.name] || { icon: Database, color: 'text-gray-400', bg: 'bg-gray-500/10' };
  const Icon = iconInfo.icon;

  const totalIocs = source.iocs?.length || 0;
  const hasData = source.total > 0;

  return (
    <div
      className={`
        bg-[#0d1b2e] border rounded-2xl p-5 cursor-pointer transition-all duration-300
        ${isHovered ? 'border-[#3b82f6] shadow-lg shadow-[#3b82f6]/10 scale-[1.02]' : 'border-[#1e3a5f]'}
        ${!hasData ? 'opacity-60' : ''}
      `}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={onClick}
    >
      {/* Header */}
      <div className="flex items-start justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className={`p-2.5 rounded-xl ${iconInfo.bg}`}>
            <Icon className={`w-5 h-5 ${iconInfo.color}`} />
          </div>
          <div>
            <h4 className="text-white font-semibold text-sm">{source.name}</h4>
            <div className="flex items-center gap-2 text-xs text-[#64748b]">
              <span>{source.total || 0} incidents</span>
              {source.feeds && <span>• {source.feeds} feeds</span>}
              {source.lastUpdated && (
                <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {source.lastUpdated}
                </span>
              )}
            </div>
          </div>
        </div>
        {source.trend !== undefined && (
          <div className={`flex items-center gap-1 text-xs font-semibold ${source.trend > 0 ? 'text-red-400' : source.trend < 0 ? 'text-green-400' : 'text-[#64748b]'}`}>
            {source.trend > 0 ? <TrendingUp className="w-3 h-3" /> : source.trend < 0 ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
            {Math.abs(source.trend)}%
          </div>
        )}
      </div>

      {/* Stats Bar */}
      {hasData && (
        <div className="flex h-1.5 rounded-full overflow-hidden mb-3 bg-[#1e293b]">
          {source.critical > 0 && (
            <div className="bg-red-500 h-full" style={{ width: `${(source.critical / source.total) * 100}%` }} />
          )}
          {source.high > 0 && (
            <div className="bg-orange-500 h-full" style={{ width: `${(source.high / source.total) * 100}%` }} />
          )}
          {source.medium > 0 && (
            <div className="bg-yellow-500 h-full" style={{ width: `${(source.medium / source.total) * 100}%` }} />
          )}
          {source.low > 0 && (
            <div className="bg-blue-500 h-full" style={{ width: `${(source.low / source.total) * 100}%` }} />
          )}
        </div>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-4 gap-1 mb-3">
        {[
          { label: 'Critical', value: source.critical, color: 'text-red-400' },
          { label: 'High', value: source.high, color: 'text-orange-400' },
          { label: 'Medium', value: source.medium, color: 'text-yellow-400' },
          { label: 'Low', value: source.low, color: 'text-blue-400' },
        ].map(({ label, value, color }) => (
          <div key={label} className="text-center bg-[#1e293b] rounded-lg py-1.5">
            <div className={`text-sm font-bold ${color}`}>{value}</div>
            <div className="text-[8px] text-[#64748b] uppercase">{label}</div>
          </div>
        ))}
      </div>

      {/* IOCs Preview */}
      {totalIocs > 0 && (
        <div className="flex flex-wrap gap-1 mt-2">
          {source.iocs.slice(0, 3).map((ioc, idx) => (
            <span key={idx} className="text-[10px] px-2 py-0.5 bg-[#1e293b] border border-[#334155] rounded-md text-[#64748b] font-mono truncate max-w-[100px]">
              {ioc}
            </span>
          ))}
          {totalIocs > 3 && (
            <span className="text-[10px] px-2 py-0.5 text-[#3b82f6]">+{totalIocs - 3} more</span>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="flex items-center justify-between mt-3 pt-3 border-t border-[#1e3a5f]">
        <span className="text-xs text-[#475569]">
          {hasData ? `${source.total} incidents detected` : 'No data yet'}
        </span>
        <span className="text-xs text-[#3b82f6] hover:text-[#60a5fa] transition-colors flex items-center gap-1">
          View Details <ArrowRight className="w-3 h-3" />
        </span>
      </div>
    </div>
  );
}
