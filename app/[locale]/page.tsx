'use client'

import Link from 'next/link'
import Image from 'next/image'

export default function LocaleHomePage() {
  return (
    <div className="min-h-screen bg-white overflow-hidden">

      {/* ── TOP NAV BAR ──────────────────────────────────────────────────────── */}
      <nav className="fixed top-0 inset-x-0 z-50 bg-blue-950/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            {/* Logo */}
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 bg-white rounded-xl flex items-center justify-center overflow-hidden">
                <Image src="/logo.png" alt="ATPMS" width={36} height={36} className="w-full h-full object-contain p-0.5" />
              </div>
              <div>
                <span className="text-white font-black text-lg leading-none">ATPMS</span>
                <p className="text-blue-300/60 text-[10px] leading-none mt-0.5 hidden sm:block">Sri Lanka Traffic Police</p>
              </div>
            </div>

            {/* Nav Links */}
            <div className="hidden lg:flex items-center space-x-8">
              {[
                { label: 'Services', href: '#services' },
                { label: 'Portals',  href: '#portals' },
                { label: 'AI Chatbot', href: '/en/ai-chatbot' },
                { label: 'About',    href: '/about' },
                { label: 'Contact',  href: '/contact' },
              ].map((item) => (
                <Link key={item.label} href={item.href} className="text-blue-200/70 hover:text-white text-sm font-medium transition-colors">
                  {item.label}
                </Link>
              ))}
            </div>

            {/* Auth Buttons */}
            <div className="flex items-center space-x-3">
              <Link href="/login" className="hidden sm:inline-flex items-center px-4 py-2 text-blue-200 text-sm font-semibold hover:text-white transition-colors">
                Sign In
              </Link>
              <Link href="/signup" className="inline-flex items-center px-5 py-2 bg-white text-blue-950 text-sm font-bold rounded-lg hover:bg-blue-100 transition-colors">
                Register
              </Link>
            </div>
          </div>
        </div>
      </nav>

      {/* ── HERO SECTION ─────────────────────────────────────────────────────── */}
      <section className="relative min-h-screen flex items-center pt-16">
        {/* Background */}
        <div className="absolute inset-0 bg-blue-950">
          <div className="absolute inset-0 opacity-[0.07]">
            <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="0.5" />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#grid)" />
            </svg>
          </div>
          {/* Glow orbs */}
          <div className="absolute top-1/4 right-1/4 w-[500px] h-[500px] bg-blue-600/15 rounded-full blur-[100px]"></div>
          <div className="absolute bottom-1/4 left-1/4 w-[400px] h-[400px] bg-blue-400/10 rounded-full blur-[80px]"></div>
        </div>

        {/* Animated rings */}
        <div className="absolute top-24 right-12 w-80 h-80 border border-white/5 rounded-full animate-pulse hidden xl:block"></div>
        <div className="absolute top-36 right-24 w-56 h-56 border border-white/5 rounded-full hidden xl:block"></div>

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="grid lg:grid-cols-12 gap-12 items-center">

            {/* ── Left ── */}
            <div className="lg:col-span-7 space-y-8">
              {/* Badge */}
              <div className="inline-flex items-center space-x-2.5 bg-white/8 backdrop-blur-sm border border-white/15 rounded-full px-4 py-2">
                <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse flex-shrink-0"></span>
                <span className="text-blue-100 text-xs font-semibold tracking-widest uppercase">Official Sri Lanka Government Platform</span>
              </div>

              <div>
                <h1 className="text-white">
                  <span className="block text-6xl sm:text-7xl md:text-8xl font-black leading-none tracking-tighter">
                    ATPMS
                  </span>
                  <span className="block text-xl sm:text-2xl md:text-3xl font-light text-blue-200 mt-5 leading-snug max-w-xl">
                    Autonomous Traffic Police
                    <br />
                    <span className="font-semibold text-white">Management System</span>
                  </span>
                </h1>
              </div>

              <p className="text-base sm:text-lg text-blue-100/65 max-w-lg leading-relaxed">
                Sri Lanka&apos;s centralised digital platform for traffic enforcement, fine management, legal proceedings, and citizen services. All secured and verified.
              </p>

              {/* CTA */}
              <div className="flex flex-col sm:flex-row gap-4">
                <Link href="/signup" className="group inline-flex items-center justify-center px-8 py-4 bg-white text-blue-950 font-bold text-base rounded-xl hover:bg-blue-50 transition-all hover:scale-105 hover:shadow-2xl hover:shadow-white/20">
                  Create Citizen Account
                  <svg className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </Link>
                <Link href="/login" className="inline-flex items-center justify-center px-8 py-4 border border-white/25 text-white font-semibold text-base rounded-xl hover:bg-white/8 transition-all">
                  Officer / Staff Login
                </Link>
              </div>

              {/* Stats row */}
              <div className="flex flex-wrap gap-10 pt-8 border-t border-white/10">
                {[
                  { val: '2.8M+', label: 'Fines Processed' },
                  { val: '850K',  label: 'Citizens Enrolled' },
                  { val: '99.9%', label: 'Platform Uptime' },
                  { val: '25+',   label: 'Districts Covered' },
                ].map((s) => (
                  <div key={s.label}>
                    <div className="text-3xl sm:text-4xl font-black text-white">{s.val}</div>
                    <div className="text-blue-300/60 text-xs mt-1 uppercase tracking-widest">{s.label}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* ── Right — floating cards ── */}
            <div className="lg:col-span-5 relative hidden lg:block">
              <div className="relative h-[580px]">

                {/* Fine status card */}
                <div className="absolute top-0 right-0 w-72 bg-white rounded-2xl p-5 shadow-2xl shadow-black/30 transform rotate-2 hover:rotate-0 transition-transform duration-500">
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center space-x-2.5">
                      <div className="w-9 h-9 bg-red-100 rounded-xl flex items-center justify-center">
                        <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                      </div>
                      <span className="font-bold text-blue-950 text-sm">Traffic Fine Notice</span>
                    </div>
                    <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs font-bold rounded-full">PENDING</span>
                  </div>
                  <div className="space-y-2.5">
                    {[
                      { label: 'Fine ID', val: 'TF-2024-08741' },
                      { label: 'Violation', val: 'Speeding — 90km/h' },
                      { label: 'Amount', val: 'LKR 7,500.00' },
                      { label: 'Due Date', val: '2026-03-20' },
                    ].map((r) => (
                      <div key={r.label} className="flex justify-between text-xs">
                        <span className="text-gray-400">{r.label}</span>
                        <span className="font-semibold text-blue-950">{r.val}</span>
                      </div>
                    ))}
                  </div>
                  <button className="mt-4 w-full py-2.5 bg-blue-950 text-white text-xs font-bold rounded-lg hover:bg-blue-900 transition-colors">
                    Pay Fine Now
                  </button>
                </div>

                {/* NIC verified card */}
                <div className="absolute top-52 -left-6 w-64 bg-blue-950 rounded-2xl p-4 shadow-xl border border-blue-800 transform -rotate-3 hover:rotate-0 transition-transform duration-500">
                  <div className="flex items-center space-x-2.5 mb-3">
                    <div className="w-8 h-8 bg-green-500 rounded-lg flex items-center justify-center">
                      <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                    </div>
                    <div>
                      <p className="text-white font-bold text-xs">NIC Verified</p>
                      <p className="text-green-400 text-[10px]">Identity Confirmed</p>
                    </div>
                  </div>
                  <p className="text-blue-200/70 text-xs leading-relaxed">Citizen registration secured via NIC card OCR verification</p>
                </div>

                {/* Lawyer assigned card */}
                <div className="absolute bottom-28 right-6 w-60 bg-gradient-to-br from-blue-100 to-white rounded-2xl p-4 shadow-xl transform rotate-1 hover:rotate-0 transition-transform duration-500">
                  <p className="text-xs text-blue-800/50 font-medium mb-2">LAWYER ASSIGNED</p>
                  <div className="flex items-center space-x-3">
                    <div className="w-9 h-9 bg-blue-950 rounded-full flex items-center justify-center">
                      <span className="text-white text-xs font-bold">PS</span>
                    </div>
                    <div>
                      <p className="font-bold text-blue-950 text-sm">Priya Seneviratne</p>
                      <p className="text-blue-800/50 text-[10px]">Traffic Law Specialist</p>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center space-x-1.5">
                    {[1,2,3,4,5].map(i => (
                      <svg key={i} className="w-3 h-3 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
                        <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                      </svg>
                    ))}
                    <span className="text-[10px] text-blue-800/50 ml-1">5.0 · 120 cases</span>
                  </div>
                </div>

                {/* Emergency */}
                <div className="absolute bottom-0 left-4 bg-white rounded-2xl p-4 shadow-xl border border-gray-100">
                  <div className="text-[10px] text-gray-400 uppercase tracking-wider mb-1">Traffic Police Emergency</div>
                  <div className="text-4xl font-black text-blue-950 leading-none">119</div>
                </div>

              </div>
            </div>
          </div>
        </div>

        {/* Scroll cue */}
        <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex flex-col items-center">
          <div className="w-5 h-8 border border-white/20 rounded-full flex justify-center pt-1.5">
            <div className="w-1 h-2 bg-white/30 rounded-full animate-bounce"></div>
          </div>
        </div>
      </section>

      {/* ── PORTAL ACCESS ────────────────────────────────────────────────────── */}
      <section id="portals" className="py-20 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-14">
            <span className="inline-block text-blue-950 font-bold text-xs uppercase tracking-widest mb-3 border-b-2 border-blue-950 pb-1">
              System Portals
            </span>
            <h2 className="text-4xl sm:text-5xl font-black text-blue-950 leading-tight">
              Choose your portal
            </h2>
            <p className="text-blue-800/50 mt-3 max-w-xl mx-auto">Role based access for every stakeholder in Sri Lanka&apos;s traffic management ecosystem</p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                role: 'Citizen',
                desc: 'Pay fines, access case vaults, hire lawyers, and track violation status',
                link: '/signup',
                linkText: 'Register / Sign In',
                bg: 'bg-blue-950',
                iconColor: 'text-white',
                textColor: 'text-white',
                subColor: 'text-blue-200/70',
                btnBg: 'bg-white text-blue-950 hover:bg-blue-100',
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                ),
                features: ['Pay fines online', 'Case vault access', 'Hire a lawyer', 'Document storage'],
              },
              {
                role: 'Police Officer',
                desc: 'Issue fines, manage duty assignments, verify licenses and monitor records',
                link: '/login',
                linkText: 'Officer Login',
                bg: 'bg-blue-100',
                iconColor: 'text-blue-950',
                textColor: 'text-blue-950',
                subColor: 'text-blue-800/60',
                btnBg: 'bg-blue-950 text-white hover:bg-blue-900',
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                ),
                features: ['Issue traffic fines', 'License verification', 'Duty scheduling', 'Incident reporting'],
              },
              {
                role: 'Court & Legal',
                desc: 'Manage hearings, verdicts, appeals and court schedules for traffic cases',
                link: '/login',
                linkText: 'Court Login',
                bg: 'bg-blue-950',
                iconColor: 'text-white',
                textColor: 'text-white',
                subColor: 'text-blue-200/70',
                btnBg: 'bg-white text-blue-950 hover:bg-blue-100',
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
                ),
                features: ['Schedule hearings', 'Issue verdicts', 'Manage appeals', 'Case analytics'],
              },
              {
                role: 'Lawyer',
                desc: 'Join the marketplace, manage client cases, collaborate via AI-powered tools',
                link: '/login',
                linkText: 'Lawyer Login',
                bg: 'bg-blue-200/50',
                iconColor: 'text-blue-950',
                textColor: 'text-blue-950',
                subColor: 'text-blue-800/60',
                btnBg: 'bg-blue-950 text-white hover:bg-blue-900',
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                ),
                features: ['Marketplace listing', 'Client chat', 'AI legal assist', 'Document drafting'],
              },
            ].map((portal) => (
              <div key={portal.role} className={`${portal.bg} rounded-3xl p-7 flex flex-col justify-between group hover:-translate-y-1 transition-all duration-300`}>
                <div>
                  <div className="w-12 h-12 bg-white/15 rounded-2xl flex items-center justify-center mb-5">
                    <svg className={`w-6 h-6 ${portal.iconColor}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      {portal.icon}
                    </svg>
                  </div>
                  <h3 className={`text-xl font-bold ${portal.textColor} mb-2`}>{portal.role}</h3>
                  <p className={`text-sm ${portal.subColor} leading-relaxed mb-5`}>{portal.desc}</p>
                  <ul className="space-y-2">
                    {portal.features.map((f) => (
                      <li key={f} className={`flex items-center space-x-2 text-xs ${portal.subColor}`}>
                        <div className="w-1.5 h-1.5 rounded-full bg-current flex-shrink-0"></div>
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Link href={portal.link} className={`mt-6 inline-flex items-center justify-center w-full py-3 rounded-xl text-sm font-bold transition-colors ${portal.btnBg}`}>
                  {portal.linkText}
                  <svg className="w-4 h-4 ml-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </Link>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── KEY FEATURES — BENTO GRID ─────────────────────────────────────────── */}
      <section id="services" className="py-20 px-4 sm:px-6 lg:px-8 bg-blue-950 relative overflow-hidden">
        <div className="absolute inset-0">
          <div className="absolute top-0 right-0 w-[500px] h-[500px] bg-blue-800/20 rounded-full blur-[120px]"></div>
          <div className="absolute bottom-0 left-0 w-[400px] h-[400px] bg-blue-600/10 rounded-full blur-[100px]"></div>
        </div>
        <div className="max-w-7xl mx-auto relative z-10">
          <div className="mb-14">
            <span className="inline-block text-blue-300 font-bold text-xs uppercase tracking-widest mb-3">Platform Capabilities</span>
            <h2 className="text-4xl sm:text-5xl font-black text-white leading-tight">
              Everything in one
              <span className="text-blue-300"> secure system</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">

            {/* Large — Fine Management */}
            <div className="lg:col-span-2 bg-white/5 border border-white/10 rounded-3xl p-8 flex flex-col justify-between group hover:bg-white/8 transition-all">
              <div>
                <div className="w-12 h-12 bg-white/10 rounded-2xl flex items-center justify-center mb-5">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                  </svg>
                </div>
                <h3 className="text-2xl font-bold text-white mb-3">End to End Fine Management</h3>
                <p className="text-blue-200/60 leading-relaxed max-w-lg">
                  Officers issue digitally signed fines in the field. Citizens receive instant notifications, pay securely online, and track payment status eliminating queues and paperwork.
                </p>
              </div>
              <div className="mt-6 grid grid-cols-3 gap-3">
                {['Issue Fine', 'Notify Citizen', 'Online Payment'].map((step, i) => (
                  <div key={step} className="bg-white/8 rounded-xl px-3 py-2.5">
                    <div className="text-[10px] text-blue-300/50 mb-1">Step {i + 1}</div>
                    <div className="text-white text-xs font-semibold">{step}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* NIC Verification */}
            <div className="bg-white rounded-3xl p-7 flex flex-col justify-between group hover:-translate-y-1 transition-all duration-300">
              <div>
                <div className="w-12 h-12 bg-green-100 rounded-2xl flex items-center justify-center mb-5">
                  <svg className="w-6 h-6 text-green-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2" />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-blue-950 mb-2">NIC OCR Verification</h3>
                <p className="text-blue-800/60 text-sm leading-relaxed">
                  Citizens verify identity by capturing their National ID card. AI powered OCR extracts and validates the NIC number before account creation.
                </p>
              </div>
              <div className="mt-5 flex items-center space-x-2 text-xs text-green-700 font-semibold">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span>Tesseract.js powered · Real-time match</span>
              </div>
            </div>

            {/* Lawyer Marketplace */}
            <div className="bg-blue-200/20 border border-white/10 rounded-3xl p-7 group hover:bg-blue-200/25 transition-all">
              <div className="w-12 h-12 bg-white/15 rounded-2xl flex items-center justify-center mb-5">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Lawyer Marketplace</h3>
              <p className="text-blue-200/60 text-sm leading-relaxed">
                Find and hire registered traffic law specialists. View ratings, specializations, and hourly rates. Connect directly through the platform.
              </p>
            </div>

            {/* AI Legal Assistant */}
            <div className="bg-white/5 border border-white/10 rounded-3xl p-7 group hover:bg-white/8 transition-all">
              <div className="w-12 h-12 bg-purple-500/20 rounded-2xl flex items-center justify-center mb-5">
                <svg className="w-6 h-6 text-purple-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17H3a2 2 0 01-2-2V5a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2h-2M9 9h6M9 13h3" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-white mb-2">AI Legal Assistant</h3>
              <p className="text-blue-200/60 text-sm leading-relaxed">
                Flan-T5 powered RAG legal assistant answers Sri Lankan traffic law queries using vetted legal knowledge available to citizens and lawyers in case vaults.
              </p>
            </div>

            {/* Court System */}
            <div className="bg-white/5 border border-white/10 rounded-3xl p-7 group hover:bg-white/8 transition-all">
              <div className="w-12 h-12 bg-amber-500/20 rounded-2xl flex items-center justify-center mb-5">
                <svg className="w-6 h-6 text-amber-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
                </svg>
              </div>
              <h3 className="text-xl font-bold text-white mb-2">Integrated Court Module</h3>
              <p className="text-blue-200/60 text-sm leading-relaxed">
                Judges and court staff schedule hearings, record verdicts, manage appeals, and monitor live dashboards of all traffic cases.
              </p>
            </div>

          </div>
        </div>
      </section>

      {/* ── HOW IT WORKS ─────────────────────────────────────────────────────── */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <span className="inline-block text-blue-950 font-bold text-xs uppercase tracking-widest mb-3">For Citizens</span>
            <h2 className="text-4xl sm:text-5xl font-black text-blue-950 leading-tight">
              Get started in <span className="text-blue-200">4 steps</span>
            </h2>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                n: '01',
                title: 'Create Account',
                desc: 'Register with your name, email, and NIC number',
                icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />,
              },
              {
                n: '02',
                title: 'Verify NIC',
                desc: 'Capture your National Identity Card and OCR confirms your identity',
                icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0" />,
              },
              {
                n: '03',
                title: 'Access Services',
                desc: 'View fines, enter case vaults, hire lawyers, chat with AI',
                icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />,
              },
              {
                n: '04',
                title: 'Pay & Resolve',
                desc: 'Pay fines securely online or contest via the court system',
                icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />,
              },
            ].map((step, idx) => (
              <div key={step.n} className="relative group">
                <div className="bg-blue-950 rounded-3xl p-7 h-full hover:-translate-y-1 transition-all duration-300">
                  <div className="text-7xl font-black text-blue-800/30 absolute top-3 right-4 leading-none select-none">{step.n}</div>
                  <div className="relative z-10">
                    <div className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center mb-5 group-hover:scale-110 transition-transform">
                      <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        {step.icon}
                      </svg>
                    </div>
                    <h3 className="text-lg font-bold text-white mb-2">{step.title}</h3>
                    <p className="text-blue-300/50 text-sm leading-relaxed">{step.desc}</p>
                  </div>
                </div>
                {idx < 3 && (
                  <div className="hidden lg:block absolute top-1/2 -right-3 w-6 h-0.5 bg-blue-200/20 z-10"></div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── IMPACT STATS ─────────────────────────────────────────────────────── */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-blue-50">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div>
              <span className="inline-block text-blue-950 font-bold text-xs uppercase tracking-widest mb-4 border-l-4 border-blue-950 pl-3">National Impact</span>
              <h2 className="text-4xl sm:text-5xl font-black text-blue-950 leading-tight mb-5">
                Transforming road safety
                <span className="block text-blue-300">across Sri Lanka</span>
              </h2>
              <p className="text-blue-800/60 leading-relaxed mb-8 max-w-lg">
                Since deployment, ATPMS has digitized Sri Lanka&apos;s traffic enforcement and reduced processing times by 90% and virtually eliminating manual paperwork.
              </p>
              <div className="flex flex-wrap gap-4">
                {['Government Verified', 'ISO 27001 Compliant', '256-bit Encryption'].map((badge) => (
                  <span key={badge} className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-blue-950/8 rounded-full text-xs font-semibold text-blue-950">
                    <svg className="w-3 h-3 text-green-600" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    <span>{badge}</span>
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {[
                { val: '850K+', label: 'Citizens Registered', bg: 'bg-blue-950', textColor: 'text-white', labelColor: 'text-blue-200' },
                { val: '2.8M',  label: 'Fines Processed',    bg: 'bg-white',     textColor: 'text-blue-950', labelColor: 'text-blue-800/60' },
                { val: '1,200+',label: 'Officers on System', bg: 'bg-white',     textColor: 'text-blue-950', labelColor: 'text-blue-800/60' },
                { val: '99.9%', label: 'Platform Uptime',    bg: 'bg-blue-950',  textColor: 'text-white',    labelColor: 'text-blue-200' },
              ].map((s) => (
                <div key={s.label} className={`${s.bg} rounded-3xl p-8 text-center shadow-sm`}>
                  <div className={`text-4xl sm:text-5xl font-black ${s.textColor} mb-2`}>{s.val}</div>
                  <div className={`text-sm font-medium ${s.labelColor}`}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── LIVE VIOLATIONS FEED ─────────────────────────────────────────────── */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-14 items-center">
            {/* Text */}
            <div>
              <span className="inline-block text-blue-950 font-bold text-xs uppercase tracking-widest mb-4">Real time Enforcement</span>
              <h2 className="text-4xl sm:text-5xl font-black text-blue-950 leading-tight mb-5">
                Live traffic enforcement
                <span className="block text-blue-300">across the island</span>
              </h2>
              <p className="text-blue-800/60 leading-relaxed mb-8 max-w-lg">
                Police officers issue digitally signed citations from the field. The system instantly notifies citizens, updates records, and flags overdue payments. All in real time.
              </p>
              <div className="space-y-4">
                {[
                  'Instant citizen fine notification via SMS & app',
                  'GPS tagged violation records with officer details',
                  'Automated payment reminders and escalations',
                  'Court ready digital case evidence chain',
                ].map((item) => (
                  <div key={item} className="flex items-start space-x-3">
                    <div className="w-5 h-5 bg-blue-950 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                      <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <span className="text-blue-950 text-sm">{item}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Live feed card */}
            <div className="bg-white border border-blue-100 rounded-3xl p-7 shadow-xl shadow-blue-950/5">
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-lg font-bold text-blue-950">Recent Violations</h3>
                <span className="flex items-center space-x-1.5 px-3 py-1 bg-green-100 rounded-full">
                  <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse"></span>
                  <span className="text-green-700 text-xs font-semibold">System Live</span>
                </span>
              </div>

              <div className="space-y-3">
                {[
                  { type: 'Speeding',        loc: 'Galle Road, Colombo 3',      badge: 'bg-red-100 text-red-700',    status: 'Fine Issued' },
                  { type: 'No Helmet',       loc: 'Kandy Peradeniya Road',    badge: 'bg-amber-100 text-amber-700',status: 'Notified' },
                  { type: 'Signal Violation',loc: 'Dehiwala Junction',           badge: 'bg-blue-100 text-blue-700',  status: 'Court Pending' },
                  { type: 'DUI : Alcohol',   loc: 'Matara Southern Expressway', badge: 'bg-red-100 text-red-700',    status: 'Arrested' },
                ].map((v, i) => (
                  <div key={i} className="flex items-center justify-between p-3.5 bg-blue-50 rounded-2xl">
                    <div className="flex items-center space-x-3">
                      <div className="w-9 h-9 bg-blue-950 rounded-xl flex items-center justify-center flex-shrink-0">
                        <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                      </div>
                      <div>
                        <div className="font-bold text-blue-950 text-sm">{v.type}</div>
                        <div className="text-blue-800/50 text-xs">{v.loc}</div>
                      </div>
                    </div>
                    <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${v.badge}`}>{v.status}</span>
                  </div>
                ))}
              </div>

              <div className="mt-5 pt-5 border-t border-blue-100 text-center">
                <p className="text-blue-800/40 text-xs">Sample data for demonstration. Live data is access controlled</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── TRUST / SECURITY ─────────────────────────────────────────────────── */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 bg-blue-950">
        <div className="max-w-7xl mx-auto">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 text-center">
            {[
              { icon: '🏛️', title: 'Government Verified', desc: 'Authorised by Sri Lanka Traffic Police & Ministry of Transport' },
              { icon: '🔐', title: 'Bank-Level Security', desc: '256 bit TLS encryption, JWT auth, and role based access control' },
              { icon: '🤖', title: 'AI Powered', desc: 'NIC OCR verification, legal assist, and document intelligence built in' },
              { icon: '⚖️', title: 'Court Integrated', desc: 'Digital evidence chain from officer to court for legally admissible' },
            ].map((item) => (
              <div key={item.title} className="flex flex-col items-center">
                <div className="text-4xl mb-3">{item.icon}</div>
                <h4 className="font-bold text-white text-sm mb-1.5">{item.title}</h4>
                <p className="text-blue-300/50 text-xs leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ──────────────────────────────────────────────────────────────── */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-white relative overflow-hidden">
        <div className="absolute inset-0 opacity-[0.03]">
          <svg className="w-full h-full"><defs><pattern id="dots" width="30" height="30" patternUnits="userSpaceOnUse"><circle cx="15" cy="15" r="1" fill="#172554"/></pattern></defs><rect width="100%" height="100%" fill="url(#dots)"/></svg>
        </div>
        <div className="max-w-4xl mx-auto relative z-10">
          <div className="bg-blue-950 rounded-[2.5rem] p-10 sm:p-14 text-center relative overflow-hidden">
            <div className="absolute top-0 left-0 w-72 h-72 bg-blue-800/25 rounded-full blur-3xl"></div>
            <div className="absolute bottom-0 right-0 w-72 h-72 bg-blue-900/40 rounded-full blur-3xl"></div>
            <div className="relative z-10">
              <div className="inline-flex items-center space-x-2 bg-white/10 border border-white/15 rounded-full px-4 py-1.5 mb-6">
                <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
                <span className="text-blue-200 text-xs font-semibold tracking-wide">Platform Online All Systems Operational</span>
              </div>
              <h2 className="text-4xl sm:text-5xl font-black text-white leading-tight mb-4">
                Ready to go digital?
                <span className="block text-blue-200">Register free today.</span>
              </h2>
              <p className="text-blue-100/60 max-w-xl mx-auto mb-9 leading-relaxed">
                Join hundreds of thousands of Sri Lankans who manage their traffic services online, safely, securely, and without the queues.
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link href="/signup" className="inline-flex items-center justify-center px-9 py-4 bg-white text-blue-950 font-bold rounded-xl hover:bg-blue-100 transition-all hover:scale-105 shadow-2xl shadow-black/20 group">
                  Create Citizen Account Free
                  <svg className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </Link>
                <Link href="/login" className="inline-flex items-center justify-center px-9 py-4 border border-white/25 text-white font-semibold rounded-xl hover:bg-white/8 transition-all">
                  Staff / Officer Login
                </Link>
              </div>
              <div className="flex flex-wrap justify-center gap-8 mt-10 pt-8 border-t border-white/10">
                {[
                  { icon: 'M5 13l4 4L19 7', label: 'Free for citizens' },
                  { icon: 'M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z', label: '100% Secure' },
                  { icon: 'M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z', label: '24/7 Available' },
                  { icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z', label: 'Gov. Verified' },
                ].map((b) => (
                  <div key={b.label} className="flex items-center space-x-2 text-blue-200/60">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={b.icon} />
                    </svg>
                    <span className="text-sm">{b.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── FOOTER ───────────────────────────────────────────────────────────── */}
      <footer className="bg-blue-950 border-t border-white/8 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="grid md:grid-cols-4 gap-10 mb-10">
            {/* Brand */}
            <div className="md:col-span-1">
              <div className="flex items-center space-x-2.5 mb-4">
                <div className="w-9 h-9 bg-white rounded-xl flex items-center justify-center overflow-hidden">
                  <Image src="/logo.png" alt="ATPMS" width={36} height={36} className="w-full h-full object-contain p-0.5" />
                </div>
                <span className="text-white font-black text-lg">ATPMS</span>
              </div>
              <p className="text-blue-300/50 text-xs leading-relaxed">
                Autonomous Traffic Police Management System — Sri Lanka&apos;s official digital enforcement platform.
              </p>
              <div className="mt-4 flex space-x-1.5">
                <span className="px-2 py-1 bg-white/5 rounded-md text-[10px] text-blue-300/50 font-mono">v2.4.0</span>
                <span className="px-2 py-1 bg-green-500/15 rounded-md text-[10px] text-green-400 font-medium">● Operational</span>
              </div>
            </div>

            {/* Citizens */}
            <div>
              <h4 className="text-white font-bold text-sm mb-4">Citizens</h4>
              <ul className="space-y-2.5">
                {[
                  { label: 'Register', href: '/signup' },
                  { label: 'Pay Fines', href: '/login' },
                  { label: 'View Case Vault', href: '/login' },
                  { label: 'Hire a Lawyer', href: '/login' },
                  { label: 'Legal AI Assistant', href: '/login' },
                ].map((l) => (
                  <li key={l.label}><Link href={l.href} className="text-blue-300/50 hover:text-white text-xs transition-colors">{l.label}</Link></li>
                ))}
              </ul>
            </div>

            {/* Professionals */}
            <div>
              <h4 className="text-white font-bold text-sm mb-4">Professionals</h4>
              <ul className="space-y-2.5">
                {['Police Officer Portal', 'Court / Judge Portal', 'Lawyer Dashboard', 'Admin Console', 'Analytics'].map((l) => (
                  <li key={l}><Link href="/login" className="text-blue-300/50 hover:text-white text-xs transition-colors">{l}</Link></li>
                ))}
              </ul>
            </div>

            {/* Legal */}
            <div>
              <h4 className="text-white font-bold text-sm mb-4">Legal & Support</h4>
              <ul className="space-y-2.5">
                {[
                  { label: 'Privacy Policy', href: '/contact' },
                  { label: 'Terms of Use', href: '/contact' },
                  { label: 'Data Protection', href: '/about' },
                  { label: 'Contact Support', href: '/contact' },
                  { label: 'FAQ', href: '/contact#faq' },
                ].map((l) => (
                  <li key={l.label}><Link href={l.href} className="text-blue-300/50 hover:text-white text-xs transition-colors">{l.label}</Link></li>
                ))}
              </ul>
              <div className="mt-6 p-3 bg-white/5 rounded-xl">
                <p className="text-blue-300/50 text-[10px] mb-1">Traffic Police Emergency</p>
                <p className="text-white font-black text-2xl leading-none">119</p>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-white/8 flex flex-col sm:flex-row items-center justify-between gap-4">
            <p className="text-blue-300/40 text-xs">© 2026 ATPMS · Sri Lanka Police Department of Traffic. All rights reserved.</p>
            <p className="text-blue-300/30 text-xs">Developed under the Digital Sri Lanka Initiative · Ministry of Public Security</p>
          </div>
        </div>
      </footer>

    </div>
  )
}
