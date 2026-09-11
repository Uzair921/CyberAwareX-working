'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import { ArrowLeft, Loader2, Shield } from 'lucide-react';
import toast from 'react-hot-toast';

export default function ScenarioPlayPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [nextCourse, setNextCourse] = useState<any>(null);
  const [scenario, setScenario] = useState<any>(null);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [stepId, setStepId] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [maxScore, setMaxScore] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [finished, setFinished] = useState(false);
  const [status, setStatus] = useState('');
  const [xp, setXp] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const step = scenario?.steps?.find((s: any) => s.id === stepId);

  const start = async () => {
    setBusy(true);
    try {
      const res = await api.post(`/api/v1/training/scenarios/${id}/start`);
      setAttemptId(res.data.attempt_id);
      setScenario(res.data.scenario);
      setStepId(res.data.current_step_id);
      setScore(res.data.score);
      setMaxScore(res.data.max_score);
      setFinished(false);
      setFeedback('');
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || 'Start failed');
    } finally {
      setBusy(false);
      setLoading(false);
    }
  };

  useEffect(() => {
    if (id) start();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  
    api.get(`/api/v1/training/scenarios/${id}/next-course`)
      .then((r) => setNextCourse(r.data?.next_course))
      .catch(() => {});
  }, [id]);

  const answer = async (choiceId: string) => {
    if (!attemptId || !stepId) return;
    setBusy(true);
    try {
      const res = await api.post(`/api/v1/training/scenarios/${id}/answer`, {
        attempt_id: attemptId,
        step_id: stepId,
        choice_id: choiceId,
      });
      setFeedback(res.data.feedback);
      setScore(res.data.score);
      setMaxScore(res.data.max_score);
      if (res.data.finished) {
        setFinished(true);
        setStatus(res.data.status);
        setXp(res.data.xp_earned);
        toast.success(res.data.status === 'passed' ? 'Scenario passed!' : 'Scenario finished');
      } else if (res.data.next_step_id) {
        setTimeout(() => {
          setStepId(res.data.next_step_id);
          setFeedback('');
        }, 900);
      }
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || 'Answer failed');
    } finally {
      setBusy(false);
    }
  };

  const ev = step?.evidence || {};

  return (
    <Layout>
      <div className="p-6 max-w-4xl mx-auto space-y-4">
        <button
          type="button"
          onClick={() => router.push('/training/scenarios')}
          className="inline-flex items-center gap-2 text-sm text-[#94A3B8] hover:text-white"
        >
          <ArrowLeft className="w-4 h-4" /> Scenarios
        </button>

        {loading && (
          <p className="text-[#94A3B8] flex gap-2 items-center">
            <Loader2 className="w-4 h-4 animate-spin" /> Starting lab…
          </p>
        )}

        {scenario && (
          <>
            <div className="flex justify-between items-start gap-3">
              <div>
                <h1 className="text-xl font-bold text-white">{scenario.title}</h1>
                <p className="text-xs text-[#64748B]">
                  Score {score}/{maxScore}
                </p>
              </div>
              <Shield className="w-5 h-5 text-[#3b82f6]" />
            </div>

            {finished ? (
              <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-6 space-y-2">
                <p className="text-lg text-white font-semibold capitalize">{status}</p>
                <p className="text-sm text-[#94A3B8]">
                  Final score {score}/{maxScore} · XP +{xp}
                </p>
                <button
                  type="button"
                  onClick={start}
                  className="mt-3 px-4 py-2 rounded-lg bg-[#3b82f6] text-white text-sm"
                >
                  Retry
                </button>
              </div>
            ) : step ? (
              <div className="grid md:grid-cols-2 gap-4">
                <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-4 space-y-3">
                  <h2 className="text-sm font-semibold text-white">{step.title}</h2>
                  <p className="text-sm text-[#CBD5E1] whitespace-pre-wrap">{step.body_md}</p>

                  {ev.from_email && (
                    <div className="rounded-lg bg-[#0b1220] border border-[#1e293b] p-3 text-xs font-mono text-[#94A3B8] space-y-1">
                      <p><span className="text-[#64748B]">From:</span> {ev.from_display} &lt;{ev.from_email}&gt;</p>
                      <p><span className="text-[#64748B]">To:</span> {ev.to}</p>
                      <p><span className="text-[#64748B]">Subject:</span> {ev.subject}</p>
                      <pre className="mt-2 whitespace-pre-wrap text-[#CBD5E1]">{ev.body}</pre>
                      {ev.headers && (
                        <pre className="mt-2 pt-2 border-t border-[#1e293b] text-[10px] text-[#64748B] whitespace-pre-wrap">
                          {ev.headers}
                        </pre>
                      )}
                    </div>
                  )}
                  {ev.observed_domain && (
                    <p className="text-xs text-[#94A3B8]">
                      Observed domain: <code className="text-amber-400">{ev.observed_domain}</code> · expected{' '}
                      <code>{ev.expected}</code>
                    </p>
                  )}
                </section>

                <section className="rounded-xl border border-[#1F2937] bg-[#111827] p-4 space-y-2">
                  <h3 className="text-xs font-semibold text-[#94A3B8] uppercase">Your action</h3>
                  {(step.choices || []).map((c: any) => (
                    <button
                      key={c.id}
                      type="button"
                      disabled={busy || !!feedback}
                      onClick={() => answer(c.id)}
                      className="w-full text-left px-3 py-2 rounded-lg border border-[#334155] text-sm text-white hover:border-[#3b82f6] disabled:opacity-50"
                    >
                      {c.label}
                    </button>
                  ))}
                  {feedback && (
                    <p className="text-sm text-[#93c5fd] mt-3 border-t border-[#1F2937] pt-3">{feedback}</p>
                  )}
                </section>
              </div>
            ) : null}
          </>
        )}
      </div>
    
      {nextCourse?.id && (
        <div className="mx-6 mb-6 rounded-xl border border-[#1F2937] bg-[#111827] p-4 max-w-2xl">
          <p className="text-sm text-white font-medium">Continue learning</p>
          <p className="text-xs text-[#94A3B8] mb-2">{nextCourse.reason}</p>
          <a href={`/training/courses/${nextCourse.id}`} className="text-xs px-3 py-1.5 rounded-lg bg-[#3b82f6] text-white inline-block">
            Open course
          </a>
        </div>
      )}
    </Layout>
  );
}
