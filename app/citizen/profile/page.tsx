'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

type PwStep = 'idle' | 'form' | 'otp' | 'done';

export default function CitizenProfile() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [token, setToken] = useState('');

  // Password reset state
  const [pwStep, setPwStep] = useState<PwStep>('idle');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [otpValue, setOtpValue] = useState('');
  const [emailHint, setEmailHint] = useState('');
  const [pwBusy, setPwBusy] = useState(false);
  const [pwMessage, setPwMessage] = useState('');
  const [pwError, setPwError] = useState('');

  useEffect(() => {
    const t = localStorage.getItem('citizen_token') || localStorage.getItem('token');
    const userData = localStorage.getItem('user');

    if (!t || !userData) { router.push('/login'); return; }

    try {
      const parsed = JSON.parse(userData);
      if (parsed.role !== 'user') { router.push('/login'); return; }
      setToken(t);
      setUser(parsed);
    } catch {
      router.push('/login');
      return;
    }

    // Fetch fresh profile from DB
    fetch('/api/user/profile', { headers: { Authorization: `Bearer ${t}` } })
      .then(r => r.json())
      .then(d => {
        if (d.success && d.user) {
          setUser(d.user);
          localStorage.setItem('user', JSON.stringify(d.user));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [router]);

  const handleLogout = () => {
    ['citizen_token', 'citizen_nic', 'current_vault_id', 'token', 'user'].forEach(k =>
      localStorage.removeItem(k)
    );
    router.push('/login');
  };

  // ── Step 1: send OTP ────────────────────────────────────────────────────────
  const validateNewPassword = (pw: string): string | null => {
    if (!pw) return 'Password is required.';
    if (pw.length < 8) return 'Password must be at least 8 characters.';
    if (pw.length > 128) return 'Password must not exceed 128 characters.';
    if (!/[A-Z]/.test(pw)) return 'Password must contain at least one uppercase letter.';
    if (!/[a-z]/.test(pw)) return 'Password must contain at least one lowercase letter.';
    if (!/[0-9]/.test(pw)) return 'Password must contain at least one number.';
    if (!/[^A-Za-z0-9]/.test(pw)) return 'Password must contain at least one special character (e.g. @, #, !).';
    return null;
  };

  const sendOTP = async () => {
    if (!newPassword || !confirmPassword) {
      setPwError('Please enter and confirm your new password.');
      return;
    }
    const pwErr = validateNewPassword(newPassword);
    if (pwErr) { setPwError(pwErr); return; }
    if (newPassword !== confirmPassword) {
      setPwError('Passwords do not match.');
      return;
    }
    setPwError('');
    setPwBusy(true);
    try {
      const res = await fetch('/api/auth/reset-password-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'send' }),
      });
      const d = await res.json();
      if (!d.success) { setPwError(d.message || 'Failed to send OTP.'); return; }
      setEmailHint(d.email_hint || '');
      setPwMessage(d.message);
      setPwStep('otp');
    } catch {
      setPwError('Network error. Please try again.');
    } finally {
      setPwBusy(false);
    }
  };

  // ── Step 2: verify OTP + update password ────────────────────────────────────
  const verifyOTP = async () => {
    if (!/^\d{6}$/.test(otpValue.trim())) { setPwError('OTP must be exactly 6 digits.'); return; }
    setPwError('');
    setPwBusy(true);
    try {
      const res = await fetch('/api/auth/reset-password-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'verify', otp: otpValue.trim(), newPassword }),
      });
      const d = await res.json();
      if (!d.success) { setPwError(d.message || 'Invalid OTP.'); return; }
      setPwMessage('Password updated successfully!');
      setPwStep('done');
    } catch {
      setPwError('Network error. Please try again.');
    } finally {
      setPwBusy(false);
    }
  };

  const resetPwFlow = () => {
    setPwStep('idle');
    setNewPassword('');
    setConfirmPassword('');
    setOtpValue('');
    setPwMessage('');
    setPwError('');
    setEmailHint('');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-blue-50/50">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-950 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-blue-950 font-semibold">Loading profile…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-blue-50/50">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 w-72 bg-blue-950 transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 transition-transform duration-300 z-50`}>
        <div className="flex flex-col h-full">
          <div className="p-6 border-b border-white/10">
            <Link href="/citizen/dashboard" className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center overflow-hidden">
                <img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" />
              </div>
              <div>
                <span className="text-white font-bold text-xl block">ATPMS</span>
                <span className="text-blue-200/60 text-xs">Citizen Portal</span>
              </div>
            </Link>
          </div>

          <div className="p-6 border-b border-white/10">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 bg-blue-800 rounded-full flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
              <div>
                <div className="text-white font-semibold">{user?.name || 'Citizen'}</div>
                <div className="text-blue-200/60 text-sm">{user?.nic || 'NIC'}</div>
              </div>
            </div>
          </div>

          <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
            <Link href="/citizen/dashboard" className="flex items-center space-x-3 px-4 py-3 rounded-xl text-blue-200/70 hover:bg-white/10 hover:text-white transition-all">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              <span>My Vaults</span>
            </Link>
            <Link href="/citizen/profile" className="flex items-center space-x-3 px-4 py-3 rounded-xl bg-white text-blue-950 font-medium">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Profile</span>
            </Link>
            <Link href="/citizen/payments" className="flex items-center space-x-3 px-4 py-3 rounded-xl text-blue-200/70 hover:bg-white/10 hover:text-white transition-all">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
              </svg>
              <span>Payments</span>
            </Link>
          </nav>

          <div className="p-4 border-t border-white/10">
            <button onClick={handleLogout} className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-red-300 hover:bg-red-500/20 transition-all">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              <span>Logout</span>
            </button>
          </div>
        </div>
      </aside>

      {sidebarOpen && <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* Main Content */}
      <main className="lg:ml-72 min-h-screen">
        <header className="sticky top-0 z-30 bg-white border-b border-blue-200 shadow-sm">
          <div className="flex items-center justify-between px-6 py-4">
            <div className="flex items-center gap-4">
              <button onClick={() => setSidebarOpen(!sidebarOpen)} className="lg:hidden p-2 hover:bg-blue-50 rounded-lg">
                <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <div>
                <h2 className="text-2xl font-black text-blue-950">My Profile</h2>
                <p className="text-blue-800/60 text-sm">ATPMS · Citizen Portal</p>
              </div>
            </div>
          </div>
        </header>

        <div className="p-6 max-w-2xl space-y-6">

          {/* ── Account Information (all read-only) ─────────────────────────── */}
          <div className="bg-white rounded-2xl shadow-sm p-6">
            {/* Avatar + name header */}
            <div className="flex items-center gap-4 mb-6 pb-5 border-b border-gray-100">
              <div className="w-14 h-14 rounded-2xl bg-blue-950 flex items-center justify-center text-white text-xl font-black flex-shrink-0">
                {(user?.name || 'C').charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="text-lg font-black text-blue-950">{user?.name || '—'}</p>
                <p className="text-sm text-gray-400">Citizen Account</p>
                {user?.nic && <p className="text-xs text-gray-400 mt-0.5">NIC: {user.nic}</p>}
              </div>
            </div>

            <h3 className="text-sm font-bold text-gray-400 uppercase tracking-widest mb-4">Account Information</h3>
            <p className="text-xs text-gray-400 mb-4 -mt-2">These details are managed by the system and cannot be changed.</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { label: 'Full Name',   value: user?.name,  mono: false },
                { label: 'NIC Number',  value: user?.nic,   mono: true  },
                { label: 'Email',       value: user?.email, mono: false },
                { label: 'Phone',       value: user?.phone, mono: false },
              ].map(f => (
                <div key={f.label}>
                  <label className="block text-xs font-semibold text-gray-500 mb-1">{f.label}</label>
                  <div className={`px-3 py-2.5 bg-gray-100 rounded-xl text-sm flex items-center justify-between ${f.mono ? 'font-mono text-gray-600' : 'text-gray-700 font-medium'}`}>
                    <span className="truncate">{f.value || <span className="text-gray-400 italic">Not set</span>}</span>
                    <span className="ml-2 text-xs bg-gray-200 text-gray-400 px-1.5 py-0.5 rounded-full flex-shrink-0">locked</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* ── Change Password (OTP flow) ───────────────────────────────────── */}
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <div className="flex items-center justify-between mb-1">
              <h3 className="text-base font-bold text-blue-950">Change Password</h3>
              {pwStep !== 'idle' && pwStep !== 'done' && (
                <button onClick={resetPwFlow} className="text-xs text-gray-400 hover:text-gray-600">Cancel</button>
              )}
            </div>
            <p className="text-xs text-gray-400 mb-5">A one-time code will be sent to your registered email to confirm the change.</p>

            {/* idle */}
            {pwStep === 'idle' && (
              <button
                onClick={() => { setPwStep('form'); setPwError(''); }}
                className="flex items-center gap-2 px-4 py-2.5 bg-blue-950 text-white text-sm font-semibold rounded-xl hover:bg-blue-900 transition-colors"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                </svg>
                Change Password
              </button>
            )}

            {/* step: enter new password */}
            {pwStep === 'form' && (
              <div className="space-y-4">
                {pwError && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-xl">{pwError}</p>}
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">New Password</label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={e => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Confirm New Password</label>
                  <input
                    type="password"
                    value={confirmPassword}
                    onChange={e => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
                  />
                </div>
                <button
                  onClick={sendOTP}
                  disabled={pwBusy}
                  className="w-full py-2.5 bg-blue-950 text-white text-sm font-bold rounded-xl hover:bg-blue-900 disabled:opacity-50 transition-colors"
                >
                  {pwBusy ? 'Sending OTP…' : 'Send OTP to Email'}
                </button>
              </div>
            )}

            {/* step: enter OTP */}
            {pwStep === 'otp' && (
              <div className="space-y-4">
                <div className="flex items-start gap-3 bg-blue-50 rounded-xl px-4 py-3">
                  <svg className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                  <p className="text-sm text-blue-800">
                    {pwMessage || `OTP sent to ${emailHint}`}. Enter it below within 5 minutes.
                  </p>
                </div>

                {pwError && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-xl">{pwError}</p>}

                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">One-Time Password</label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    value={otpValue}
                    onChange={e => setOtpValue(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="6-digit OTP"
                    className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm font-mono tracking-widest focus:outline-none focus:ring-2 focus:ring-blue-300"
                  />
                </div>

                <button
                  onClick={verifyOTP}
                  disabled={pwBusy || otpValue.length < 6}
                  className="w-full py-2.5 bg-blue-950 text-white text-sm font-bold rounded-xl hover:bg-blue-900 disabled:opacity-50 transition-colors"
                >
                  {pwBusy ? 'Verifying…' : 'Verify & Update Password'}
                </button>

                <p className="text-center text-xs text-gray-400">
                  Didn&apos;t receive it?{' '}
                  <button
                    onClick={() => { setPwStep('form'); setOtpValue(''); setPwError(''); }}
                    className="text-blue-600 font-semibold hover:underline"
                  >
                    Resend OTP
                  </button>
                </p>
              </div>
            )}

            {/* done */}
            {pwStep === 'done' && (
              <div className="text-center py-4 space-y-3">
                <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                  <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
                <p className="font-bold text-green-700">Password updated successfully!</p>
                <p className="text-xs text-gray-400">Use your new password the next time you log in.</p>
                <button onClick={resetPwFlow} className="text-sm text-blue-600 font-semibold hover:underline">Close</button>
              </div>
            )}
          </div>

        </div>
      </main>
    </div>
  );
}
