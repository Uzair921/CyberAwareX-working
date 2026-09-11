'use client';

import { useEffect, useState } from 'react';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { useRouter } from 'next/navigation';
import { ClipboardList, Plus, Trash2 } from 'lucide-react';

type Choice = { key: string; label: string };
type Q = { prompt: string; choices: Choice[]; correct_key: string };

const emptyQ = (): Q => ({
  prompt: '',
  choices: [
    { key: 'a', label: '' },
    { key: 'b', label: '' },
    { key: 'c', label: '' },
  ],
  correct_key: 'a',
});

export default function CreateQuizPage() {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [courseId, setCourseId] = useState('');
  const [passPercent, setPassPercent] = useState(70);
  const [questions, setQuestions] = useState<Q[]>([emptyQ()]);
  const [courses, setCourses] = useState<any[]>([]);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api
      .get('/api/v1/training/courses/')
      .then((r) => {
        const d = r.data;
        setCourses(Array.isArray(d) ? d : d.items || d.courses || []);
      })
      .catch(() => {});
  }, []);

  const setQ = (i: number, patch: Partial<Q>) => {
    setQuestions((prev) => prev.map((q, idx) => (idx === i ? { ...q, ...patch } : q)));
  };

  const setChoice = (qi: number, ci: number, label: string) => {
    setQuestions((prev) =>
      prev.map((q, idx) => {
        if (idx !== qi) return q;
        const choices = q.choices.map((c, j) => (j === ci ? { ...c, label } : c));
        return { ...q, choices };
      })
    );
  };

  const submit = async () => {
    if (!title.trim()) {
      toast.error('Title required');
      return;
    }
    for (const q of questions) {
      if (!q.prompt.trim() || q.choices.some((c) => !c.label.trim())) {
        toast.error('Fill all questions and choices');
        return;
      }
    }
    setBusy(true);
    try {
      const res = await api.post('/api/v1/training/quiz-bank/', {
        title: title.trim(),
        course_id: courseId || undefined,
        pass_percent: passPercent,
        questions: questions.map((q) => ({
          prompt: q.prompt.trim(),
          choices: q.choices.map((c) => ({ key: c.key, label: c.label.trim() })),
          correct_key: q.correct_key,
        })),
      });
      toast.success('Quiz created');
      router.push(`/training/quizzes/bank/${res.data.id}`);
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || 'Create failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout>
      <div className="p-6 max-w-2xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <ClipboardList className="w-6 h-6 text-[#3b82f6]" />
          <div>
            <h1 className="text-xl font-semibold text-white">Create quiz</h1>
            <p className="text-sm text-[#94A3B8]">Admin quiz builder → quiz bank</p>
          </div>
        </div>

        <Link href="/training/quizzes" className="text-xs text-[#94A3B8]">
          ← Quizzes
        </Link>

        <div className="space-y-3 rounded-xl border border-[#1F2937] bg-[#111827] p-4">
          <label className="block text-xs text-[#94A3B8]">
            Title *
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-lg bg-[#0f172a] border border-[#334155] text-white text-sm"
              placeholder="Phishing Basics Quiz"
            />
          </label>

          <label className="block text-xs text-[#94A3B8]">
            Linked course (optional — pass completes enrollment)
            <select
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-lg bg-[#0f172a] border border-[#334155] text-white text-sm"
            >
              <option value="">— None —</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title || c.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block text-xs text-[#94A3B8]">
            Pass %
            <input
              type="number"
              min={1}
              max={100}
              value={passPercent}
              onChange={(e) => setPassPercent(Number(e.target.value) || 70)}
              className="mt-1 w-24 px-3 py-2 rounded-lg bg-[#0f172a] border border-[#334155] text-white text-sm"
            />
          </label>
        </div>

        {questions.map((q, qi) => (
          <div key={qi} className="rounded-xl border border-[#1F2937] bg-[#111827] p-4 space-y-2">
            <div className="flex justify-between items-center">
              <p className="text-xs text-[#64748B]">Question {qi + 1}</p>
              {questions.length > 1 && (
                <button
                  type="button"
                  onClick={() => setQuestions((p) => p.filter((_, i) => i !== qi))}
                  className="text-[#f87171] text-xs inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" /> Remove
                </button>
              )}
            </div>
            <textarea
              value={q.prompt}
              onChange={(e) => setQ(qi, { prompt: e.target.value })}
              rows={2}
              className="w-full px-3 py-2 rounded-lg bg-[#0f172a] border border-[#334155] text-white text-sm"
              placeholder="Question text"
            />
            {q.choices.map((c, ci) => (
              <div key={c.key} className="flex items-center gap-2">
                <input
                  type="radio"
                  name={`correct-${qi}`}
                  checked={q.correct_key === c.key}
                  onChange={() => setQ(qi, { correct_key: c.key })}
                  title="Mark correct"
                />
                <span className="text-[10px] text-[#64748B] w-4">{c.key}</span>
                <input
                  value={c.label}
                  onChange={(e) => setChoice(qi, ci, e.target.value)}
                  className="flex-1 px-3 py-1.5 rounded-lg bg-[#0f172a] border border-[#334155] text-white text-xs"
                  placeholder={`Choice ${c.key}`}
                />
              </div>
            ))}
            <p className="text-[10px] text-[#64748B]">Radio = correct answer</p>
          </div>
        ))}

        <button
          type="button"
          onClick={() => setQuestions((p) => [...p, emptyQ()])}
          className="text-xs text-[#3b82f6] inline-flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" /> Add question
        </button>

        <button
          type="button"
          disabled={busy}
          onClick={submit}
          className="block px-4 py-2 rounded-lg bg-[#3b82f6] text-white text-sm disabled:opacity-50"
        >
          {busy ? 'Saving…' : 'Create quiz'}
        </button>
      </div>
    </Layout>
  );
}
