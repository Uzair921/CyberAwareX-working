'use client';

import { useEffect, useState } from 'react';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import toast from 'react-hot-toast';
import { Shield, Loader2 } from 'lucide-react';
import Link from 'next/link';

type Q = { id: string; domain: string; text: string };

export default function SafetyAssessmentPage() {
  const [questions, setQuestions] = useState<Q[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/api/v1/training/safety-questions');
        setQuestions(res.data.questions || []);
      } catch {
        toast.error('Failed to load questions');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const submit = async () => {
    if (Object.keys(answers).length < questions.length) {
      toast.error('Please answer all questions');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        answers: questions.map((q) => ({ id: q.id, answer: answers[q.id] })),
      };
      const res = await api.post('/api/v1/training/safety-assessment', payload);
      setResult(res.data);
      toast.success('Assessment complete');
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || 'Submit failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Layout>
      <div className="p-6 max-w-3xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <Shield className="w-7 h-7 text-[#3b82f6]" />
          <div>
            <h1 className="text-xl font-semibold text-white">Digital Safety Assessment</h1>
            <p className="text-sm text-[#94A3B8]">Quick baseline of your cyber safety habits</p>
          </div>
        </div>

        {loading && (
          <div className="flex items-center gap-2 text-[#94A3B8]">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading…
          </div>
        )}

        {!loading && !result && (
          <div className="space-y-4">
            {questions.map((q, i) => (
              <div key={q.id} className="rounded-xl border border-[#1F2937] bg-[#111827] p-4">
                <p className="text-xs text-[#64748B] mb-1">
                  {i + 1}. {q.domain}
                </p>
                <p className="text-sm text-[#E5E7EB] mb-3">{q.text}</p>
                <div className="flex gap-2">
                  {['yes', 'no'].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => setAnswers((a) => ({ ...a, [q.id]: v }))}
                      className={`px-4 py-1.5 rounded-lg text-xs capitalize ${
                        answers[q.id] === v
                          ? 'bg-[#3b82f6] text-white'
                          : 'bg-[#1f2937] text-[#94A3B8] border border-[#334155]'
                      }`}
                    >
                      {v}
                    </button>
                  ))}
                </div>
              </div>
            ))}
            <button
              type="button"
              disabled={submitting}
              onClick={submit}
              className="px-5 py-2.5 rounded-lg bg-[#3b82f6] text-white text-sm disabled:opacity-50"
            >
              {submitting ? 'Scoring…' : 'Submit assessment'}
            </button>
          </div>
        )}

        {result && (
          <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-6 space-y-4">
            <p className="text-3xl font-bold text-white">
              {result.overall_score}
              <span className="text-base text-[#94A3B8] font-normal"> / 100</span>
            </p>
            <p className="text-sm text-[#94A3B8]">{result.message}</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {Object.entries(result.domain_scores || {}).map(([k, v]) => (
                <div key={k} className="rounded-lg bg-[#0f172a] border border-[#1F2937] p-3">
                  <p className="text-[10px] uppercase text-[#64748B]">{k}</p>
                  <p className="text-lg text-white font-semibold">{String(v)}%</p>
                </div>
              ))}
            </div>
            <div className="flex gap-3">
              <Link
                href="/training/my"
                className="px-4 py-2 rounded-lg bg-[#3b82f6] text-white text-sm"
              >
                My Learning
              </Link>
              <Link
                href="/training/courses"
                className="px-4 py-2 rounded-lg border border-[#334155] text-[#E5E7EB] text-sm"
              >
                Browse courses
              </Link>
            </div>
          </div>
        )}
      </div>
    </Layout>
  );
}
