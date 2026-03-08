'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';

type LoginMode = 'officer' | 'admin';

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<LoginMode>('officer');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Officer fields
  const [badgeNumber, setBadgeNumber] = useState('');
  const [pin, setPin] = useState('');

  // Admin fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const switchMode = (next: LoginMode) => {
    setMode(next);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const payload =
        mode === 'officer'
          ? { badgeNumber: badgeNumber.trim(), pin }
          : { email: email.trim(), password };

      const response = await axios.post('/api/auth/login', payload);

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
        case 'officer':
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
          redirectUrl = '/lawyer/marketplace';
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
            <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center">
              <span className="text-blue-950 font-black text-xl">A</span>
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
            Access your dashboard to manage traffic services, view fines, and
            stay updated with real-time notifications.
          </p>

          {/* Feature Pills */}
          <div className="flex flex-wrap gap-3">
            {['Secure Login', '24/7 Access', 'Real-time Updates'].map(
              (feature, i) => (
                <span
                  key={i}
                  className="px-4 py-2 bg-white/10 backdrop-blur-sm border border-white/10 rounded-full text-blue-100 text-sm"
                >
                  {feature}
                </span>
              )
            )}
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
            <Link href="/" className="inline-flex items-center space-x-3">
              <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center">
                <span className="text-blue-950 font-black text-xl">A</span>
              </div>
              <span className="text-white font-bold text-2xl">ATPMS</span>
            </Link>
          </div>

          <div className="bg-white rounded-[2rem] p-8 sm:p-10 shadow-2xl">
            <div className="text-center mb-6">
              <h2 className="text-3xl font-black text-blue-950">Sign In</h2>
              <p className="text-blue-800/60 mt-2">
                Select your role to continue
              </p>
            </div>

            {/* ── Role Toggle Tabs ── */}
            <div className="flex bg-blue-50 rounded-xl p-1 mb-6">
              <button
                type="button"
                onClick={() => switchMode('officer')}
                className={`flex-1 flex items-center justify-center space-x-2 py-3 rounded-lg text-sm font-semibold transition-all ${mode === 'officer'
                    ? 'bg-blue-950 text-white shadow-lg'
                    : 'text-blue-800/60 hover:text-blue-950'
                  }`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                <span>Officer</span>
              </button>
              <button
                type="button"
                onClick={() => switchMode('admin')}
                className={`flex-1 flex items-center justify-center space-x-2 py-3 rounded-lg text-sm font-semibold transition-all ${mode === 'admin'
                    ? 'bg-blue-950 text-white shadow-lg'
                    : 'text-blue-800/60 hover:text-blue-950'
                  }`}
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.066 2.573c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.573 1.066c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.066-2.573c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <span>Admin</span>
              </button>
            </div>

            {error && (
              <div className="mb-6 p-4 bg-red-100 border border-red-400 text-red-700 rounded-xl text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              {mode === 'officer' ? (
                <>
                  {/* ── Officer: Badge Number ── */}
                  <div>
                    <label className="block text-sm font-semibold text-blue-950 mb-2">
                      Badge ID
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <svg className="w-5 h-5 text-blue-800/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                        </svg>
                      </div>
                      <input
                        type="text"
                        value={badgeNumber}
                        onChange={(e) => setBadgeNumber(e.target.value)}
                        placeholder="Enter your Badge ID"
                        className="w-full pl-12 pr-4 py-4 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
                        required
                        autoComplete="username"
                      />
                    </div>
                  </div>

                  {/* ── Officer: PIN ── */}
                  <div>
                    <label className="block text-sm font-semibold text-blue-950 mb-2">
                      PIN
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <svg className="w-5 h-5 text-blue-800/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                      </div>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={pin}
                        onChange={(e) => setPin(e.target.value)}
                        placeholder="••••"
                        className="w-full pl-12 pr-12 py-4 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none tracking-[0.5em] text-center text-lg"
                        required
                        autoComplete="current-password"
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
                </>
              ) : (
                <>
                  {/* ── Admin: Email ── */}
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
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="admin@atpms.lk"
                        className="w-full pl-12 pr-4 py-4 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
                        required
                        autoComplete="email"
                      />
                    </div>
                  </div>

                  {/* ── Admin: Password ── */}
                  <div>
                    <label className="block text-sm font-semibold text-blue-950 mb-2">
                      Password
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                        <svg className="w-5 h-5 text-blue-800/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                        </svg>
                      </div>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full pl-12 pr-12 py-4 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
                        required
                        autoComplete="current-password"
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
                      <input
                        type="checkbox"
                        className="w-4 h-4 rounded border-blue-200 text-blue-950 focus:ring-blue-950"
                      />
                      <span className="text-sm text-blue-800/60">
                        Remember me
                      </span>
                    </label>
                    <button
                      type="button"
                      className="text-sm font-semibold text-blue-950 hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>
                </>
              )}

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors flex items-center justify-center space-x-2 group disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <span>
                  {loading
                    ? 'Signing in...'
                    : mode === 'officer'
                      ? 'Sign In as Officer'
                      : 'Sign In as Admin'}
                </span>
                {!loading && (
                  <svg
                    className="w-5 h-5 group-hover:translate-x-1 transition-transform"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M17 8l4 4m0 0l-4 4m4-4H3"
                    />
                  </svg>
                )}
              </button>
            </form>

            {/* Sign Up Link */}
            <p className="text-center mt-8 text-blue-800/60">
              Don&apos;t have an account?{' '}
              <Link
                href="/signup"
                className="font-semibold text-blue-950 hover:underline"
              >
                Create one
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
