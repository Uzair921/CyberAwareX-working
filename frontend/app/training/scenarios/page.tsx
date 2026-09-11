'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import { Swords, Loader2 } from 'lucide-react';

export default function ScenariosPage() {
  const [items, setItems] = useState<any[]>([]);
  const [profile, setProfile] = useState<any>(null);
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [s, p] = await Promise.all([
          api.get('/api/v1/training/scenarios/'),
          api.get('/api/v1/training/scenarios/user/profile').catch(() => ({ data: null })),
        ]);
        setItems(s.data.scenarios || []);
        setProfile(p.data);
      } catch (e: any) {
        setErr(e?.response?.data?.detail || e.message || 'Failed');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <Layout>
      <div className="p-6 max-w-4xl mx-auto space-y-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-white flex items-center gap-2">
              <Swords className="w-6 h-6 text-[#3b82f6]" /> Scenarios
            </h1>
            <p className="text-sm text-[#94A3B8] mt-1">
              Hands-on drills — analyze evidence, choose actions, earn XP
            </p>
          </div>
          {profile && (
            <div className="text-right text-xs text-[#94A3B8]">
              <p className="text-white font-semibold">Level {profile.level}</p>
              <p>{profile.total_xp} XP</p>
              <p>{(profile.badges || []).join(', ') || 'No badges yet'}</p>
            </div>
          )}
        </div>

        {loading && (
          <p className="text-[#94A3B8] flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading…
          </p>
        )}
        {err && <p className="text-red-400 text-sm">{err}</p>}

        <ul className="space-y-3">
          {items.map((s) => (
            <li key={s.id}>
              <Link
                href={`/training/scenarios/${s.id}`}
                className="block rounded-xl border border-[#1F2937] bg-[#111827] p-4 hover:border-[#3b82f6]"
              >
                <p className="text-white font-medium">{s.title}</p>
                <p className="text-[11px] text-[#64748B] mt-1">
                  {s.difficulty} · ~{s.estimated_min} min · {s.success_xp} XP
                  {(s.tags || []).length ? ` · ${s.tags.join(', ')}` : ''}
                </p>
              </Link>
            </li>
          ))}
        </ul>
        {!loading && !items.length && !err && (
          <p className="text-[#64748B] text-sm">No scenarios published yet.</p>
        )}
      </div>
    </Layout>
  );
}
