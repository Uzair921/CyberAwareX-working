'use client';

import { useState } from 'react';
import { generateTemplateFromTI } from '@/lib/templates-api';

interface Props {
  sourceType: 'feed' | 'incident' | 'apt' | 'cve';
  sourceId: string;
  orgId?: string;
  className?: string;
  onSuccess?: (template: { id?: string; name: string; subject: string }) => void;
}

export default function GenerateTemplateButton({
  sourceType,
  sourceId,
  orgId,
  className = '',
  onSuccess,
}: Props) {
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<'idle' | 'ok' | 'err'>('idle');
  const [message, setMessage] = useState('');

  const handleClick = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!sourceId || loading) return;

    setLoading(true);
    setStatus('idle');
    setMessage('');

    try {
      const res = await generateTemplateFromTI({
        source_type: sourceType,
        source_id: sourceId,
        org_id: orgId,
        save: true,
      });

      if (res.success && res.template) {
        setStatus('ok');
        setMessage(res.template.name);
        onSuccess?.(res.template);
        setTimeout(() => {
          setStatus('idle');
          setMessage('');
        }, 3500);
      } else {
        setStatus('err');
        setMessage(res.error || 'Generation failed');
      }
    } catch (err: any) {
      setStatus('err');
      setMessage(err?.response?.data?.detail || err?.message || 'Failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative inline-flex flex-col items-end shrink-0">
      <button
        type="button"
        onClick={handleClick}
        disabled={loading || !sourceId}
        title="Generate phishing template from this threat"
        className={`
          inline-flex items-center gap-1.5 px-2 py-1 text-[10px] font-medium rounded-md
          transition-colors disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap
          ${
            status === 'ok'
              ? 'bg-emerald-600 text-white'
              : status === 'err'
              ? 'bg-red-600/80 text-white'
              : 'bg-indigo-600 hover:bg-indigo-500 text-white'
          }
          ${className}
        `}
      >
        {loading ? (
          <span className="inline-block w-3 h-3 border-2 border-white/30 border-t-white rounded-full animate-spin" />
        ) : status === 'ok' ? (
          <span>✓</span>
        ) : status === 'err' ? (
          <span>!</span>
        ) : (
          <span>✦</span>
        )}
        <span>
          {loading ? 'Generating…' : status === 'ok' ? 'Created' : status === 'err' ? 'Failed' : 'Generate'}
        </span>
      </button>
      {message && (
        <p
          className={`absolute top-full mt-1 right-0 z-20 max-w-[180px] text-[10px] leading-tight truncate ${
            status === 'ok' ? 'text-emerald-400' : 'text-red-400'
          }`}
          title={message}
        >
          {message}
        </p>
      )}
    </div>
  );
}
