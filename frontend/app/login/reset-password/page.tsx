'use client';

import { useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import axios from 'axios';
import { Shield, ArrowLeft, Loader2, Lock } from 'lucide-react';
import toast from 'react-hot-toast';

const API_URL =
  (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '') ||
  (typeof window !== 'undefined'
    ? `${window.location.protocol}//${window.location.hostname}:8000`
    : 'http://127.0.0.1:8000');

function ResetForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get('token') || '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      toast.error('Missing reset token');
      return;
    }
    if (password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    if (password !== confirm) {
      toast.error('Passwords do not match');
      return;
    }
    setLoading(true);
    try {
      await axios.post(
        `${API_URL}/api/v1/auth/reset-password`,
        { token, new_password: password },
        { headers: { 'Content-Type': 'application/json' } }
      );
      toast.success('Password updated — sign in');
      router.push('/login');
    } catch (err: any) {
      const d = err?.response?.data?.detail;
      toast.error(typeof d === 'string' ? d : 'Reset failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#1e293b] rounded-2xl border border-[#334155] p-8 shadow-xl space-y-4">
      <Link href="/login" className="inline-flex items-center gap-1 text-xs text-[#94a3b8] hover:text-white">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to sign in
      </Link>
      {!token ? (
        <p className="text-sm text-red-400">Invalid link — request a new reset from login.</p>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-xs text-[#94a3b8]">Choose a new password (min 8 characters).</p>
          <label className="block text-sm text-[#94a3b8]">
            New password
            <div className="relative mt-2">
              <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748b]" />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-[#0f172a] border border-[#334155] rounded-lg text-white text-sm"
                required
              />
            </div>
          </label>
          <label className="block text-sm text-[#94a3b8]">
            Confirm password
            <div className="relative mt-2">
              <Lock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748b]" />
              <input
                type="password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className="w-full pl-10 pr-4 py-3 bg-[#0f172a] border border-[#334155] rounded-lg text-white text-sm"
                required
              />
            </div>
          </label>
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-lg bg-[#3b82f6] text-white text-sm font-medium disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            Update password
          </button>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0f172a] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Shield className="w-12 h-12 text-[#3b82f6] mx-auto mb-3" />
          <h1 className="text-3xl font-bold text-white">Defend Core One</h1>
          <p className="text-[#64748b] text-sm">Set a new password</p>
        </div>
        <Suspense fallback={<p className="text-center text-[#94a3b8] text-sm">Loading…</p>}>
          <ResetForm />
        </Suspense>
      </div>
    </div>
  );
}
