'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import axios from 'axios';

export default function SignInPage() {
  const router = useRouter();
  const pathname = usePathname();
  const locale = pathname?.split('/')[1] || 'en';
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    rememberMe: false,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await axios.post('/api/auth/login', {
        email: formData.email,
        password: formData.password,
      });

      const { token, user } = response.data;
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(user));

      // Redirect based on role
      let redirectUrl = `/${locale}/login`;
      switch (user.role) {
        case 'police': redirectUrl = `/${locale}/police/dashboard`; break;
        case 'admin': redirectUrl = `/${locale}/admin/dashboard`; break;
        case 'judge':
        case 'court_staff': redirectUrl = `/${locale}/court/dashboard`; break;
        case 'citizen':
        case 'user': redirectUrl = `/${locale}/citizen/dashboard`; break;
        case 'lawyer': redirectUrl = `/${locale}/lawyer/marketplace`; break;
        default: redirectUrl = `/${locale}/user/dashboard`;
      }
      router.push(redirectUrl);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white">
      <div className="min-h-screen flex items-center justify-center px-4 sm:px-6 lg:px-8 py-20">
        <div className="max-w-6xl w-full grid lg:grid-cols-2 gap-12 items-center">
          {/* Left Side - Branding */}
          <div className="hidden lg:block">
            <div className="bg-gradient-to-br from-blue-950 via-blue-900 to-blue-950 rounded-3xl p-12 h-full flex flex-col justify-center space-y-8 text-white">
              <div>
                <div className="inline-flex items-center space-x-3 mb-8">
                  <div className="w-16 h-16 bg-white rounded-xl flex items-center justify-center shadow-lg">
                    <span className="text-blue-950 font-black text-2xl">A</span>
                  </div>
                  <div>
                    <h2 className="text-3xl font-bold">ATPMS</h2>
                    <p className="text-blue-200 text-sm">Traffic Police Management</p>
                  </div>
                </div>
                <h1 className="text-4xl font-bold mb-6">Welcome Back to ATPMS</h1>
                <p className="text-xl text-blue-100 leading-relaxed">Access your dashboard to manage traffic services, view fines, and stay updated with real-time notifications.</p>
              </div>

              <div className="space-y-6">
                {[
                  { icon: '🔒', title: 'Secure Access', desc: 'Your data is encrypted and protected' },
                  { icon: '⚡', title: 'Real-time Updates', desc: 'Live traffic management insights' },
                  { icon: '📊', title: 'Comprehensive Dashboard', desc: 'Full overview of traffic operations' },
                ].map((item, idx) => (
                  <div key={idx} className="flex items-center space-x-4">
                    <div className="text-4xl">{item.icon}</div>
                    <div>
                      <div className="font-bold text-lg">{item.title}</div>
                      <div className="text-blue-200 text-sm">{item.desc}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Side - Sign In Form */}
          <div className="bg-white rounded-3xl shadow-2xl p-8 md:p-12 border border-blue-100">
            <div className="mb-8">
              <h2 className="text-4xl font-bold text-blue-950 mb-3">Sign In</h2>
              <p className="text-blue-900/60 text-lg">Welcome back to ATPMS</p>
            </div>

            {error && (
              <div className="mb-6 p-4 bg-red-100 border border-red-400 text-red-700 rounded-xl text-sm">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Email Field */}
              <div>
                <label htmlFor="email" className="block text-sm font-bold text-blue-950 mb-3">
                  Email Address
                </label>
                <input
                  id="email"
                  type="email"
                  required
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-4 py-3 bg-blue-50 border-2 border-blue-100 rounded-xl focus:border-blue-950 focus:bg-white focus:ring-2 focus:ring-blue-200 transition-all text-blue-950 placeholder:text-blue-400"
                  placeholder="your.email@example.com"
                />
              </div>

              {/* Password Field */}
              <div>
                <label htmlFor="password" className="block text-sm font-bold text-blue-950 mb-3">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  required
                  value={formData.password}
                  onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                  className="w-full px-4 py-3 bg-blue-50 border-2 border-blue-100 rounded-xl focus:border-blue-950 focus:bg-white focus:ring-2 focus:ring-blue-200 transition-all text-blue-950 placeholder:text-blue-400"
                  placeholder="Enter your password"
                />
              </div>

              {/* Remember Me */}
              <div className="flex items-center justify-between">
                <label className="flex items-center space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.rememberMe}
                    onChange={(e) => setFormData({ ...formData, rememberMe: e.target.checked })}
                    className="w-5 h-5 text-blue-950 border-2 border-blue-300 rounded accent-blue-950"
                  />
                  <span className="text-blue-900 font-medium">Remember me</span>
                </label>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                disabled={loading}
                className="w-full py-4 bg-gradient-to-r from-blue-950 to-blue-900 text-white font-bold rounded-xl hover:shadow-lg transition-all transform hover:scale-105 active:scale-95 shadow-lg text-lg disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
              >
                {loading ? 'Signing In...' : 'Sign In'}
              </button>
            </form>

            {/* Sign Up Link */}
            <div className="mt-8 text-center">
              <p className="text-blue-900">
                Don&apos;t have an account?{' '}
                <Link href={`/${locale}/signup`} className="text-blue-950 font-bold hover:text-blue-900 transition-colors">
                  Create one now
                </Link>
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
