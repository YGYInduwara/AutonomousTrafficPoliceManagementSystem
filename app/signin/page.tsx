'use client';

import { useState } from 'react';
import Link from 'next/link';
import { signIn } from 'next-auth/react';

export default function SignInPage() {
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    rememberMe: false,
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    signIn('credentials', {
      email: formData.email,
      password: formData.password,
      redirect: true,
      callbackUrl: '/dashboard'
    });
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
                    <span className="text-3xl">🐾</span>
                  </div>
                  <div>
                    <h2 className="text-3xl font-bold">WOOFY</h2>
                    <p className="text-blue-200 text-sm">Canine Health AI</p>
                  </div>
                </div>
                <h1 className="text-4xl font-bold mb-6">Welcome Back to Your Dog's Health Center</h1>
                <p className="text-xl text-blue-100 leading-relaxed">Access your dog's health dashboard and continue managing their wellness with our AI-powered system.</p>
              </div>

              <div className="space-y-6">
                {[
                  { icon: '🔒', title: 'Secure Access', desc: 'Your data is encrypted and protected' },
                  { icon: '⚡', title: 'Instant Results', desc: 'AI-powered health analysis in seconds' },
                  { icon: '🏥', title: 'Expert Vetted', desc: 'Approved by veterinary professionals' },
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

              <div className="pt-8 border-t border-blue-800">
                <p className="text-blue-100 text-sm mb-4">
                  "WOOFY has been a game changer for monitoring my dog's health. The AI insights are incredibly accurate!"
                </p>
                <div className="flex items-center space-x-3">
                  <div className="w-12 h-12 bg-white/20 rounded-full flex items-center justify-center text-white font-bold">SJ</div>
                  <div>
                    <div className="text-white font-bold">Sarah Johnson</div>
                    <div className="text-blue-300 text-sm">Dog Owner, SF</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Side - Sign In Form */}
          <div className="bg-white rounded-3xl shadow-2xl p-8 md:p-12 border border-blue-100">
            <div className="mb-8">
              <h2 className="text-4xl font-bold text-blue-950 mb-3">Sign In</h2>
              <p className="text-blue-900/60 text-lg">Welcome back to WOOFY</p>
            </div>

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

              {/* Remember Me & Forgot Password */}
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
                <Link href="/forgot-password" className="text-blue-600 font-bold hover:text-blue-700 transition-colors">
                  Forgot?
                </Link>
              </div>

              {/* Submit Button */}
              <button
                type="submit"
                className="w-full py-4 bg-gradient-to-r from-blue-950 to-blue-900 text-white font-bold rounded-xl hover:shadow-lg transition-all transform hover:scale-105 active:scale-95 shadow-lg text-lg"
              >
                Sign In
              </button>

              {/* Divider */}
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t-2 border-blue-200"></div>
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="px-4 bg-white text-blue-900 font-medium">Or continue with</span>
                </div>
              </div>

              {/* Social Login */}
              <div className="grid grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => signIn('google', { callbackUrl: '/dashboard' })}
                  className="flex items-center justify-center space-x-2 py-3 border-2 border-blue-200 rounded-xl hover:bg-blue-50 transition-colors font-medium text-blue-950"
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                  </svg>
                  <span>Google</span>
                </button>
                <button
                  type="button"
                  className="flex items-center justify-center space-x-2 py-3 border-2 border-blue-200 rounded-xl hover:bg-blue-50 transition-colors font-medium text-blue-950"
                >
                  <svg className="w-5 h-5 text-blue-600" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                  </svg>
                  <span>Facebook</span>
                </button>
              </div>
            </form>

            {/* Sign Up Link */}
            <div className="mt-8 text-center">
              <p className="text-blue-900">
                Don't have an account?{' '}
                <Link href="/signup" className="text-blue-950 font-bold hover:text-blue-900 transition-colors">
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
