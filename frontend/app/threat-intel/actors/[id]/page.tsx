'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import { cleanAptDescription } from '@/lib/apt-format';
import {
  ArrowLeft,
  Loader2,
  AlertTriangle,
  Shield,
  Target,
  Crosshair,
  ExternalLink,
  Swords,
  Package,
  BookOpen,
} from 'lucide-react';

type Tech = { id?: string; name?: string; url?: string };
type Soft = { id?: string; name?: string; url?: string; type?: string };
type Ref = { source_name?: string; url?: string; description?: string };
type Defense = {
  id: string;
  name: string;
  tactic?: string;
  parent?: string;
  artifact?: string;
  url?: string;
};

type AptDetail = {
  id: string;
  name: string;
  origin?: string;
  status?: string;
  description?: string;
  description_clean?: string;
  techniques?: Tech[] | string[];
  target_industries?: string[];
  mitre_id?: string | null;
  mitre_group_id?: string | null;
  aliases?: string[];
  software?: Soft[] | string[];
  references?: Ref[];
  icon?: string;
};

type DefensesPayload = {
  count?: number;
  defenses?: Defense[];
  by_tactic?: Record<string, Defense[]>;
  attack_technique_count?: number;
};

function asTechList(raw: AptDetail['techniques']): Tech[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((t) =>
    typeof t === 'string' ? { name: t } : { id: t.id, name: t.name, url: t.url }
  );
}

function asSoftList(raw: AptDetail['software']): Soft[] {
  if (!Array.isArray(raw)) return [];
  return raw.map((s) =>
    typeof s === 'string'
      ? { name: s }
      : { id: s.id, name: s.name, url: s.url, type: s.type }
  );
}

