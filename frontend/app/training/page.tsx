'use client';

import { useEffect, useState } from 'react';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import Link from 'next/link';
import {
  LayoutDashboard,
  Shield,
  BookOpen,
  Award,
  Swords,
  ClipboardList,
  Users,
  Sparkles,
} from 'lucide-react';

export default function TrainingDashboardPage() {
  const [s, setS] = useState<any>(null);
  const [recs, setRecs] = useState<any>(null);

  useEffect(() => {
    (async () => {
      try {
        const [a, r] = await Promise.all([
          api.get('/api/v1/training/learner-summary'),
          api.get('/api/v1/training/recommendations'),
        ]);
        setS(a.data);
        setRecs(r.data);
      } catch {
        try {
          const d = await api.get('/api/v1/training/dashboard/me');
          setS(d.data);
        } catch {
          /* ignore */
        }
      }
    })();
  }, []);

  const cards = [
    { k: 'Safety', v: s?.safety_score ?? '—', hint: 'Digital safety score' },
    { k: 'Level', v: s?.level ?? 1, hint: `${s?.xp ?? 0} XP` },
    { k: 'Courses done', v: s?.completed ?? 0, hint: `${s?.enrolled ?? 0} enrolled` },
    { k: 'Certificates', v: s?.certificates ?? 0, hint: `${s?.quiz_attempts ?? 0} quiz attempts` },
  ];

  const links = [
    { href: '/training/assessment', label: 'Safety Check', icon: Shield },
    { href: '/training/courses', label: 'Courses', icon: BookOpen },
    { href: '/training/scenarios', label: 'Scenarios', icon: Swords },
    { href: '/training/quizzes', label: 'Quizzes', icon: ClipboardList },
    { href: '/training/my', label: 'My Learning', icon: Award },
    { href: '/training/assign', label: 'Assign', icon: Users },
    { href: '/training/library', label: 'Library', icon: BookOpen },
  ];

  return (
    <Layout>
      <div className="p-6 max-w-5xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <LayoutDashboard className="w-7 h-7 text-[#3b82f6]" />
          <div>
            <h1 className="text-xl font-semibold text-white">Training & Awareness</h1>
            <p className="text-sm text-[#94A3B8]">
              Educate → Simulate → Assess → Improve
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {cards.map((c) => (
            <div key={c.k} className="rounded-xl border border-[#1F2937] bg-[#111827] p-3">
              <p className="text-[10px] uppercase text-[#64748B]">{c.k}</p>
              <p className="text-xl text-white font-semibold">{c.v}</p>
              <p className="text-[10px] text-[#64748B] mt-0.5">{c.hint}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-2">
          {links.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={href}
              className="px-3 py-1.5 rounded-lg border border-[#334155] text-[#E5E7EB] text-xs inline-flex items-center gap-1.5 hover:border-[#3b82f6]"
            >
              <Icon className="w-3.5 h-3.5 text-[#3b82f6]" />
              {label}
            </Link>
          ))}
        </div>

        {(s?.badges || []).length > 0 && (
          <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-4">
            <p className="text-xs text-[#94A3B8] mb-2 flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5" /> Badges
            </p>
            <div className="flex flex-wrap gap-2">
              {(s.badges || []).map((b: any, i: number) => (
                <span
                  key={i}
                  className="text-[10px] px-2 py-1 rounded-full bg-[#0f172a] border border-[#334155] text-[#E5E7EB]"
                >
                  {typeof b === 'string' ? b : b.name || b.id || 'badge'}
                </span>
              ))}
            </div>
          </div>
        )}

        <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-5 space-y-3">
          <h2 className="text-sm font-semibold text-[#E5E7EB]">Recommended for you</h2>
          {!recs?.suggestions?.length && (
            <p className="text-sm text-[#64748B]">
              Complete the{' '}
              <Link href="/training/assessment" className="text-[#3b82f6]">
                Safety Check
              </Link>{' '}
              for personalized courses.
            </p>
          )}
          {(recs?.suggestions || []).map((x: any, i: number) => (
            <div
              key={i}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-[#0f172a] border border-[#1F2937] px-3 py-2"
            >
              <div>
                <p className="text-sm text-white">{x.course_title || x.domain}</p>
                <p className="text-[11px] text-[#94A3B8]">{x.reason}</p>
              </div>
              {x.course_id ? (
                <Link
                  href={`/training/courses/${x.course_id}`}
                  className="text-xs px-3 py-1.5 rounded-lg bg-[#3b82f6] text-white"
                >
                  Open
                </Link>
              ) : (
                <Link href="/training/courses" className="text-xs text-[#3b82f6]">
                  Browse
                </Link>
              )}
            </div>
          ))}
        </section>

        <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-5">
          <h2 className="text-sm font-semibold text-[#E5E7EB] mb-2">Practice</h2>
          <p className="text-sm text-[#94A3B8] mb-3">
            Hands-on scenarios (TryHackMe-style paths inside the platform).
          </p>
          <Link
            href="/training/scenarios"
            className="inline-flex items-center gap-2 text-sm text-[#3b82f6]"
          >
            <Swords className="w-4 h-4" /> Open scenarios
          </Link>
        </section>
      </div>
    </Layout>
  );
}
