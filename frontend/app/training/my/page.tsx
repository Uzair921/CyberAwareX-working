'use client';

import { useEffect, useState } from 'react';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { GraduationCap, Loader2, Award } from 'lucide-react';

type Enroll = {
  id: string;
  course_id: string;
  status: string;
  progress_percent: number;
  score?: number | null;
  completed_at?: string | null;
  title?: string;
};

export default function MyLearningPage() {
  const [items, setItems] = useState<Enroll[]>([]);
  const [certs, setCerts] = useState<any[]>([]);
  const [dash, setDash] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [courseMap, setCourseMap] = useState<Record<string, string>>({});

  const load = async () => {
    setLoading(true);
    try {
      const [e, c, d, courses] = await Promise.all([
        api.get('/api/v1/training/my/enrollments'),
        api.get('/api/v1/training/my/certificates'),
        api.get('/api/v1/training/dashboard/me'),
        api.get('/api/v1/training/courses/').catch(() => ({ data: [] })),
      ]);
      setItems(e.data.enrollments || []);
      setCerts(c.data.certificates || []);
      setDash(d.data);
      const list = Array.isArray(courses.data)
        ? courses.data
        : courses.data.courses || courses.data.items || [];
      const map: Record<string, string> = {};
      list.forEach((x: any) => {
        if (x.id) map[x.id] = x.title || x.name || x.id;
      });
      setCourseMap(map);
    } catch {
      toast.error('Failed to load learning data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const downloadCert = async (id: string, code: string) => {
    try {
      const res = await api.get(`/api/v1/training/certificates/${id}/pdf`, { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = `certificate-${code || id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('PDF download failed');
    }
  };

  const mark = async (id: string, progress: number, status?: string) => {
    try {
      const res = await api.patch(`/api/v1/training/enrollments/${id}`, {
        progress_percent: progress,
        status: status || (progress >= 100 ? 'completed' : 'in_progress'),
        score: progress >= 100 ? 90 : undefined,
      });
      if (res.data?.certificate?.code) {
        toast.success(`Certificate issued: ${res.data.certificate.code}`);
      } else {
        toast.success('Progress updated');
      }
      load();
    } catch (err: any) {
      toast.error(err?.response?.data?.detail || 'Update failed');
    }
  };

  return (
    <Layout>
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <GraduationCap className="w-7 h-7 text-[#3b82f6]" />
            <div>
              <h1 className="text-xl font-semibold text-white">My Learning</h1>
              <p className="text-sm text-[#94A3B8]">Enrollments, progress, certificates</p>
            </div>
          </div>
          <Link
            href="/training/assessment"
            className="text-xs px-3 py-1.5 rounded-lg border border-[#334155] text-[#E5E7EB]"
          >
            Safety Check
          </Link>
        </div>

        {dash && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              ['Enrolled', dash.enrolled],
              ['In progress', dash.in_progress],
              ['Completed', dash.completed],
              ['Safety score', dash.safety_score ?? '—'],
            ].map(([k, v]) => (
              <div key={String(k)} className="rounded-xl border border-[#1F2937] bg-[#111827] p-3">
                <p className="text-[10px] uppercase text-[#64748B]">{k}</p>
                <p className="text-xl text-white font-semibold">{v}</p>
              </div>
            ))}
          </div>
        )}

        {loading && (
          <div className="flex items-center gap-2 text-[#94A3B8]">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading…
          </div>
        )}

        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-[#E5E7EB]">Courses</h2>
          {!loading && !items.length && (
            <p className="text-sm text-[#64748B]">
              No enrollments yet.{' '}
              <Link href="/training/courses" className="text-[#3b82f6]">
                Browse courses
              </Link>
            </p>
          )}
          {items.map((c) => (
            <li
              key={c.id}
              className="list-none rounded-xl border border-[#1F2937] bg-[#111827] p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <Link
                  href={`/training/courses/${c.course_id}`}
                  className="text-white font-medium hover:text-[#3b82f6]"
                >
                  {courseMap[c.course_id] || c.title || c.course_id}
                </Link>
                <p className="text-[11px] text-[#94A3B8] mt-0.5">
                  {c.status} · {c.progress_percent}%
                  {c.score != null ? ` · score ${c.score}` : ''}
                </p>
              </div>
              <div className="flex gap-2">
                {c.progress_percent < 100 && (
                  <>
                    <button
                      type="button"
                      onClick={() => mark(c.id, Math.min(100, Math.max(c.progress_percent, 40)), 'in_progress')}
                      className="px-3 py-1.5 text-xs rounded-lg border border-[#334155] text-[#E5E7EB]"
                    >
                      Continue 40%+
                    </button>
                    <button
                      type="button"
                      onClick={() => mark(c.id, 100, 'completed')}
                      className="px-3 py-1.5 text-xs rounded-lg bg-[#3b82f6] text-white"
                    >
                      Mark complete
                    </button>
                  </>
                )}
                {c.progress_percent >= 100 && (
                  <span className="text-xs text-emerald-400">Completed</span>
                )}
              </div>
            </li>
          ))}
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-[#E5E7EB] flex items-center gap-2">
            <Award className="w-4 h-4 text-[#f59e0b]" /> Certificates
          </h2>
          {!certs.length && <p className="text-sm text-[#64748B]">No certificates yet.</p>}
          {certs.map((c) => (
            <div
              key={c.id}
              className="rounded-xl border border-[#1F2937] bg-[#111827] p-4 flex justify-between gap-3 items-center"
            >
              <div>
                <p className="text-white text-sm font-medium">{c.title}</p>
                <p className="text-[11px] text-[#94A3B8]">
                  Code: {c.code} · Score: {c.score}
                  {c.issued_at ? ` · ${String(c.issued_at).slice(0, 10)}` : ''}
                </p>
              </div>
              <button
                type="button"
                onClick={() => downloadCert(c.id, c.code)}
                className="px-3 py-1.5 text-xs rounded-lg bg-[#3b82f6] text-white shrink-0"
              >
                Download PDF
              </button>
            </div>
          ))}
        </section>
      </div>
    </Layout>
  );
}
