'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Loader2 } from 'lucide-react';

export default function BankQuizTakePage() {
  const { id } = useParams() as { id: string };
  const [quiz, setQuiz] = useState<any>(null);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get(`/api/v1/training/quiz-bank/${id}`);
        setQuiz(res.data);
      } catch {
        toast.error('Quiz not found');
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const submit = async () => {
    const qs = quiz?.questions || [];
    if (Object.keys(answers).length < qs.length) {
      toast.error('Answer all questions');
      return;
    }
    setBusy(true);
    try {
      const res = await api.post(`/api/v1/training/quiz-bank/${id}/grade`, { answers });
      setResult(res.data);
      toast.success(res.data.passed ? 'Passed!' : 'Not passed');
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || 'Grade failed');
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <Layout>
        <div className="p-6 text-[#94A3B8] flex gap-2 items-center">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading…
        </div>
      </Layout>
    );
  }

  if (!quiz) {
    return (
      <Layout>
        <div className="p-6 text-red-400">Quiz not found</div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="p-6 max-w-2xl mx-auto space-y-4">
        <Link href="/training/quizzes" className="text-xs text-[#94A3B8]">
          ← Quizzes
        </Link>
        <h1 className="text-xl font-semibold text-white">{quiz.title}</h1>
        {quiz.description && <p className="text-sm text-[#94A3B8]">{quiz.description}</p>}

        {!result && (
          <>
            {(quiz.questions || []).map((q: any, i: number) => (
              <div key={q.id} className="rounded-xl border border-[#1F2937] bg-[#111827] p-4 space-y-2">
                <p className="text-sm text-[#E5E7EB]">
                  {i + 1}. {q.prompt}
                </p>
                {(q.choices || []).map((c: any) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setAnswers((a) => ({ ...a, [q.id]: c.key }))}
                    className={`block w-full text-left text-xs px-3 py-2 rounded-lg ${
                      answers[q.id] === c.key
                        ? 'bg-[#3b82f6] text-white'
                        : 'bg-[#0f172a] text-[#94A3B8] border border-[#334155]'
                    }`}
                  >
                    {c.label}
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
              {busy ? 'Grading…' : 'Submit'}
            </button>
          </>
        )}

        {result && (
          <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-5 space-y-2">
            <p className="text-2xl font-bold text-white">{result.score}%</p>
            <p className="text-sm text-[#94A3B8]">
              {result.passed ? 'Passed' : 'Failed'} (need {result.pass_percent}%)
              {result.certificate?.code ? ` · Cert ${result.certificate.code}` : ''}
            </p>
            <Link href="/training/my" className="inline-block text-xs text-[#3b82f6] mt-2">
              My Learning
            </Link>
          </div>
        )}
      </div>
    </Layout>
  );
}
