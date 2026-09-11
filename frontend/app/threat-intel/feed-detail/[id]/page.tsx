'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import GenerateTemplateButton from '@/components/threat-intel/GenerateTemplateButton';
import {
  ArrowLeft, ExternalLink, Loader2, Shield, AlertTriangle, ListChecks, Crosshair,
} from 'lucide-react';

function decodeHtml(html: string): string {
  if (!html) return '';
  let s = html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '');
  // strip tags
  s = s.replace(/<br\s*\/?>/gi, '\n').replace(/<\/p>/gi, '\n\n').replace(/<[^>]+>/g, '');
  // common entities
  s = s
    .replace(/&amp;/g, '&')
    .replace(/&#38;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#8217;/g, "'")
    .replace(/&#8216;/g, "'")
    .replace(/&#8220;/g, '"')
    .replace(/&#8221;/g, '"')
    .replace(/&#8230;/g, '…')
    .replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => {
      try { return String.fromCharCode(parseInt(n, 10)); } catch { return ''; }
    });
  return s.replace(/\n{3,}/g, '\n\n').trim();
}

export default function FeedDetailPage() {

  const downloadTiPdf = async (path: string, filename: string) => {
    try {
      const res = await api.get(path, { responseType: "blob" });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error(e);
      try { toast.error("PDF export failed"); } catch {}
    }
  };

  const { id } = useParams<{ id: string }>();
  const [feed, setFeed] = useState<any>(null);
  const [analysis, setAnalysis] = useState<any>({});
  const [summary, setSummary] = useState<any>(null);
  const [technical, setTechnical] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
      try {
        const main = await api.get(`/api/v1/feed-detail/${id}`);
        if (cancelled) return;
        setFeed(main.data.feed || main.data);
        setAnalysis(main.data.analysis || {});

        // parallel enrich
        const [sumRes, techRes] = await Promise.allSettled([
          api.get(`/api/v1/feed-detail/${id}/summary`),
          api.get(`/api/v1/feed-detail/${id}/technical`),
        ]);
        if (cancelled) return;
        if (sumRes.status === 'fulfilled') setSummary(sumRes.value.data);
        if (techRes.status === 'fulfilled') setTechnical(techRes.value.data);
      } catch (e: any) {
        if (!cancelled) setError(e?.response?.data?.detail || e?.message || 'Failed to load');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id]);

  if (loading) {
    return (
      <Layout>
        <div className="flex justify-center py-24 text-[#94A3B8] gap-2">
          <Loader2 className="w-5 h-5 animate-spin" /> Loading feed report…
        </div>
      </Layout>
    );
  }

  if (error || !feed) {
    return (
      <Layout>
        <div className="p-6">
          <Link href="/threat-intel/tabs?tab=news" className="text-xs text-[#94A3B8] inline-flex items-center gap-1 mb-4">
            <ArrowLeft className="w-3 h-3" /> News Feed
          </Link>
          <p className="text-red-400">{error || 'Not found'}</p>
        </div>
      </Layout>
    );
  }

  const title = feed.title || summary?.title || 'Feed';
  const sourceUrl = feed.link || feed.source_url;
  const plainSummary = decodeHtml(
    summary?.what_happened ||
    summary?.in_simple_words ||
    analysis?.summary ||
    feed.summary ||
    ''
  );
  const fullText = decodeHtml(
    technical?.full_text_preview ||
    analysis?.full_text_preview ||
    analysis?.description ||
    feed.summary ||
    ''
  );
  const keyPoints: string[] = summary?.key_points || technical?.key_points || analysis?.key_points || [];
  const iocs = technical?.iocs || analysis?.iocs || {};
  const mitre = technical?.mitre_techniques || analysis?.mitre_techniques || [];
  const mitigation = technical?.mitigation || analysis?.mitigation || [];
  const attackPatterns = technical?.attack_patterns || analysis?.attack_patterns || [];

  const iocList: { label: string; values: string[] }[] = [
    { label: 'IPs', values: iocs.ips || [] },
    { label: 'Domains', values: iocs.domains || [] },
    { label: 'URLs', values: iocs.urls || [] },
    { label: 'Hashes', values: iocs.hashes || [] },
    { label: 'CVEs', values: iocs.cves || [] },
    { label: 'Emails', values: iocs.emails || [] },
  ].filter((x) => x.values?.length);

  return (
    <Layout>
      <div className="p-6 max-w-4xl mx-auto space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <Link href="/threat-intel/tabs?tab=news" className="text-xs text-[#94A3B8] inline-flex items-center gap-1 mb-2 hover:text-white">
              <ArrowLeft className="w-3 h-3" /> News Feed
            </Link>
            <h1 className="text-2xl font-bold text-[#E5E7EB] leading-snug">{title}</h1>
            <p className="text-sm text-[#94A3B8] mt-1">
              {feed.source || '—'}
              {feed.published_date ? ` · ${String(feed.published_date).slice(0, 10)}` : ''}
              {feed.category ? ` · ${feed.category}` : ''}
            </p>
          </div>
          <div className="flex gap-2 items-center flex-wrap">
            <GenerateTemplateButton sourceType="feed" sourceId={String(id)} />
            {sourceUrl && (
              <a href={sourceUrl} target="_blank" rel="noreferrer"
                className="px-3 py-1.5 text-xs rounded-lg border border-[#1F2937] text-[#E5E7EB] inline-flex items-center gap-1">
                <ExternalLink className="w-3.5 h-3.5" /> Original article
              </a>
            )}
            <button
              type="button"
              onClick={() => downloadTiPdf(`/api/v1/threat-intel/export/feed/${id}`, "feed-report.pdf")}
              className="px-3 py-1.5 rounded-lg border border-[#334155] text-xs text-[#E5E7EB] hover:border-[#3b82f6]"
            >
              Export PDF
            </button>
          </div>
        </div>

        {/* Meta cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            ['Severity', summary?.severity || analysis?.severity || '—'],
            ['Attack type', summary?.attack_type || '—'],
            ['Threat score', summary?.threat_score ?? analysis?.threat_score ?? '—'],
            ['Confidence', summary?.confidence || '—'],
          ].map(([k, v]) => (
            <div key={k as string} className="rounded-xl border border-[#1F2937] bg-[#111827] p-3">
              <p className="text-[10px] uppercase text-[#64748B]">{k}</p>
              <p className="text-sm text-[#E5E7EB] font-medium mt-0.5">{String(v)}</p>
            </div>
          ))}
        </div>

        {/* Simple words */}
        {summary?.in_simple_words && (
          <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
            <h2 className="text-sm font-semibold text-[#E5E7EB] flex items-center gap-2 mb-2">
              <Shield className="w-4 h-4 text-[#3b82f6]" /> In simple words
            </h2>
            <p className="text-sm text-[#94A3B8] leading-relaxed">{summary.in_simple_words}</p>
          </section>
        )}

        <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
          <h2 className="text-sm font-semibold text-[#E5E7EB] flex items-center gap-2 mb-2">
            <AlertTriangle className="w-4 h-4 text-amber-400" /> What happened
          </h2>
          <p className="text-sm text-[#CBD5E1] leading-relaxed whitespace-pre-wrap">
            {plainSummary || 'No summary available.'}
          </p>
          {(summary?.who_is_affected || summary?.when) && (
            <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2 text-xs text-[#94A3B8]">
              {summary?.when && <p><span className="text-[#64748B]">When: </span>{summary.when}</p>}
              {summary?.who_is_affected && (
                <p><span className="text-[#64748B]">Affected: </span>{summary.who_is_affected}</p>
              )}
              {summary?.root_cause && (
                <p className="md:col-span-2"><span className="text-[#64748B]">Root cause: </span>{summary.root_cause}</p>
              )}
            </div>
          )}
        </section>

        {keyPoints.length > 0 && (
          <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
            <h2 className="text-sm font-semibold text-[#E5E7EB] flex items-center gap-2 mb-2">
              <ListChecks className="w-4 h-4 text-emerald-400" /> Key points
            </h2>
            <ul className="list-disc list-inside space-y-1 text-sm text-[#94A3B8]">
              {keyPoints.map((k, i) => <li key={i}>{typeof k === 'string' ? k : JSON.stringify(k)}</li>)}
            </ul>
          </section>
        )}

        <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
          <h2 className="text-sm font-semibold text-[#E5E7EB] mb-2">Full report / article extract</h2>
          <div className="text-sm text-[#CBD5E1] leading-relaxed whitespace-pre-wrap max-h-[480px] overflow-y-auto">
            {fullText || plainSummary || 'No full text could be extracted. Open the original article.'}
          </div>
          {technical?.word_count ? (
            <p className="text-[10px] text-[#64748B] mt-2">{technical.word_count} words extracted</p>
          ) : null}
        </section>

        {attackPatterns.length > 0 && (
          <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
            <h2 className="text-sm font-semibold text-[#E5E7EB] mb-2">Attack patterns</h2>
            <ul className="space-y-1 text-sm text-[#94A3B8]">
              {attackPatterns.map((a: any, i: number) => (
                <li key={i}>{typeof a === 'string' ? a : JSON.stringify(a)}</li>
              ))}
            </ul>
          </section>
        )}

        {mitre.length > 0 && (
          <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
            <h2 className="text-sm font-semibold text-[#E5E7EB] flex items-center gap-2 mb-2">
              <Crosshair className="w-4 h-4 text-red-400" /> MITRE ATT&CK
            </h2>
            <div className="flex flex-wrap gap-2">
              {mitre.map((m: any, i: number) => (
                <span key={i} className="text-[11px] px-2 py-1 rounded bg-[#1e293b] text-[#E5E7EB]">
                  {typeof m === 'string' ? m : m.id || m.name || JSON.stringify(m)}
                </span>
              ))}
            </div>
          </section>
        )}

        {iocList.length > 0 && (
          <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
            <h2 className="text-sm font-semibold text-[#E5E7EB] mb-3">Indicators (IOCs)</h2>
            <div className="space-y-3">
              {iocList.map((g) => (
                <div key={g.label}>
                  <p className="text-[10px] uppercase text-[#64748B] mb-1">{g.label}</p>
                  <ul className="font-mono text-xs text-[#94A3B8] space-y-0.5">
                    {g.values.map((v, i) => <li key={i} className="break-all">{v}</li>)}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        )}

        {mitigation.length > 0 && (
          <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
            <h2 className="text-sm font-semibold text-[#E5E7EB] mb-2">Mitigation / recommendations</h2>
            <ul className="list-disc list-inside space-y-1 text-sm text-[#94A3B8]">
              {mitigation.map((m: any, i: number) => (
                <li key={i}>{typeof m === 'string' ? m : JSON.stringify(m)}</li>
              ))}
            </ul>
          </section>
        )}

        <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-5 grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-[10px] uppercase text-[#64748B]">Source</p>
            <p className="text-[#E5E7EB]">{feed.source || '—'}</p>
          </div>
          <div>
            <p className="text-[10px] uppercase text-[#64748B]">Category</p>
            <p className="text-[#E5E7EB]">{feed.category || '—'}</p>
          </div>
          <div>
            <p className="text-[10px] uppercase text-[#64748B]">Published</p>
            <p className="text-[#E5E7EB]">
              {feed.published_date ? new Date(feed.published_date).toLocaleString() : '—'}
            </p>
          </div>
          <div>
            <p className="text-[10px] uppercase text-[#64748B]">Read time</p>
            <p className="text-[#E5E7EB]">{summary?.read_time_minutes ? `${summary.read_time_minutes} min` : '—'}</p>
          </div>
        </section>
      </div>
    </Layout>
  );
}
