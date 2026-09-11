'use client';

import { useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { Shield, ArrowLeft, Loader2, Mail } from 'lucide-react';
import toast from 'react-hot-toast';

const API_URL =
  (process.env.NEXT_PUBLIC_API_URL || '').replace(/\/$/, '') ||
  (typeof window !== 'undefined'
    ? `${window.location.protocol}//${window.location.hostname}:8000`
    : 'http://127.0.0.1:8000');

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      toast.error('Enter your email');
      return;
    }
    setLoading(true);
    try {
      await axios.post(
        `${API_URL}/api/v1/auth/forgot-password`,
        { email: email.trim() },
        { headers: { 'Content-Type': 'application/json' } }
      );
      setSent(true);
      toast.success('If that account exists, reset instructions were sent');
    } catch (err: any) {
      if (!err?.response) {
        toast.error('Network error — try again');
      } else {
        setSent(true);
        toast.success('If that account exists, reset instructions were sent');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0f172a] via-[#1e293b] to-[#0f172a] flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <Shield className="w-12 h-12 text-[#3b82f6] mx-auto mb-3" />
          <h1 className="text-3xl font-bold text-white">Defend Core One</h1>
          <p className="text-[#64748b] text-sm">Reset your password</p>
        </div>

        <div className="bg-[#1e293b] rounded-2xl border border-[#334155] p-8 shadow-xl space-y-4">
          <Link
            href="/login"
            className="inline-flex items-center gap-1 text-xs text-[#94a3b8] hover:text-white"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to sign in
          </Link>

          {sent ? (
            <div className="space-y-3">
              <p className="text-sm text-[#E5E7EB]">
                Check your inbox for a reset link. If you do not see it, check spam or contact your
                organization admin.
              </p>
              <Link href="/login" className="block text-center text-sm text-[#3b82f6]">
                Return to login
              </Link>
            </div>
          ) : (
            <form onSubmit={submit} className="space-y-4">
              <p className="text-xs text-[#94a3b8]">
                Enter the email on your account. We will send a reset link if it exists.
              </p>
              <label className="block text-sm font-medium text-[#94a3b8]">
                Email
                <div className="relative mt-2">
                  <Mail className="w-4 h-4 text-[#64748b] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full pl-10 pr-4 py-3 bg-[#0f172a] border border-[#334155] rounded-lg text-white text-sm focus:outline-none focus:border-[#3b82f6]"
                    placeholder="you@company.com"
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
                {loading ? 'Sending…' : 'Send reset link'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
