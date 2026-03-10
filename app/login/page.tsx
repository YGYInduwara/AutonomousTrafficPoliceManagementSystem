'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';

export default function LoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({ email: '', password: '' });

  // Forgot password state
  const [forgotStep, setForgotStep] = useState<'closed' | 'email' | 'otp'>('closed');
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotEmailHint, setForgotEmailHint] = useState('');
  const [forgotOtp, setForgotOtp] = useState('');
  const [forgotNewPw, setForgotNewPw] = useState('');
  const [forgotConfirmPw, setForgotConfirmPw] = useState('');
  const [forgotShowPw, setForgotShowPw] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);
  const [forgotError, setForgotError] = useState('');
  const [forgotSuccess, setForgotSuccess] = useState('');

  const openForgot = () => {
    setForgotStep('email');
    setForgotEmail('');
    setForgotOtp('');
    setForgotNewPw('');
    setForgotConfirmPw('');
    setForgotError('');
    setForgotSuccess('');
    setForgotEmailHint('');
  };

  const closeForgot = () => setForgotStep('closed');

  const handleForgotSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError('');
    setForgotLoading(true);
    try {
      const res = await axios.post('/api/auth/forgot-password', { action: 'send', email: forgotEmail });
      setForgotEmailHint(res.data.email_hint || '');
      setForgotStep('otp');
    } catch (err: any) {
      setForgotError(err.response?.data?.message || 'Failed to send reset code.');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleForgotVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError('');
    if (forgotNewPw !== forgotConfirmPw) {
      setForgotError('Passwords do not match.');
      return;
    }
    if (forgotNewPw.length < 8) {
      setForgotError('Password must be at least 8 characters.');
      return;
    }
    setForgotLoading(true);
    try {
      const res = await axios.post('/api/auth/forgot-password', {
        action: 'verify',
        email: forgotEmail,
        otp: forgotOtp,
        newPassword: forgotNewPw,
      });
      setForgotSuccess(res.data.message);
      setTimeout(() => { closeForgot(); }, 2500);
    } catch (err: any) {
      setForgotError(err.response?.data?.message || 'Failed to reset password.');
    } finally {
      setForgotLoading(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await axios.post('/api/auth/login', {
        email: formData.email,
        password: formData.password,
      });

      const { token, user, mustResetPassword } = response.data;
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));

      // Force password reset for auto-created accounts
      if (mustResetPassword) {
        router.push('/reset-password');
        return;
      }

      // Redirect based on role
      let redirectUrl = '/login';
      switch (user.role) {
        case 'police':
          redirectUrl = '/police/dashboard';
          break;
        case 'admin':
          redirectUrl = '/admin/dashboard';
          break;
        case 'judge':
        case 'court_staff':
          redirectUrl = '/court/dashboard';
          break;
        case 'citizen':
        case 'user':
          redirectUrl = '/citizen/dashboard';
          break;
        case 'lawyer':
          redirectUrl = '/lawyer/dashboard';
          break;
        default:
          redirectUrl = '/user/dashboard';
      }
      router.push(redirectUrl);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-blue-950 flex relative overflow-hidden">
      {/* Background Elements */}
      <div className="absolute inset-0">
        <div className="absolute top-0 left-0 w-96 h-96 bg-blue-800/20 rounded-full blur-3xl"></div>
        <div className="absolute bottom-0 right-0 w-[500px] h-[500px] bg-blue-900/30 rounded-full blur-3xl"></div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[800px] h-[800px] border border-white/5 rounded-full"></div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] border border-white/5 rounded-full"></div>
      </div>

      {/* Left Side - Branding */}
      <div className="hidden lg:flex lg:w-1/2 relative z-10 flex-col justify-between p-12">
        <div>
          <Link href="/" className="flex items-center space-x-3">
            <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center overflow-hidden">
              <img src="/logo.png" alt="ATPMS" className="w-10 h-10 object-contain" />
            </div>
            <span className="text-white font-bold text-2xl">ATPMS</span>
          </Link>
        </div>

        <div className="space-y-8">
          <h1 className="text-6xl font-black text-white leading-tight">
            Welcome
            <span className="block text-blue-200">Back</span>
          </h1>
          <p className="text-xl text-blue-100/70 max-w-md leading-relaxed">
            Access your dashboard to manage traffic services, view fines, and stay updated with real-time notifications.
          </p>

          {/* Feature Pills */}
          <div className="flex flex-wrap gap-3">
            {['Secure Login', '24/7 Access', 'Real-time Updates'].map((feature, i) => (
              <span key={i} className="px-4 py-2 bg-white/10 backdrop-blur-sm border border-white/10 rounded-full text-blue-100 text-sm">
                {feature}
              </span>
            ))}
          </div>
        </div>

        <div className="text-blue-200/50 text-sm">
          © 2024 ATPMS. Sri Lanka Traffic Police.
        </div>
      </div>

      {/* Right Side - Login Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 relative z-10">
        <div className="w-full max-w-md">
          {/* Mobile Logo */}
          <div className="lg:hidden mb-8 text-center">
            <Link href="/en" className="inline-flex items-center space-x-3">
              <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center overflow-hidden">
                <img src="/logo.png" alt="ATPMS" className="w-10 h-10 object-contain" />
              </div>
              <span className="text-white font-bold text-2xl">ATPMS</span>
            </Link>
          </div>

          <div className="bg-white rounded-[2rem] p-8 sm:p-10 shadow-2xl">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-black text-blue-950">Sign In</h2>
              <p className="text-blue-800/60 mt-2">Enter your credentials to continue</p>
            </div>

            {error && (
              <div className="mb-6 p-4 bg-red-100 border border-red-400 text-red-700 rounded-xl text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Email Field */}
              <div>
                <label className="block text-sm font-semibold text-blue-950 mb-2">
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <svg className="w-5 h-5 text-blue-800/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="your@email.com"
                    className="w-full pl-12 pr-4 py-4 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
                    required
                  />
                </div>
              </div>

              {/* Password Field */}
              <div>
                <label className="block text-sm font-semibold text-blue-950 mb-2">Password</label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                    <svg className="w-5 h-5 text-blue-800/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                    </svg>
                  </div>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="••••••••"
                    className="w-full pl-12 pr-12 py-4 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 pr-4 flex items-center"
                  >
                    <svg className="w-5 h-5 text-blue-800/40 hover:text-blue-950 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      {showPassword ? (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                      ) : (
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                      )}
                    </svg>
                  </button>
                </div>
              </div>

              {/* Remember & Forgot */}
              <div className="flex items-center justify-between">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input type="checkbox" className="w-4 h-4 rounded border-blue-200 text-blue-950 focus:ring-blue-950" />
                  <span className="text-sm text-blue-800/60">Remember me</span>
                </label>
                <button type="button" onClick={openForgot} className="text-sm font-semibold text-blue-950 hover:underline">
                  Forgot password?
                </button>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors flex items-center justify-center space-x-2 group disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span>{loading ? 'Signing in...' : 'Sign In'}</span>
                {!loading && (
                  <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                )}
              </button>
            </form>

            {/* Sign Up Link */}
            <p className="text-center mt-8 text-blue-800/60">
              Don't have an account?{' '}
              <Link href="/signup" className="font-semibold text-blue-950 hover:underline">
                Create one
              </Link>
            </p>
          </div>
        </div>
      </div>

      {/* ── Forgot Password Modal ────────────────────────────────────────── */}
      {forgotStep !== 'closed' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-8 relative">

            {/* Close */}
            <button
              onClick={closeForgot}
              className="absolute top-4 right-4 p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>

            {/* Step indicator */}
            <div className="flex items-center gap-2 mb-6">
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors
                ${forgotStep === 'email' ? 'bg-blue-950 text-white' : 'bg-blue-100 text-blue-950'}`}>
                1
              </div>
              <div className={`flex-1 h-0.5 rounded ${forgotStep === 'otp' ? 'bg-blue-950' : 'bg-gray-200'}`} />
              <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-colors
                ${forgotStep === 'otp' ? 'bg-blue-950 text-white' : 'bg-gray-100 text-gray-400'}`}>
                2
              </div>
            </div>

            {forgotStep === 'email' && (
              <>
                <h2 className="text-2xl font-black text-blue-950 mb-1">Forgot Password</h2>
                <p className="text-gray-500 text-sm mb-6">Enter your account email and we'll send a 6-digit reset code.</p>

                {forgotError && (
                  <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">{forgotError}</div>
                )}

                <form onSubmit={handleForgotSend} className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-blue-950 mb-2">Email Address</label>
                    <input
                      type="email"
                      required
                      value={forgotEmail}
                      onChange={e => setForgotEmail(e.target.value)}
                      placeholder="your@email.com"
                      className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="w-full py-3 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors disabled:opacity-50"
                  >
                    {forgotLoading ? 'Sending...' : 'Send Reset Code'}
                  </button>
                </form>
              </>
            )}

            {forgotStep === 'otp' && (
              <>
                <h2 className="text-2xl font-black text-blue-950 mb-1">Reset Password</h2>
                <p className="text-gray-500 text-sm mb-6">
                  Enter the 6-digit code sent to <span className="font-semibold text-blue-950">{forgotEmailHint || forgotEmail}</span> and choose a new password.
                </p>

                {forgotError && (
                  <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm">{forgotError}</div>
                )}
                {forgotSuccess && (
                  <div className="mb-4 p-3 bg-green-50 border border-green-200 text-green-700 rounded-xl text-sm font-semibold">{forgotSuccess}</div>
                )}

                {!forgotSuccess && (
                  <form onSubmit={handleForgotVerify} className="space-y-4">
                    <div>
                      <label className="block text-sm font-semibold text-blue-950 mb-2">6-Digit Code</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        required
                        value={forgotOtp}
                        onChange={e => setForgotOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="000000"
                        className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 text-center text-2xl font-bold tracking-[0.5em] placeholder-blue-800/30 focus:border-blue-950 focus:bg-white transition-all outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-blue-950 mb-2">New Password</label>
                      <div className="relative">
                        <input
                          type={forgotShowPw ? 'text' : 'password'}
                          required
                          value={forgotNewPw}
                          onChange={e => setForgotNewPw(e.target.value)}
                          placeholder="Min. 8 characters"
                          className="w-full pl-4 pr-12 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
                        />
                        <button type="button" onClick={() => setForgotShowPw(p => !p)}
                          className="absolute inset-y-0 right-0 pr-4 flex items-center text-blue-800/40 hover:text-blue-950 transition-colors">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            {forgotShowPw
                              ? <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21" />
                              : <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            }
                          </svg>
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-blue-950 mb-2">Confirm New Password</label>
                      <input
                        type={forgotShowPw ? 'text' : 'password'}
                        required
                        value={forgotConfirmPw}
                        onChange={e => setForgotConfirmPw(e.target.value)}
                        placeholder="Repeat password"
                        className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={forgotLoading}
                      className="w-full py-3 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors disabled:opacity-50"
                    >
                      {forgotLoading ? 'Resetting...' : 'Reset Password'}
                    </button>
                    <button
                      type="button"
                      onClick={() => { setForgotStep('email'); setForgotError(''); }}
                      className="w-full text-sm text-blue-800/60 hover:text-blue-950 transition-colors"
                    >
                      Back — resend code
                    </button>
                  </form>
                )}
              </>
            )}

          </div>
        </div>
      )}
    </div>
  );
}
