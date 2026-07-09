'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import toast from 'react-hot-toast';
import { Loader2, ShieldCheck, XCircle } from 'lucide-react';

export default function AcceptInvitePage() {
  const { token } = useParams();
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [invite, setInvite] = useState<any>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({ full_name: '', password: '', confirm_password: '' });

  useEffect(() => {
    if (token) fetchInvite();
  }, [token]);

  const fetchInvite = async () => {
    try {
      const res = await api.get(`/api/v1/invitations/${token}`);
      setInvite(res.data);
    } catch (err: any) {
      setError(err.response?.data?.detail || 'Invalid invitation link');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.password !== form.confirm_password) {
      toast.error('Passwords do not match');
      return;
    }
    if (form.password.length < 8) {
      toast.error('Password must be at least 8 characters');
      return;
    }
    setSubmitting(true);
    try {
      await api.post(`/api/v1/invitations/${token}/accept`, {
        full_name: form.full_name,
        password: form.password,
      });
      toast.success('Account created! You can now log in.');
      router.push('/login');
    } catch (err: any) {
      toast.error(err.response?.data?.detail || 'Failed to create account');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0f172a] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#3b82f6] animate-spin" />
      </div>
    );
  }

  if (error || !invite?.valid) {
    return (
      <div className="min-h-screen bg-[#0f172a] flex items-center justify-center p-4">
        <div className="bg-[#1e293b] rounded-xl border border-[#334155] p-8 max-w-md text-center">
          <XCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h2 className="text-white text-lg font-semibold mb-2">Invalid Invitation</h2>
          <p className="text-[#64748b] text-sm">{error || 'This invitation link has expired or already been used.'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f172a] flex items-center justify-center p-4">
      <div className="bg-[#1e293b] rounded-xl border border-[#334155] p-8 max-w-md w-full">
        <div className="text-center mb-6">
          <ShieldCheck className="w-12 h-12 text-[#3b82f6] mx-auto mb-3" />
          <h2 className="text-white text-lg font-semibold">Create Your Admin Account</h2>
          <p className="text-[#64748b] text-sm mt-1">
            for <span className="text-white font-medium">{invite.organization_name}</span>
          </p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-3">
          <input
            type="text"
            value={invite.email}
            disabled
            className="w-full px-3 py-2 bg-[#0f172a] border border-[#334155] rounded-lg text-[#64748b]"
          />
          <input
            type="text"
            placeholder="Full Name"
            value={form.full_name}
            onChange={(e) => setForm({ ...form, full_name: e.target.value })}
            className="w-full px-3 py-2 bg-[#0f172a] border border-[#334155] rounded-lg text-white"
            required
          />
          <input
            type="password"
            placeholder="Password (min 8 characters)"
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            className="w-full px-3 py-2 bg-[#0f172a] border border-[#334155] rounded-lg text-white"
            required
          />
          <input
            type="password"
            placeholder="Confirm Password"
            value={form.confirm_password}
            onChange={(e) => setForm({ ...form, confirm_password: e.target.value })}
            className="w-full px-3 py-2 bg-[#0f172a] border border-[#334155] rounded-lg text-white"
            required
          />
          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2 bg-[#3b82f6] rounded-lg text-white disabled:opacity-60"
          >
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
