'use client';

import { useEffect, useState } from 'react';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { ClipboardList } from 'lucide-react';

export default function QuizzesPage() {
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/api/v1/training/quiz-bank/');
        setItems(res.data.items || []);
      } catch {
        toast.error('Failed to load quizzes');
      }
    })();
  }, []);

  return (
    <Layout>
      <div className="p-6 max-w-3xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <ClipboardList className="w-6 h-6 text-[#3b82f6]" />
          <div>
            <h1 className="text-xl font-semibold text-white">Quizzes</h1>
            <p className="text-sm text-[#94A3B8]">From quiz bank · pass to complete linked course</p>
          </div>
          <Link
            href="/training/quizzes/create"
            className="px-3 py-1.5 text-xs rounded-lg bg-[#3b82f6] text-white h-fit"
          >
            Create quiz
          </Link>
        </div>
        <Link href="/training/quizzes/create" className="text-xs text-[#3b82f6]">
          Demo quiz (no bank)
        </Link>
        <ul className="space-y-2">
          {items.map((q) => (
            <li key={q.id} className="rounded-xl border border-[#1F2937] bg-[#111827] p-4 flex justify-between gap-3">
              <div>
                <p className="text-white text-sm font-medium">{q.title}</p>
                <p className="text-[11px] text-[#94A3B8]">
                  {q.question_count} questions · pass {q.pass_percent}%
                </p>
              </div>
              <Link
                href={`/training/quizzes/bank/${q.id}`}
                className="px-3 py-1.5 text-xs rounded-lg bg-[#3b82f6] text-white h-fit"
              >
                Take
              </Link>
            </li>
          ))}
          {!items.length && <p className="text-sm text-[#64748B]">No quizzes yet — seed via API.</p>}
        </ul>
      </div>
    </Layout>
  );
}
