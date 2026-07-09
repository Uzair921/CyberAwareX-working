'use client';

import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { useRouter } from 'next/navigation';
import { Shield, Smartphone, Key, CheckCircle, Loader2, Copy } from 'lucide-react';
import toast from 'react-hot-toast';

export default function MFASetupPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [secret, setSecret] = useState('');
  const [qrCode, setQrCode] = useState('');
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (user?.mfa_enabled) {
      toast.error('MFA is already enabled for your account');
      router.push('/settings');
      return;
    }
    setupMFA();
  }, [user]);

  const setupMFA = async () => {
    setLoading(true);
    try {
      const response = await api.post('/api/v1/auth/mfa/setup');
      setSecret(response.data.secret);
      setQrCode(response.data.qr_code);
      setStep(2);
    } catch (error: any) {
      console.error('MFA setup error:', error);
      toast.error(error.response?.data?.detail || 'Failed to setup MFA');
      router.push('/settings');
    } finally {
      setLoading(false);
    }
  };

  const verifyAndEnable = async () => {
    if (!otp || otp.length !== 6) {
      toast.error('Please enter valid 6-digit code');
      return;
    }

    setLoading(true);
    try {
      const response = await api.post('/api/v1/auth/mfa/enable', null, {
        params: { 
          secret: secret,
          otp: otp 
        }
      });
      
      if (response.data.success) {
        toast.success('MFA enabled successfully!');
        setTimeout(() => {
          router.push('/settings');
        }, 2000);
      }
    } catch (error: any) {
      console.error('MFA enable error:', error);
      toast.error(error.response?.data?.detail || 'Invalid OTP. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(secret);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    toast.success('Secret copied to clipboard');
  };

  if (step === 1) {
    return (
      <div className="min-h-screen bg-[#0f172a] flex items-center justify-center">
        <div className="bg-[#1e293b] rounded-xl p-8 w-full max-w-md text-center border border-[#334155]">
          <Loader2 className="w-12 h-12 animate-spin text-[#3b82f6] mx-auto mb-4" />
          <h2 className="text-xl font-semibold text-white">Setting up MFA...</h2>
          <p className="text-[#64748b] mt-2">Please wait while we generate your secure key</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f172a] flex items-center justify-center p-4">
      <div className="bg-[#1e293b] rounded-xl p-8 w-full max-w-lg border border-[#334155]">
        <div className="text-center mb-6">
          <Shield className="w-12 h-12 text-[#3b82f6] mx-auto mb-3" />
          <h1 className="text-xl font-bold text-white">Multi-Factor Authentication</h1>
          <p className="text-sm text-[#64748b] mt-1">Secure your account with 2FA</p>
        </div>

        <div className="space-y-6">
          {/* Step 1 - QR Code */}
          <div className="bg-[#0f172a] rounded-lg p-4">
            <div className="flex items-center gap-2 mb-3">
              <Smartphone className="w-4 h-4 text-[#3b82f6]" />
              <p className="text-white text-sm font-medium">Step 1: Scan QR Code</p>
            </div>
            <div className="flex justify-center mb-4">
              {qrCode ? (
                <img src={qrCode} alt="QR Code" className="w-48 h-48 border border-[#334155] rounded-lg" />
              ) : (
                <div className="w-48 h-48 bg-[#1e293b] border border-[#334155] rounded-lg flex items-center justify-center">
                  <Loader2 className="w-8 h-8 animate-spin text-[#3b82f6]" />
                </div>
              )}
            </div>
            <p className="text-xs text-[#64748b] text-center">
              Scan with Google Authenticator, Microsoft Authenticator, or any TOTP app
            </p>
          </div>

          {/* Step 2 - Manual Entry */}
          <div className="bg-[#0f172a] rounded-lg p-4">
            <div className="flex items-center gap-2 mb-3">
              <Key className="w-4 h-4 text-[#3b82f6]" />
              <p className="text-white text-sm font-medium">Step 2: Manual Entry (Optional)</p>
            </div>
            <div className="flex items-center justify-between gap-2 bg-[#1e293b] p-2 rounded-lg">
              <code className="text-sm text-white font-mono break-all">{secret}</code>
              <button
                onClick={copyToClipboard}
                className="p-1.5 hover:bg-[#334155] rounded-lg transition-colors"
                title="Copy secret"
              >
                {copied ? <CheckCircle className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4 text-[#64748b]" />}
              </button>
            </div>
          </div>

          {/* Step 3 - Verify */}
          <div className="bg-[#0f172a] rounded-lg p-4">
            <div className="flex items-center gap-2 mb-3">
              <CheckCircle className="w-4 h-4 text-[#3b82f6]" />
              <p className="text-white text-sm font-medium">Step 3: Verify Code</p>
            </div>
            <input
              type="text"
              placeholder="Enter 6-digit code"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              maxLength={6}
              className="w-full px-4 py-2 bg-[#1e293b] border border-[#334155] rounded-lg text-white text-center text-lg tracking-widest focus:border-[#3b82f6] focus:outline-none"
              autoFocus
            />
            <p className="text-xs text-[#64748b] text-center mt-2">
              Enter the 6-digit code from your authenticator app
            </p>
          </div>

          <button
            onClick={verifyAndEnable}
            disabled={loading || otp.length !== 6}
            className="w-full py-2.5 bg-[#3b82f6] text-white rounded-lg hover:bg-[#2563eb] disabled:opacity-50 flex items-center justify-center gap-2"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle className="w-4 h-4" />}
            Enable MFA
          </button>

          <button
            onClick={() => router.push('/settings')}
            className="w-full py-2.5 border border-[#334155] text-[#64748b] rounded-lg hover:text-white transition-colors"
          >
            Skip for now
          </button>
        </div>
      </div>
    </div>
  );
}
