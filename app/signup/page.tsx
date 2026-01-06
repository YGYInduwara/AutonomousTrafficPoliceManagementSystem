'use client';

import Link from 'next/link';
import { useState } from 'react';

export default function SignupPage() {
  const [step, setStep] = useState(1);
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div className="min-h-screen bg-white flex relative overflow-hidden">
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-5">
        <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="signup-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#172554" strokeWidth="0.5"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#signup-grid)" />
        </svg>
      </div>

      {/* Left Side - Form */}
      <div className="w-full lg:w-1/2 flex items-center justify-center p-6 sm:p-12 relative z-10">
        <div className="w-full max-w-lg">
          {/* Logo */}
          <Link href="/" className="inline-flex items-center space-x-3 mb-8">
            <div className="w-12 h-12 bg-blue-950 rounded-2xl flex items-center justify-center">
              <span className="text-white font-black text-xl">A</span>
            </div>
            <span className="text-blue-950 font-bold text-2xl">ATPMS</span>
          </Link>

          {/* Progress Steps */}
          <div className="flex items-center justify-between mb-10">
            {[1, 2, 3].map((s) => (
              <div key={s} className="flex items-center">
                <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm transition-all ${
                  step >= s ? 'bg-blue-950 text-white' : 'bg-blue-100 text-blue-800/40'
                }`}>
                  {step > s ? (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    s
                  )}
                </div>
                {s < 3 && (
                  <div className={`w-16 sm:w-24 h-1 mx-2 rounded-full transition-all ${
                    step > s ? 'bg-blue-950' : 'bg-blue-100'
                  }`}></div>
                )}
              </div>
            ))}
          </div>

          {/* Step Labels */}
          <div className="flex justify-between mb-8 text-sm">
            <span className={step >= 1 ? 'text-blue-950 font-semibold' : 'text-blue-800/40'}>Personal Info</span>
            <span className={step >= 2 ? 'text-blue-950 font-semibold' : 'text-blue-800/40'}>Verification</span>
            <span className={step >= 3 ? 'text-blue-950 font-semibold' : 'text-blue-800/40'}>Complete</span>
          </div>

          {/* Step 1: Personal Info */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-4xl font-black text-blue-950">Create Account</h2>
                <p className="text-blue-800/60 mt-2">Enter your personal details to get started</p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-semibold text-blue-950 mb-2">First Name</label>
                  <input
                    type="text"
                    placeholder="John"
                    className="w-full px-4 py-4 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-blue-950 mb-2">Last Name</label>
                  <input
                    type="text"
                    placeholder="Doe"
                    className="w-full px-4 py-4 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-blue-950 mb-2">NIC Number</label>
                <input
                  type="text"
                  placeholder="200012345678"
                  className="w-full px-4 py-4 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-blue-950 mb-2">Phone Number</label>
                <div className="flex">
                  <span className="inline-flex items-center px-4 bg-blue-100 border-2 border-r-0 border-transparent rounded-l-xl text-blue-950 font-semibold">
                    +94
                  </span>
                  <input
                    type="tel"
                    placeholder="7X XXX XXXX"
                    className="w-full px-4 py-4 bg-blue-50 border-2 border-transparent rounded-r-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-semibold text-blue-950 mb-2">Password</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Create a strong password"
                    className="w-full px-4 py-4 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white transition-all outline-none pr-12"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-blue-800/40 hover:text-blue-950"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  </button>
                </div>
                <div className="flex gap-1 mt-2">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-1 flex-1 rounded-full bg-blue-100"></div>
                  ))}
                </div>
              </div>

              <button
                onClick={() => setStep(2)}
                className="w-full py-4 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors flex items-center justify-center space-x-2 group"
              >
                <span>Continue</span>
                <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </button>
            </div>
          )}

          {/* Step 2: Verification */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-4xl font-black text-blue-950">Verify Identity</h2>
                <p className="text-blue-800/60 mt-2">We've sent a code to your phone number</p>
              </div>

              <div className="bg-blue-50 rounded-2xl p-6 text-center">
                <div className="text-6xl mb-4">📱</div>
                <p className="text-blue-950 font-semibold">OTP sent to +94 7X XXX XX89</p>
                <p className="text-sm text-blue-800/60 mt-1">Didn't receive? Resend in 45s</p>
              </div>

              <div>
                <label className="block text-sm font-semibold text-blue-950 mb-4 text-center">Enter 6-digit code</label>
                <div className="flex justify-center gap-3">
                  {[1, 2, 3, 4, 5, 6].map((i) => (
                    <input
                      key={i}
                      type="text"
                      maxLength={1}
                      className="w-12 h-14 text-center text-2xl font-bold bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 focus:border-blue-950 focus:bg-white transition-all outline-none"
                    />
                  ))}
                </div>
              </div>

              <div className="flex gap-4">
                <button
                  onClick={() => setStep(1)}
                  className="flex-1 py-4 bg-blue-100 text-blue-950 font-bold rounded-xl hover:bg-blue-200 transition-colors"
                >
                  Back
                </button>
                <button
                  onClick={() => setStep(3)}
                  className="flex-1 py-4 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors"
                >
                  Verify
                </button>
              </div>
            </div>
          )}

          {/* Step 3: Complete */}
          {step === 3 && (
            <div className="space-y-6 text-center">
              <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                <svg className="w-12 h-12 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                </svg>
              </div>

              <div>
                <h2 className="text-4xl font-black text-blue-950">Welcome Aboard!</h2>
                <p className="text-blue-800/60 mt-2">Your account has been created successfully</p>
              </div>

              <div className="bg-blue-50 rounded-2xl p-6 text-left">
                <h3 className="font-bold text-blue-950 mb-4">What's next?</h3>
                <ul className="space-y-3">
                  {[
                    'Complete your profile',
                    'Add your vehicles',
                    'Enable notifications',
                    'Explore services'
                  ].map((item, i) => (
                    <li key={i} className="flex items-center space-x-3">
                      <div className="w-6 h-6 bg-blue-950 rounded-full flex items-center justify-center">
                        <span className="text-white text-xs font-bold">{i + 1}</span>
                      </div>
                      <span className="text-blue-800/80">{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Link
                href="/user/dashboard"
                className="w-full py-4 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors flex items-center justify-center space-x-2 group"
              >
                <span>Go to Dashboard</span>
                <svg className="w-5 h-5 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </Link>
            </div>
          )}

          {/* Sign In Link */}
          {step !== 3 && (
            <p className="text-center mt-8 text-blue-800/60">
              Already have an account?{' '}
              <Link href="/login" className="font-semibold text-blue-950 hover:underline">
                Sign in
              </Link>
            </p>
          )}
        </div>
      </div>

      {/* Right Side - Visual */}
      <div className="hidden lg:block lg:w-1/2 bg-blue-950 relative">
        <div className="absolute inset-0">
          <div className="absolute top-20 right-20 w-96 h-96 border border-white/10 rounded-full"></div>
          <div className="absolute bottom-20 left-20 w-64 h-64 border border-white/5 rounded-full"></div>
        </div>

        <div className="relative z-10 h-full flex flex-col justify-center p-12">
          <h2 className="text-5xl font-black text-white leading-tight mb-6">
            Join 500K+
            <span className="block text-blue-200">Sri Lankans</span>
          </h2>
          <p className="text-xl text-blue-100/70 max-w-md leading-relaxed mb-12">
            Managing their traffic services digitally. Start your journey to hassle-free road safety management.
          </p>

          {/* Stats Cards */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-6">
              <div className="text-3xl font-black text-white">2 mins</div>
              <div className="text-blue-200/70 text-sm mt-1">Average signup time</div>
            </div>
            <div className="bg-white/10 backdrop-blur-sm rounded-2xl p-6">
              <div className="text-3xl font-black text-white">100%</div>
              <div className="text-blue-200/70 text-sm mt-1">Secure & encrypted</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}