export default function AptProfilePage() {
  const exportAptPdf = async () => {
    const id = (typeof params !== "undefined" && (params as any)?.id) || "";
    if (!id) return;
    const res = await api.get(`/api/v1/threat-intel/export/apt/${id}`, { responseType: "blob" as any });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement("a");
    a.href = url; a.download = "apt-report.pdf"; a.click();
    URL.revokeObjectURL(url);
  };

  const params = useParams();
  const router = useRouter();
  const id = String(params?.id || '');

  const [actor, setActor] = useState<AptDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [defenses, setDefenses] = useState<DefensesPayload | null>(null);
  const [defLoading, setDefLoading] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await api.get(`/api/v1/apt/groups/${encodeURIComponent(id)}`);
        if (!cancelled) {
          setActor(res.data);
          setError('');
        }
      } catch (e: any) {
        if (!cancelled) {
          setError(e?.response?.data?.detail || e?.message || 'Failed to load profile');
          setActor(null);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!actor?.id) return;
    let cancelled = false;
    (async () => {
      setDefLoading(true);
      try {
        const res = await api.get(
          `/api/v1/d3fend/for-apt/${encodeURIComponent(actor.id)}?limit_techniques=25`
        );
        if (!cancelled) setDefenses(res.data);
      } catch {
        if (!cancelled) setDefenses(null);
      } finally {
        if (!cancelled) setDefLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [actor?.id]);

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-96 gap-2 text-[#94A3B8]">
          <Loader2 className="w-6 h-6 animate-spin" /> Loading MITRE profile…
        </div>
      </Layout>
    );
  }

  if (error || !actor) {
    return (
      <Layout>
        <div className="max-w-2xl mx-auto py-16 text-center">
          <AlertTriangle className="w-10 h-10 mx-auto mb-3 text-[#F97316]" />
          <p className="text-[#E5E7EB] font-medium">{error || 'APT not found'}</p>
          <button
            onClick={() => router.push('/threat-intel/tabs?tab=actors')}
            className="mt-4 text-xs text-[#2563EB] hover:underline"
          >
            ← Back to APT list
          </button>
              <button type="button" onClick={exportAptPdf} className="px-2.5 py-1.5 text-xs rounded-md border border-[#334155] text-[#E5E7EB]">Export PDF</button>
        </div>
      </Layout>
    );
  }

  const description =
    actor.description_clean ||
    cleanAptDescription(actor.description) ||
    'No description available.';
  const techniques = asTechList(actor.techniques);
  const software = asSoftList(actor.software);
  const industries = actor.target_industries || [];
  const aliases = actor.aliases || [];
  const refs = actor.references || [];

  const gId = actor.mitre_group_id;
  const mitrePage = gId
    ? `https://attack.mitre.org/groups/${gId}`
    : actor.mitre_id?.startsWith('http')
    ? actor.mitre_id
    : null;

  return (
    <Layout>
      <div className="max-w-5xl mx-auto space-y-5 pb-10">
        <button
          onClick={() => router.push('/threat-intel/tabs?tab=actors')}
          className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-[#E5E7EB]"
        >
          <ArrowLeft className="w-3.5 h-3.5" /> Back to APT list
        </button>

        {/* Header */}
        <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-6">
          <div className="flex items-start gap-4">
            <div className="h-14 w-14 rounded-xl bg-[#EF4444]/10 border border-[#EF4444]/30 flex items-center justify-center text-2xl shrink-0">
              {actor.icon || '🎯'}
            </div>
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-semibold text-[#E5E7EB]">{actor.name}</h1>
              <div className="mt-2 flex flex-wrap gap-2">
                {gId && (
                  <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-[#2563EB]/15 text-[#60A5FA] border border-[#2563EB]/30">
                    ID: {gId}
                  </span>
                )}
                {actor.origin && (
                  <span className="text-[11px] uppercase tracking-wider px-2 py-0.5 rounded border border-[#F97316]/30 bg-[#F97316]/10 text-[#F97316]">
                    {actor.origin}
                  </span>
                )}
                {actor.status && (
                  <span className="text-[11px] px-2 py-0.5 rounded border border-[#22C55E]/30 bg-[#22C55E]/10 text-[#22C55E]">
                    {actor.status}
                  </span>
                )}
              </div>
              {aliases.length > 0 && (
                <p className="mt-2 text-xs text-[#94A3B8]">
                  <span className="text-[#64748B]">Associated groups: </span>
                  <span className="text-[#E5E7EB]">{aliases.join(', ')}</span>
                </p>
              )}
              {mitrePage && (
                <a
                  href={mitrePage}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 inline-flex items-center gap-1.5 text-xs text-[#2563EB] hover:underline"
                >
                  Open on MITRE ATT&amp;CK <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </div>
        </div>

        {/* Overview */}
        <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
          <div className="flex items-center gap-2 mb-3">
            <Shield className="w-4 h-4 text-[#2563EB]" />
            <h2 className="text-sm font-semibold text-[#E5E7EB]">Overview</h2>
          </div>
          <p className="text-sm text-[#CBD5E1] leading-relaxed">{description}</p>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
            <div className="flex items-center gap-2 mb-3">
              <Target className="w-4 h-4 text-[#2563EB]" />
              <h2 className="text-sm font-semibold text-[#E5E7EB]">Target industries</h2>
            </div>
            {industries.length === 0 ? (
              <p className="text-xs text-[#64748B]">Not specified</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {industries.map((ind) => (
                  <span
                    key={ind}
                    className="text-[11px] px-2 py-1 rounded-md border border-[#1F2937] bg-[#0F172A] text-[#E5E7EB]"
                  >
                    {ind}
                  </span>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
            <div className="flex items-center gap-2 mb-3">
              <Crosshair className="w-4 h-4 text-[#2563EB]" />
              <h2 className="text-sm font-semibold text-[#E5E7EB]">Identifiers</h2>
            </div>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between gap-3">
                <dt className="text-[#94A3B8]">MITRE group</dt>
                <dd className="font-mono text-[#E5E7EB]">{gId || '—'}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#94A3B8]">STIX ID</dt>
                <dd className="font-mono text-[10px] text-[#94A3B8] truncate max-w-[55%]">
                  {actor.mitre_id || '—'}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-[#94A3B8]">Origin</dt>
                <dd className="text-[#E5E7EB]">{actor.origin || 'Unknown'}</dd>
              </div>
            </dl>
          </section>
        </div>

        {/* ATT&CK Techniques */}
        <section className="rounded-xl border border-[#1F2937] bg-[#111827] overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-3 border-b border-[#1F2937]">
            <Swords className="w-4 h-4 text-[#2563EB]" />
            <h2 className="text-sm font-semibold text-[#E5E7EB]">Techniques used (ATT&amp;CK)</h2>
            <span className="text-[10px] text-[#94A3B8]">· {techniques.length}</span>
          </div>
          {techniques.length === 0 ? (
            <p className="px-5 py-6 text-xs text-[#64748B]">No techniques linked.</p>
          ) : (
            <div className="overflow-x-auto max-h-[420px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-[#0F172A]">
                  <tr className="text-[10px] uppercase tracking-wider text-[#94A3B8] border-b border-[#1F2937]">
                    <th className="text-left font-medium px-4 py-2 w-28">ID</th>
                    <th className="text-left font-medium px-4 py-2">Name</th>
                    <th className="text-right font-medium px-4 py-2 w-20">Link</th>
                  </tr>
                </thead>
                <tbody>
                  {techniques.map((t, i) => (
                    <tr
                      key={`${t.id}-${i}`}
                      className="border-b border-[#1F2937] last:border-0 hover:bg-[#0F172A]/50"
                    >
                      <td className="px-4 py-2 font-mono text-[#60A5FA]">{t.id || '—'}</td>
                      <td className="px-4 py-2 text-[#E5E7EB]">{t.name || '—'}</td>
                      <td className="px-4 py-2 text-right">
                        {t.url && (
                          <a
                            href={t.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#2563EB] hover:underline inline-flex items-center gap-1"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* D3FEND Recommended defenses */}
        <section className="rounded-xl border border-[#1F2937] bg-[#111827] overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-3 border-b border-[#1F2937]">
            <Shield className="w-4 h-4 text-[#22C55E]" />
            <h2 className="text-sm font-semibold text-[#E5E7EB]">
              Recommended defenses (D3FEND)
            </h2>
            <span className="text-[10px] text-[#94A3B8]">
              · {defenses?.count ?? 0} mapped from ATT&amp;CK
              {defenses?.attack_technique_count != null
                ? ` · ${defenses.attack_technique_count} techniques scanned`
                : ''}
            </span>
          </div>
          {defLoading ? (
            <div className="px-5 py-6 flex items-center gap-2 text-xs text-[#94A3B8]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Loading D3FEND mappings…
            </div>
          ) : !defenses?.defenses?.length ? (
            <p className="px-5 py-6 text-xs text-[#64748B]">
              No D3FEND mappings found for this actor&apos;s techniques.
            </p>
          ) : (
            <div className="p-4 space-y-4">
              {Object.entries(defenses.by_tactic || {}).map(([tactic, list]) => (
                <div key={tactic}>
                  <div className="text-[10px] uppercase tracking-wider text-[#94A3B8] mb-1.5">
                    {tactic} · {(list as Defense[]).length}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(list as Defense[]).map((d) => (
                      <a
                        key={d.id}
                        href={d.url || `https://d3fend.mitre.org/`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[11px] px-2 py-1 rounded border border-[#1F2937] bg-[#0F172A] text-[#E5E7EB] hover:border-[#22C55E]/50"
                        title={d.parent || d.artifact || ''}
                      >
                        <span className="font-mono text-[#22C55E]">{d.id}</span> {d.name}
                      </a>
                    ))}
                  </div>
                </div>
              ))}
              <p className="text-[10px] text-[#64748B]">
                Potential countermeasures from MITRE D3FEND (not effectiveness scores).{' '}
                <a
                  href="https://d3fend.mitre.org/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#2563EB] hover:underline"
                >
                  d3fend.mitre.org
                </a>
              </p>
            </div>
          )}
        </section>

        {/* Software */}
        <section className="rounded-xl border border-[#1F2937] bg-[#111827] overflow-hidden">
          <div className="flex items-center gap-2 px-5 py-3 border-b border-[#1F2937]">
            <Package className="w-4 h-4 text-[#2563EB]" />
            <h2 className="text-sm font-semibold text-[#E5E7EB]">Software</h2>
            <span className="text-[10px] text-[#94A3B8]">· {software.length}</span>
          </div>
          {software.length === 0 ? (
            <p className="px-5 py-6 text-xs text-[#64748B]">No associated software listed.</p>
          ) : (
            <div className="overflow-x-auto max-h-[360px] overflow-y-auto">
              <table className="w-full text-xs">
                <thead className="sticky top-0 bg-[#0F172A]">
                  <tr className="text-[10px] uppercase tracking-wider text-[#94A3B8] border-b border-[#1F2937]">
                    <th className="text-left font-medium px-4 py-2 w-24">ID</th>
                    <th className="text-left font-medium px-4 py-2">Name</th>
                    <th className="text-left font-medium px-4 py-2 w-24">Type</th>
                    <th className="text-right font-medium px-4 py-2 w-20">Link</th>
                  </tr>
                </thead>
                <tbody>
                  {software.map((s, i) => (
                    <tr
                      key={`${s.id}-${i}`}
                      className="border-b border-[#1F2937] last:border-0 hover:bg-[#0F172A]/50"
                    >
                      <td className="px-4 py-2 font-mono text-[#F97316]">{s.id || '—'}</td>
                      <td className="px-4 py-2 text-[#E5E7EB]">{s.name || '—'}</td>
                      <td className="px-4 py-2 text-[#94A3B8] capitalize">{s.type || '—'}</td>
                      <td className="px-4 py-2 text-right">
                        {s.url && (
                          <a
                            href={s.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[#2563EB] hover:underline inline-flex items-center gap-1"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {refs.length > 0 && (
          <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
            <div className="flex items-center gap-2 mb-3">
              <BookOpen className="w-4 h-4 text-[#2563EB]" />
              <h2 className="text-sm font-semibold text-[#E5E7EB]">References</h2>
            </div>
            <ol className="list-decimal list-inside space-y-1.5 text-xs text-[#94A3B8]">
              {refs.map((r, i) => (
                <li key={i}>
                  {r.url ? (
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#60A5FA] hover:underline"
                    >
                      {r.source_name || r.description || r.url}
                    </a>
                  ) : (
                    <span>{r.source_name || r.description}</span>
                  )}
                </li>
              ))}
            </ol>
          </section>
        )}
      </div>
    </Layout>
  );
}
