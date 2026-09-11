'use client';

import { useEffect, useState } from 'react';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import toast from 'react-hot-toast';
import { Users } from 'lucide-react';

export default function TrainingAssignPage() {
  const [depts, setDepts] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [scenarios, setScenarios] = useState<any[]>([]);
  const [quizzes, setQuizzes] = useState<any[]>([]);
  const [deptId, setDeptId] = useState('');
  const [courseIds, setCourseIds] = useState<string[]>([]);
  const [scenarioIds, setScenarioIds] = useState<string[]>([]);
  const [quizIds, setQuizIds] = useState<string[]>([]);
  const [mandatory, setMandatory] = useState(true);
  const [busy, setBusy] = useState(false);
  const [existing, setExisting] = useState<any[]>([]);

  const load = async () => {
    try {
      const [d, c, s, q, a] = await Promise.all([
        api.get('/api/v1/departments/'),
        api.get('/api/v1/training/courses/'),
        api.get('/api/v1/training/scenarios/'),
        api.get('/api/v1/training/quiz-bank/'),
        api.get('/api/v1/training/assignments/'),
      ]);
      setDepts(Array.isArray(d.data) ? d.data : d.data.items || []);
      const cd = c.data;
      setCourses(Array.isArray(cd) ? cd : cd.items || cd.courses || []);
      const sd = s.data;
      setScenarios(Array.isArray(sd) ? sd : sd.items || sd.scenarios || []);
      setQuizzes(q.data.items || q.data || []);
      setExisting(a.data.items || []);
    } catch {
      toast.error('Failed to load assign data');
    }
  };

  useEffect(() => {
    load();
  }, []);

  const toggle = (list: string[], id: string, set: (v: string[]) => void) => {
    set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  };

  const submit = async () => {
    if (!deptId) {
      toast.error('Select department');
      return;
    }
    if (!courseIds.length && !scenarioIds.length && !quizIds.length) {
      toast.error('Select at least one course, scenario, or quiz');
      return;
    }
    setBusy(true);
    try {
      const res = await api.post('/api/v1/training/assignments/bulk/', {
        department_id: deptId,
        course_ids: courseIds,
        scenario_ids: scenarioIds,
        quiz_ids: quizIds,
        mandatory,
      });
      toast.success(`Assigned ${res.data.created} item(s)`);
      setCourseIds([]);
      setScenarioIds([]);
      setQuizIds([]);
      load();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || 'Assign failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout>
      <div className="p-6 max-w-3xl mx-auto space-y-5">
        <div className="flex items-center gap-3">
          <Users className="w-6 h-6 text-[#3b82f6]" />
          <div>
            <h1 className="text-xl font-semibold text-white">Assign training packs</h1>
            <p className="text-sm text-[#94A3B8]">Department → courses / scenarios / quizzes</p>
          </div>
        </div>

        <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-4 space-y-3">
          <label className="block text-xs text-[#94A3B8]">
            Department *
            <select
              value={deptId}
              onChange={(e) => setDeptId(e.target.value)}
              className="mt-1 w-full px-3 py-2 rounded-lg bg-[#0f172a] border border-[#334155] text-white text-sm"
            >
              <option value="">— Select —</option>
              {depts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>

          <label className="flex items-center gap-2 text-xs text-[#E5E7EB]">
            <input type="checkbox" checked={mandatory} onChange={(e) => setMandatory(e.target.checked)} />
            Mandatory
          </label>

          <div>
            <p className="text-xs text-[#94A3B8] mb-1">Courses</p>
            <div className="space-y-1 max-h-40 overflow-y-auto">
              {courses.map((c) => (
                <label key={c.id} className="flex items-center gap-2 text-xs text-[#E5E7EB]">
                  <input
                    type="checkbox"
                    checked={courseIds.includes(c.id)}
                    onChange={() => toggle(courseIds, c.id, setCourseIds)}
                  />
                  {c.title || c.name}
                </label>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs text-[#94A3B8] mb-1">Scenarios</p>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {scenarios.map((s) => (
                <label key={s.id} className="flex items-center gap-2 text-xs text-[#E5E7EB]">
                  <input
                    type="checkbox"
                    checked={scenarioIds.includes(s.id)}
                    onChange={() => toggle(scenarioIds, s.id, setScenarioIds)}
                  />
                  {s.title}
                </label>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs text-[#94A3B8] mb-1">Quizzes</p>
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {quizzes.map((q) => (
                <label key={q.id} className="flex items-center gap-2 text-xs text-[#E5E7EB]">
                  <input
                    type="checkbox"
                    checked={quizIds.includes(q.id)}
                    onChange={() => toggle(quizIds, q.id, setQuizIds)}
                  />
                  {q.title}
                </label>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={submit}
            className="px-4 py-2 rounded-lg bg-[#3b82f6] text-white text-sm disabled:opacity-50"
          >
            {busy ? 'Assigning…' : 'Assign pack'}
          </button>
        </div>

        <div>
          <h2 className="text-sm font-medium text-white mb-2">Recent assignments</h2>
          <ul className="space-y-1 text-xs text-[#94A3B8]">
            {existing.slice(0, 30).map((a) => (
              <li key={a.id} className="border border-[#1F2937] rounded-lg px-3 py-2 bg-[#111827]">
                {a.resource_type || '—'} · {(a.resource_id || a.course_id || '—').toString().slice(0, 8)}… · dept {(a.department_id || '—').toString().slice(0, 8)}
                {a.mandatory ? ' · mandatory' : ''}
              </li>
            ))}
            {!existing.length && <li>No assignments yet</li>}
          </ul>
        </div>
      </div>
    </Layout>
  );
}
