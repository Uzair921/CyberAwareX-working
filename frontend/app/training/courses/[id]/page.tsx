'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { ArrowLeft, Loader2, BookOpen } from 'lucide-react';

export default function CourseDetailPage() {
  const params = useParams();
  const id = String(params?.id || '');
  const [c, setC] = useState<any>(null);
  const [assets, setAssets] = useState<Record<string, any>>({});
  const [loading, setLoading] = useState(true);
  const [enrolling, setEnrolling] = useState(false);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    (async () => {
      setLoading(true);
      try {
        const res = await api.get(`/api/v1/training/courses/${id}`);
        if (cancelled) return;
        setC(res.data);

        const ids = new Set<string>();
        (res.data.modules || []).forEach((m: any) => {
          (m.asset_ids || []).forEach((x: string) => ids.add(x));
        });

        const map: Record<string, any> = {};
        await Promise.all(
          [...ids].map(async (aid) => {
            try {
              const a = await api.get(`/api/v1/training/assets/${aid}`);
              map[aid] = a.data;
            } catch {
              map[aid] = { id: aid, title: aid };
            }
          })
        );
        if (!cancelled) setAssets(map);
      } catch {
        if (!cancelled) toast.error('Failed to load course');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const enroll = async () => {
    setEnrolling(true);
    try {
      await api.post('/api/v1/training/enroll', { course_id: id });
      toast.success('Enrolled');
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || 'Enroll failed');
    } finally {
      setEnrolling(false);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="p-6 flex items-center gap-2 text-[#94A3B8]">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading course…
        </div>
      </Layout>
    );
  }

  if (!c) {
    return (
      <Layout>
        <div className="p-6">
          <Link href="/training/courses" className="text-xs text-[#94A3B8] inline-flex items-center gap-1">
            <ArrowLeft className="w-3 h-3" /> Courses
          </Link>
          <p className="text-red-400 mt-4">Course not found</p>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="p-6 max-w-3xl mx-auto space-y-5">
        <Link href="/training/courses" className="text-xs text-[#94A3B8] inline-flex items-center gap-1 hover:text-white">
          <ArrowLeft className="w-3 h-3" /> Courses
        </Link>

        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold text-white flex items-center gap-2">
              <BookOpen className="w-6 h-6 text-[#3b82f6]" />
              {c.title || c.name}
            </h1>
            <p className="text-sm text-[#94A3B8] mt-1">
              {c.level || 'beginner'}
              {c.pass_percent != null ? ` · pass ${c.pass_percent}%` : ''}
              {c.is_mandatory ? ' · mandatory' : ''}
            </p>
          </div>
          <button
            type="button"
            disabled={enrolling}
            onClick={enroll}
            className="px-4 py-2 rounded-lg bg-[#3b82f6] text-white text-sm disabled:opacity-50"
          >
            {enrolling ? 'Enrolling…' : 'Enroll me'}
          </button>
          <Link
            href={`/training/quizzes/take?course_id=${id}`}
            className="px-4 py-2 rounded-lg border border-[#334155] text-[#E5E7EB] text-sm"
          >
            Take quiz
          </Link>
        </div>

        {c.description && (
          <p className="text-sm text-[#CBD5E1] whitespace-pre-wrap">{c.description}</p>
        )}

        <section className="space-y-4">
          <h2 className="text-sm font-semibold text-[#E5E7EB]">Modules</h2>
          {(c.modules || []).length === 0 && (
            <p className="text-sm text-[#64748B]">No modules linked yet.</p>
          )}
          {(c.modules || []).map((m: any, idx: number) => (
            <div key={idx} className="rounded-xl border border-[#1F2937] bg-[#111827] p-4">
              <p className="text-white font-medium text-sm">{m.title || `Module ${idx + 1}`}</p>
              <ul className="mt-2 space-y-1">
                {(m.asset_ids || []).map((aid: string) => {
                  const a = assets[aid];
                  return (
                    <li key={aid}>
                      <Link
                        href={`/training/library/${aid}`}
                        className="text-xs text-[#3b82f6] hover:underline"
                      >
                        {a?.title || aid}
                        {a?.asset_type ? ` (${a.asset_type})` : ''}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </section>
      </div>
    </Layout>
  );
}
