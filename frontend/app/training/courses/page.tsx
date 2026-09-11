'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import toast from 'react-hot-toast';

export default function TrainingCoursesPage() {
  const [items, setItems] = useState<any[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [level, setLevel] = useState('beginner');
  const [category, setCategory] = useState('awareness');
  const [mandatory, setMandatory] = useState(false);
  const [passPercent, setPassPercent] = useState(70);
  // modules: { title, asset_ids: string[] }
  const [modules, setModules] = useState<{ title: string; asset_ids: string[] }[]>([
    { title: 'Module 1 — Introduction', asset_ids: [] },
  ]);

  const load = () => {
    api.get('/api/v1/training/courses/').then((r) => setItems(r.data.items || []));
    api.get('/api/v1/training/assets/').then((r) => setAssets(r.data.items || []));
  };
  useEffect(() => {
    load();
  }, []);

  const toggleAsset = (mi: number, id: string) => {
    setModules((prev) =>
      prev.map((m, i) => {
        if (i !== mi) return m;
        const has = m.asset_ids.includes(id);
        return {
          ...m,
          asset_ids: has ? m.asset_ids.filter((x) => x !== id) : [...m.asset_ids, id],
        };
      })
    );
  };

  const create = async () => {
    if (!title.trim()) return toast.error('Title required');
    try {
      await api.post('/api/v1/training/courses/', {
        title,
        description,
        level,
        category,
        is_mandatory: mandatory,
        pass_percent: passPercent,
        personas: ['employee', 'general'],
        modules: modules.map((m) => ({
          title: m.title,
          asset_ids: m.asset_ids,
        })),
      });
      toast.success('Course created');
      setTitle('');
      setDescription('');
      setModules([{ title: 'Module 1 — Introduction', asset_ids: [] }]);
      load();
    } catch (e: any) {
      toast.error(e?.response?.data?.detail || 'Failed');
    }
  };

  return (
    <Layout>
      <div className="p-6 space-y-6 max-w-5xl">
        <div>
          <h1 className="text-2xl font-bold text-white">Courses</h1>
          <p className="text-sm text-[#94A3B8]">Build courses from library assets — multiple modules</p>
        </div>

        <div className="rounded-xl border border-[#1F2937] bg-[#111827] p-4 space-y-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Course title e.g. Phishing Awareness 101"
            className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white"
          />
          <textarea
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
            placeholder="Course description, objectives, audience…"
            className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white"
          />
          <div className="flex flex-wrap gap-2">
            <select value={level} onChange={(e) => setLevel(e.target.value)} className="bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white">
              {['beginner', 'intermediate', 'advanced'].map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
            <input
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              placeholder="Category"
              className="bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white"
            />
            <label className="flex items-center gap-2 text-xs text-[#E5E7EB] px-2">
              <input type="checkbox" checked={mandatory} onChange={(e) => setMandatory(e.target.checked)} />
              Mandatory
            </label>
            <label className="flex items-center gap-2 text-xs text-[#94A3B8]">
              Pass %
              <input
                type="number"
                value={passPercent}
                onChange={(e) => setPassPercent(Number(e.target.value))}
                className="w-16 bg-[#0f172a] border border-[#334155] rounded px-2 py-1 text-white"
              />
            </label>
          </div>

          {modules.map((m, mi) => (
            <div key={mi} className="border border-[#334155] rounded-lg p-3 space-y-2">
              <input
                value={m.title}
                onChange={(e) =>
                  setModules((prev) => prev.map((x, i) => (i === mi ? { ...x, title: e.target.value } : x)))
                }
                className="w-full bg-[#0f172a] border border-[#334155] rounded-lg px-3 py-2 text-sm text-white"
              />
              <p className="text-[11px] text-[#94A3B8]">Attach library items:</p>
              <div className="max-h-36 overflow-y-auto space-y-1">
                {assets.map((a) => (
                  <label key={a.id} className="flex items-center gap-2 text-xs text-[#E5E7EB]">
                    <input
                      type="checkbox"
                      checked={m.asset_ids.includes(a.id)}
                      onChange={() => toggleAsset(mi, a.id)}
                    />
                    <span className="truncate">
                      {a.title} <span className="text-[#64748B]">({a.asset_type})</span>
                    </span>
                  </label>
                ))}
                {!assets.length && <p className="text-[#64748B]">Add content in Library first</p>}
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={() =>
              setModules((p) => [...p, { title: `Module ${p.length + 1}`, asset_ids: [] }])
            }
            className="text-xs text-[#3b82f6]"
          >
            + Add module
          </button>

          <button type="button" onClick={create} className="px-4 py-2 rounded-lg bg-[#3b82f6] text-white text-sm">
            Create course
          </button>
        </div>

        <ul className="space-y-2">
          {items.map((c) => (
            <li key={c.id} className="rounded-lg border border-[#1F2937] bg-[#111827] p-3 hover:border-[#3b82f6]">
              <Link href={`/training/courses/${c.id}`} className="block">
              <p className="text-sm text-white font-medium hover:text-[#3b82f6]">{c.title}</p>
              <p className="text-[11px] text-[#94A3B8]">
                {c.level} · {c.modules?.length || 0} modules · pass {c.pass_percent}%
                {c.is_mandatory ? ' · mandatory' : ''}
              </p>
              {c.description && <p className="text-xs text-[#64748B] mt-1 line-clamp-2">{c.description}</p>}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </Layout>
  );
}
