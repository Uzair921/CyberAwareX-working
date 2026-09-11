'use client';

import { useState } from 'react';
import Link from 'next/link';
import Layout from '@/components/Layout';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import toast from 'react-hot-toast';
import {
  Shield, User, Bell, Lock, Mail, Globe, X, Loader2, Copy, Check, ScrollText
} from 'lucide-react';

export default function SettingsPage() {
  const { user } = useAuth();

  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showSecurityModal, setShowSecurityModal] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);

  const [profileForm, setProfileForm] = useState({
    full_name: user?.full_name || '',
    email: user?.email || '',
  });

  const [passwordForm, setPasswordForm] = useState({
    current_password: '',
    new_password: '',
    confirm_password: '',
  });

  // --- MFA state ---
  const [mfaStep, setMfaStep] = useState<'idle' | 'qr' | 'verify'>('idle');
  const [mfaSecret, setMfaSecret] = useState('');
  const [mfaQrCode, setMfaQrCode] = useState('');
  const [mfaOtp, setMfaOtp] = useState('');
  const [mfaLoading, setMfaLoading] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await api.put('/api/v1/auth/me', profileForm);
      toast.success('Profile updated successfully');
      setShowProfileModal(false);
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordForm.new_password !== passwordForm.confirm_password) {
      toast.error('New passwords do not match');
      return;
    }
    if (passwordForm.new_password.length < 8) {
      toast.error('New password must be at least 8 characters');
      return;
    }
    setSavingPassword(true);
    try {
      await api.post('/api/v1/auth/change-password', {
        current_password: passwordForm.current_password,
        new_password: passwordForm.new_password,
      });
      toast.success('Password changed successfully');
      setPasswordForm({ current_password: '', new_password: '', confirm_password: '' });
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to change password');
    } finally {
      setSavingPassword(false);
    }
  };

  const handleStartMfaSetup = async () => {
    setMfaLoading(true);
    try {
      const response = await api.post('/api/v1/auth/mfa/setup');
      setMfaSecret(response.data.secret);
      setMfaQrCode(response.data.qr_code);
      setMfaStep('qr');
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to start MFA setup');
    } finally {
      setMfaLoading(false);
    }
  };

  const handleVerifyMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    setMfaLoading(true);
    try {
      await api.post('/api/v1/auth/mfa/enable', null, {
        params: { secret: mfaSecret, otp: mfaOtp },
      });
      toast.success('Two-factor authentication enabled');
      setMfaStep('idle');
      setMfaOtp('');
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Invalid code, try again');
    } finally {
      setMfaLoading(false);
    }
  };

  const handleDisableMfa = async () => {
    if (!confirm('Disable two-factor authentication?')) return;
    setMfaLoading(true);
    try {
      await api.post('/api/v1/auth/mfa/disable');
      toast.success('Two-factor authentication disabled');
    } catch (error: any) {
      toast.error(error.response?.data?.detail || 'Failed to disable MFA');
    } finally {
      setMfaLoading(false);
    }
  };

  const comingSoon = (feature: string) => toast('Coming soon: ' + feature, { icon: '🚧' });

  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Settings</h1>
          <p className="text-[#64748b] mt-1">Manage your application settings</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <button onClick={() => setShowSecurityModal(true)} className="text-left bg-[#111827] rounded-xl p-6 border border-[#334155] hover:border-[#3b82f6] transition-all cursor-pointer">
            <Shield className="w-8 h-8 text-[#3b82f6] mb-3" />
            <h3 className="text-white font-medium">Security</h3>
            <p className="text-[#64748b] text-sm mt-1">Password, two-factor authentication</p>
          </button>

          <button onClick={() => setShowProfileModal(true)} className="text-left bg-[#111827] rounded-xl p-6 border border-[#334155] hover:border-[#3b82f6] transition-all cursor-pointer">
            <User className="w-8 h-8 text-[#10b981] mb-3" />
            <h3 className="text-white font-medium">Profile</h3>
            <p className="text-[#64748b] text-sm mt-1">Personal information, name, email</p>
          </button>

          <button onClick={() => comingSoon('Notifications')} className="text-left bg-[#111827] rounded-xl p-6 border border-[#334155] hover:border-[#3b82f6] transition-all cursor-pointer opacity-60">
            <Bell className="w-8 h-8 text-[#f59e0b] mb-3" />
            <h3 className="text-white font-medium flex items-center gap-2">Notifications <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#334155] text-[#94a3b8]">Soon</span></h3>
            <p className="text-[#64748b] text-sm mt-1">Email alerts, push notifications, digests</p>
          </button>

          <button onClick={() => comingSoon('Privacy')} className="text-left bg-[#111827] rounded-xl p-6 border border-[#334155] hover:border-[#3b82f6] transition-all cursor-pointer opacity-60">
            <Lock className="w-8 h-8 text-[#8b5cf6] mb-3" />
            <h3 className="text-white font-medium flex items-center gap-2">Privacy <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#334155] text-[#94a3b8]">Soon</span></h3>
            <p className="text-[#64748b] text-sm mt-1">Data privacy, consent, GDPR settings</p>
          </button>

          <Link href="/settings/email" className="text-left bg-[#111827] rounded-xl p-6 border border-[#334155] hover:border-[#3b82f6] transition-all cursor-pointer block">
            <Mail className="w-8 h-8 text-[#ec4899] mb-3" />
            <h3 className="text-white font-medium">Email</h3>
            <p className="text-[#64748b] text-sm mt-1">SMTP configuration, multiple senders</p>
          </Link>

          <Link href="/settings/audit" className="text-left bg-[#111827] rounded-xl p-6 border border-[#334155] hover:border-[#3b82f6] transition-all cursor-pointer block">
            <ScrollText className="w-8 h-8 text-[#f97316] mb-3" />
            <h3 className="text-white font-medium">Audit & Logs</h3>
            <p className="text-[#64748b] text-sm mt-1">Security events, export, syslog, email alerts</p>
          </Link>


          <button onClick={() => comingSoon('Regional settings')} className="text-left bg-[#111827] rounded-xl p-6 border border-[#334155] hover:border-[#3b82f6] transition-all cursor-pointer opacity-60">
            <Globe className="w-8 h-8 text-[#06b6d4] mb-3" />
            <h3 className="text-white font-medium flex items-center gap-2">Regional <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#334155] text-[#94a3b8]">Soon</span></h3>
            <p className="text-[#64748b] text-sm mt-1">Language, timezone, date formats</p>
          </button>
        </div>
      </div>

      {showProfileModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4">
          <div className="bg-[#111827] rounded-xl w-full max-w-md border border-[#334155]">
            <div className="flex justify-between items-center p-4 border-b border-[#334155]">
              <h3 className="text-lg font-semibold text-white">Edit Profile</h3>
              <button onClick={() => setShowProfileModal(false)} className="text-[#64748b] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveProfile} className="p-4 space-y-3">
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">Full Name</label>
                <input
                  type="text"
                  value={profileForm.full_name}
                  onChange={(e) => setProfileForm({ ...profileForm, full_name: e.target.value })}
                  className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-[#94a3b8] mb-1">Email</label>
                <input
                  type="email"
                  value={profileForm.email}
                  onChange={(e) => setProfileForm({ ...profileForm, email: e.target.value })}
                  className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white"
                  required
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowProfileModal(false)} className="px-4 py-2 bg-[#1f2937] rounded-lg text-[#94a3b8]">Cancel</button>
                <button type="submit" disabled={savingProfile} className="px-4 py-2 bg-[#3b82f6] rounded-lg text-white flex items-center gap-2 disabled:opacity-60">
                  {savingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showSecurityModal && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="bg-[#111827] rounded-xl w-full max-w-md border border-[#334155] my-8">
            <div className="flex justify-between items-center p-4 border-b border-[#334155]">
              <h3 className="text-lg font-semibold text-white">Security</h3>
              <button onClick={() => { setShowSecurityModal(false); setMfaStep('idle'); }} className="text-[#64748b] hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-4 space-y-6">
              <div>
                <h4 className="text-white font-medium mb-3">Change Password</h4>
                <form onSubmit={handleChangePassword} className="space-y-3">
                  <input
                    type="password"
                    placeholder="Current password"
                    value={passwordForm.current_password}
                    onChange={(e) => setPasswordForm({ ...passwordForm, current_password: e.target.value })}
                    className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white"
                    required
                  />
                  <input
                    type="password"
                    placeholder="New password (min 8 characters)"
                    value={passwordForm.new_password}
                    onChange={(e) => setPasswordForm({ ...passwordForm, new_password: e.target.value })}
                    className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white"
                    required
                  />
                  <input
                    type="password"
                    placeholder="Confirm new password"
                    value={passwordForm.confirm_password}
                    onChange={(e) => setPasswordForm({ ...passwordForm, confirm_password: e.target.value })}
                    className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white"
                    required
                  />
                  <button type="submit" disabled={savingPassword} className="w-full px-4 py-2 bg-[#3b82f6] rounded-lg text-white flex items-center justify-center gap-2 disabled:opacity-60">
                    {savingPassword && <Loader2 className="w-4 h-4 animate-spin" />}
                    Change Password
                  </button>
                </form>
              </div>

              <div className="border-t border-[#334155] pt-4">
                <h4 className="text-white font-medium mb-3">Two-Factor Authentication</h4>

                {mfaStep === 'idle' && (
                  <div className="flex gap-2">
                    <button onClick={handleStartMfaSetup} disabled={mfaLoading} className="flex-1 px-4 py-2 bg-[#3b82f6] rounded-lg text-white flex items-center justify-center gap-2 disabled:opacity-60">
                      {mfaLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                      Set Up 2FA
                    </button>
                    <button onClick={handleDisableMfa} disabled={mfaLoading} className="flex-1 px-4 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-[#94a3b8]">
                      Disable 2FA
                    </button>
                  </div>
                )}

                {mfaStep === 'qr' && (
                  <div className="space-y-3">
                    <p className="text-[#94a3b8] text-sm">Scan this QR code with your authenticator app (Google Authenticator, Authy, etc.):</p>
                    {mfaQrCode && (
                      <img src={mfaQrCode} alt="MFA QR Code" className="mx-auto bg-white p-2 rounded-lg" />
                    )}
                    <p className="text-[#64748b] text-xs text-center break-all">{mfaSecret}</p>
                    <form onSubmit={handleVerifyMfa} className="space-y-2">
                      <input
                        type="text"
                        placeholder="Enter 6-digit code"
                        value={mfaOtp}
                        onChange={(e) => setMfaOtp(e.target.value)}
                        className="w-full px-3 py-2 bg-[#1f2937] border border-[#334155] rounded-lg text-white text-center tracking-widest"
                        maxLength={6}
                        required
                      />
                      <button type="submit" disabled={mfaLoading} className="w-full px-4 py-2 bg-[#3b82f6] rounded-lg text-white flex items-center justify-center gap-2 disabled:opacity-60">
                        {mfaLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                        Verify & Enable
                      </button>
                    </form>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
