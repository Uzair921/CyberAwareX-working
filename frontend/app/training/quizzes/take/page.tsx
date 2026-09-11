'use client';

import { useState } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import toast from 'react-hot-toast';
import Link from 'next/link';

const DEMO = [
  {
    id: '1',
    text: 'You get an urgent email asking you to reset your password via a link. What should you do first?',
    options: [
      { id: 'a', label: 'Click the link immediately', correct: false },
      { id: 'b', label: 'Verify sender and open the site by typing the official URL', correct: true },
      { id: 'c', label: 'Forward to all colleagues', correct: false },
    ],
  },
  {
    id: '2',
    text: 'Is it safe to reuse the same password on email and banking?',
    options: [
      { id: 'a', label: 'Yes, easier to remember', correct: false },
      { id: 'b', label: 'No — use unique passwords / a manager', correct: true },
    ],
  },
  {
    id: '3',
    text: 'Public Wi‑Fi + login to payroll portal without VPN?',
    options: [
      { id: 'a', label: 'Usually fine', correct: false },
      { id: 'b', label: 'Risky — avoid or use VPN/company secure channel', correct: true },
    ],
  },
];

export default function TakeQuizPage() {
  const sp = useSearchParams();
  const router = useRouter();
  const courseId = sp.get('course_id') || '';
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (Object.keys(answers).length < DEMO.length) {
      toast.error('Answer all questions');
      return;
    }
    const detailed = DEMO.map((q) => {
      const opt = q.options.find((o) => o.id === answers[q.id]);
      return { question_id: q.id, answer: answers[q.id], correct: !!opt?.correct };
    });
    const ok = detailed.filter((d) => d.correct).length;
    const score = Math.round((100 * ok) / DEMO.length);
    setBusy(true);
    try {
      const res = await api.post('/api/v1/training/quizzes/submit', {
        course_id: courseId || undefined,
        score,
        pass_percent: 70,
        answers: detailed,
      });
      setResult(res.data);
      toast.success(res.data.passed ? 'Passed!' : 'Not passed — retry');
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || 'Submit failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout>
      <div className="p-6 max-w-2xl mx-auto space-y-5">
        <h1 className="text-xl font-semibold text-white">Awareness quiz</h1>
        {courseId && (
          <p className="text-xs text-[#94A3B8]">Linked course: {courseId}</p>
        )}

        {!result && (
          <>
            {DEMO.map((q, i) => (
              <div key={q.id} className="rounded-xl border border-[#1F2937] bg-[#111827] p-4 space-y-2">
                <p className="text-sm text-[#E5E7EB]">
                  {i + 1}. {q.text}
                </p>
                {q.options.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setAnswers((a) => ({ ...a, [q.id]: o.id }))}
                    className={`block w-full text-left text-xs px-3 py-2 rounded-lg ${
                      answers[q.id] === o.id
                        ? 'bg-[#3b82f6] text-white'
                        : 'bg-[#0f172a] text-[#94A3B8] border border-[#334155]'
                    }`}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            ))}
            <button
              type="button"
              disabled={busy}
              onClick={submit}
              className="px-4 py-2 rounded-lg bg-[#3b82f6] text-white text-sm disabled:opacity-50"
            >
              {busy ? 'Submitting…' : 'Submit quiz'}
            </button>
          </>
        )}

        {result && (
          <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-5 space-y-2">
            <p className="text-2xl text-white font-bold">{result.score}%</p>
            <p className="text-sm text-[#94A3B8]">
              {result.passed ? 'Passed' : 'Failed'} 
              {result.certificate?.code ? ` · Cert ${result.certificate.code}` : ''}
            </p>
            <div className="flex gap-2 pt-2">
              <Link href="/training/my" className="text-xs px-3 py-1.5 rounded-lg bg-[#3b82f6] text-white">
                My Learning
              </Link>
              <button
                type="button"
                className="text-xs px-3 py-1.5 rounded-lg border border-[#334155] text-[#E5E7EB]"
                onClick={() => {
                  setResult(null);
                  setAnswers({});
                }}
              >
                Retry
              </button>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
