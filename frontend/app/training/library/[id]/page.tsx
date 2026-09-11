'use client';

import { useEffect, useState, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Layout from '@/components/Layout';
import { api, API_BASE_URL } from '@/lib/api';
import { ArrowLeft, ExternalLink, Loader2 } from 'lucide-react';
import Link from 'next/link';

function mediaUrl(path?: string | null) {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  const base =
    typeof window !== 'undefined'
      ? `${window.location.protocol}//${window.location.hostname}:8000`
      : API_BASE_URL || '';
  return `${base}${path}`;
}

/** Minimal Markdown → HTML (headings, bold, lists, hr, paragraphs) */
function mdToHtml(src: string): string {
  if (!src) return '';
  let s = src
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  s = s.replace(/^### (.+)$/gm, '<h3 class="text-lg font-semibold text-white mt-6 mb-2">$1</h3>');
  s = s.replace(/^## (.+)$/gm, '<h2 class="text-xl font-semibold text-white mt-8 mb-3">$1</h2>');
  s = s.replace(/^# (.+)$/gm, '<h1 class="text-2xl font-bold text-white mt-2 mb-4">$1</h1>');
  s = s.replace(/\*\*(.+?)\*\*/g, '<strong class="text-white">$1</strong>');
  s = s.replace(/^\| (.+) \|$/gm, (line) => line); // leave tables as pre later
  s = s.replace(/^---$/gm, '<hr class="border-[#334155] my-6" />');
  s = s.replace(/^- \[ \] (.+)$/gm, '<li class="ml-4 list-disc text-[#94A3B8]">☐ $1</li>');
  s = s.replace(/^- \[x\] (.+)$/gim, '<li class="ml-4 list-disc text-[#94A3B8]">☑ $1</li>');
  s = s.replace(/^- (.+)$/gm, '<li class="ml-4 list-disc text-[#CBD5E1]">$1</li>');
  s = s.replace(/^\d+\. (.+)$/gm, '<li class="ml-4 list-decimal text-[#CBD5E1]">$1</li>');
  // paragraphs: split blank lines
  const blocks = s.split(/\n\n+/);
  return blocks
    .map((b) => {
      const t = b.trim();
      if (!t) return '';
      if (t.startsWith('<h') || t.startsWith('<hr') || t.startsWith('<li')) {
        if (t.includes('<li')) return `<ul class="space-y-1 my-3">${t}</ul>`;
        return t;
      }
      return `<p class="text-sm text-[#CBD5E1] leading-relaxed my-3 whitespace-pre-wrap">${t.replace(/\n/g, '<br/>')}</p>`;
    })
    .join('\n');
}

function youtubeEmbed(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) return u.pathname.slice(1);
    if (u.hostname.includes('youtube.com')) return u.searchParams.get('v');
  } catch {}
  return null;
}

export default function AssetDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [a, setA] = useState<any>(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    api
      .get(`/api/v1/training/assets/${id}`)
      .then((r) => setA(r.data))
      .catch(() => setErr('Asset not found'))
      .finally(() => setLoading(false));
  }, [id]);

  const html = useMemo(() => mdToHtml(a?.body || ''), [a?.body]);
  const yt = a?.external_url ? youtubeEmbed(a.external_url) : null;
  const file = a?.file_url ? mediaUrl(a.file_url) : '';

  return (
    <Layout>
      <div className="p-6 max-w-3xl mx-auto space-y-6">
        <button
          type="button"
          onClick={() => router.push('/training/library')}
          className="inline-flex items-center gap-2 text-sm text-[#94A3B8] hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" /> Library
        </button>

        {loading && (
          <div className="flex items-center gap-2 text-[#94A3B8]">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading…
          </div>
        )}
        {err && <p className="text-red-400 text-sm">{err}</p>}

        {a && (
          <>
            <header className="space-y-2 border-b border-[#1F2937] pb-4">
              <p className="text-[11px] uppercase tracking-wide text-[#64748B]">
                {a.asset_type} · {a.level}
                {(a.personas || []).length ? ` · ${(a.personas || []).join(', ')}` : ''}
              </p>
              <h1 className="text-2xl md:text-3xl font-bold text-white">{a.title}</h1>
              {(a.tags || []).length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {(a.tags || []).map((t: string) => (
                    <span key={t} className="text-[10px] px-2 py-0.5 rounded bg-[#1e293b] text-[#94A3B8]">
                      {t}
                    </span>
                  ))}
                </div>
              )}
            </header>

            {/* Video embed */}
            {yt && (
              <div className="aspect-video rounded-xl overflow-hidden border border-[#1F2937] bg-black">
                <iframe
                  className="w-full h-full"
                  src={`https://www.youtube.com/embed/${yt}`}
                  title={a.title}
                  allowFullScreen
                />
              </div>
            )}

            {/* Hosted video / audio / image / pdf */}
            {file && a.asset_type === 'video' && (
              <video src={file} controls className="w-full rounded-xl border border-[#1F2937]" />
            )}
            {file && a.asset_type === 'audio' && (
              <audio src={file} controls className="w-full" />
            )}
            {file && a.asset_type === 'image' && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={file} alt={a.title} className="max-w-full rounded-xl border border-[#1F2937]" />
            )}
            {file && (a.asset_type === 'pdf' || a.asset_type === 'slide') && (
              <a
                href={file}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-[#3b82f6] text-sm"
              >
                <ExternalLink className="w-4 h-4" /> Open PDF / file
              </a>
            )}
            {file && !['video', 'audio', 'image', 'pdf'].includes(a.asset_type) && (
              <a href={file} target="_blank" rel="noreferrer" className="text-[#3b82f6] text-sm">
                Open attachment
              </a>
            )}

            {a.external_url && !yt && (
              <a
                href={a.external_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-2 text-sm text-[#3b82f6]"
              >
                <ExternalLink className="w-4 h-4" /> External resource
              </a>
            )}

            {/* Body */}
            <article
              className="rounded-xl border border-[#1F2937] bg-[#111827] p-5 md:p-8 prose-invert"
              dangerouslySetInnerHTML={{ __html: html || '<p class="text-[#64748B]">No body content.</p>' }}
            />
          </>
        )}
      </div>
    </Layout>
  );
}
