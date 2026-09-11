'use client';

import { Suspense, useState, useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { api, setAuthToken } from '@/lib/api';
import { Shield, Smartphone, Loader2 } from 'lucide-react';
import toast from 'react-hot-toast';

function MFALoginPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [tempToken, setTempToken] = useState('');

  useEffect(() => {
    const token = searchParams.get('token');
    if (token) {
      setTempToken(token);
    } else {
      const storedToken = sessionStorage.getItem('mfa_temp_token');
      if (storedToken) {
        setTempToken(storedToken);
      } else {
        toast.error('Invalid MFA session');
        router.push('/login');
      }
    }
  }, [searchParams, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otp || otp.length !== 6) {
      toast.error('Please enter valid 6-digit code');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/api/v1/auth/login/mfa', null, {
        params: { temp_token: tempToken, otp }
      });
      
      const { access_token } = response.data;
      if (access_token) {
        localStorage.setItem('access_token', access_token);
        setAuthToken(access_token);
        sessionStorage.removeItem('mfa_temp_token');
        sessionStorage.removeItem('mfa_user_id');
        toast.success('Login successful!');
        router.replace('/organizations');
      }
    } catch (error: any) {
      console.error('MFA error:', error);
      const message = error.response?.data?.detail || 'Invalid code. Please try again.';
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0f172a] flex items-center justify-center">
      <div className="bg-[#1e293b] border border-[#334155] rounded-xl p-8 w-full max-w-md">
        <div className="text-center mb-8">
          <div className="flex justify-center mb-4">
            <Shield className="w-12 h-12 text-[#3b82f6]" />
          </div>
          <h1 className="text-2xl font-semibold text-white">Two-Factor Authentication</h1>
          <p className="text-[#64748b] text-sm mt-2">Enter the code from your authenticator app</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label className="block text-sm text-[#64748b] mb-1">Verification Code</label>
            <input
              type="text"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="000000"
              maxLength={6}
              className="w-full px-4 py-3 bg-[#0f172a] border border-[#334155] rounded-lg text-white text-center text-2xl tracking-widest focus:border-[#3b82f6] focus:outline-none"
              autoFocus
            />
          </div>

          <button
            type="submit"
            disabled={loading || otp.length !== 6}
            className="w-full py-2.5 bg-[#3b82f6] text-white rounded-lg hover:bg-[#2563eb] transition-colors disabled:opacity-50 font-medium"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin inline mr-2" /> : <Smartphone className="w-4 h-4 inline mr-2" />}
            Verify & Login
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-[#334155] text-center">
          <p className="text-[#64748b] text-xs">
            Open Google Authenticator or Microsoft Authenticator
            <br />to get your verification code
          </p>
        </div>
      </div>
    </div>
  );
}

export default function MFALoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#0f172a]" />}>
      <MFALoginPageContent />
    </Suspense>
  );
}
