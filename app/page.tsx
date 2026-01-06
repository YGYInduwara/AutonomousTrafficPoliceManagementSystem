import Link from 'next/link';
<<<<<<< HEAD
import { ShieldCheck, Gavel, User, ArrowRight, FileText, Video, Radio, Smartphone } from 'lucide-react';

export default function HomePage() {
  return (
    <div className="min-h-screen bg-slate-50">

      {/* Hero Section */}
      <section className="bg-blue-950 text-white relative overflow-hidden">
        {/* Abstract Background */}
        <div className="absolute inset-0 opacity-10">
          <svg className="w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d="M0 100 C 20 0 50 0 100 100 Z" fill="white" />
          </svg>
        </div>

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-24 relative z-10 flex flex-col items-center text-center">
          <div className="inline-flex items-center space-x-2 bg-blue-900/50 backdrop-blur-sm px-4 py-2 rounded-full border border-blue-700/50 mb-8">
            <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
            <span className="text-blue-100 text-sm font-medium tracking-wide font-mono">SYSTEM OPERATIONAL</span>
          </div>

          <h1 className="text-5xl md:text-7xl font-black tracking-tight mb-6">
            ATPMS
            <span className="block text-2xl md:text-4xl font-light text-blue-300 mt-2">
              Autonomous Traffic Police Management System
            </span>
          </h1>

          <p className="max-w-2xl text-xl text-blue-200/80 mb-12 leading-relaxed">
            A secure, AI-powered platform for traffic enforcement, evidence management, and legal processing.
          </p>

          {/* Quick Stats Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 w-full max-w-4xl opacity-80 mb-12">
            <div className="bg-white/5 border border-white/10 p-4 rounded-xl backdrop-blur-sm">
              <div className="text-2xl font-bold font-mono">24/7</div>
              <div className="text-xs text-blue-300 uppercase tracking-wider">Monitoring</div>
            </div>
            <div className="bg-white/5 border border-white/10 p-4 rounded-xl backdrop-blur-sm">
              <div className="text-2xl font-bold font-mono">AI</div>
              <div className="text-xs text-blue-300 uppercase tracking-wider">Verification</div>
            </div>
            <div className="bg-white/5 border border-white/10 p-4 rounded-xl backdrop-blur-sm">
              <div className="text-2xl font-bold font-mono">100%</div>
              <div className="text-xs text-blue-300 uppercase tracking-wider">Digital</div>
            </div>
            <div className="bg-white/5 border border-white/10 p-4 rounded-xl backdrop-blur-sm">
              <div className="text-2xl font-bold font-mono">Secure</div>
              <div className="text-xs text-blue-300 uppercase tracking-wider">Vaults</div>
=======

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white overflow-hidden">

      {/* Section 1: Hero Section - Diagonal Split Design */}
      <section className="relative min-h-screen flex items-center">
        {/* Background Pattern */}
        <div className="absolute inset-0 bg-blue-950">
          <div className="absolute inset-0 opacity-10">
            <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="0.5"/>
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#grid)" />
            </svg>
          </div>
        </div>

        {/* Floating Circles */}
        <div className="absolute top-20 right-20 w-96 h-96 border border-blue-100/20 rounded-full animate-pulse hidden lg:block"></div>
        <div className="absolute bottom-40 left-10 w-64 h-64 border border-blue-100/10 rounded-full hidden lg:block"></div>
        <div className="absolute top-1/2 right-1/3 w-32 h-32 bg-blue-100/5 rounded-full blur-2xl"></div>

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
          <div className="grid lg:grid-cols-12 gap-8 items-center">
            {/* Left Content */}
            <div className="lg:col-span-7 space-y-8">
              <div className="inline-flex items-center space-x-2 bg-white/10 backdrop-blur-sm border border-white/20 rounded-full px-4 py-2">
                <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
                <span className="text-blue-100 text-sm font-medium tracking-wide">OFFICIAL GOVERNMENT PLATFORM</span>
              </div>

              <h1 className="text-white">
                <span className="block text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-black leading-none tracking-tight">
                  ATPMS
                </span>
                <span className="block text-2xl sm:text-3xl md:text-4xl font-light text-blue-200 mt-4 leading-snug">
                  Advanced Traffic Police
                </span>
                <span className="block text-2xl sm:text-3xl md:text-4xl font-light text-blue-200 leading-snug">
                  Management System
                </span>
              </h1>

              <p className="text-lg sm:text-xl text-blue-100/80 max-w-xl leading-relaxed">
                Revolutionizing road safety across Sri Lanka with digital-first solutions. 
                Manage licenses, pay fines, and report violations—all in one secure platform.
              </p>

              <div className="flex flex-col sm:flex-row gap-4">
                <Link href="/signup" className="group relative inline-flex items-center justify-center px-8 py-4 bg-white text-blue-950 font-bold text-lg rounded-xl overflow-hidden transition-all hover:scale-105 hover:shadow-2xl hover:shadow-white/20">
                  <span className="relative z-10 flex items-center">
                    Get Started
                    <svg className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                    </svg>
                  </span>
                </Link>
                <Link href="/about" className="inline-flex items-center justify-center px-8 py-4 border-2 border-white/30 text-white font-semibold text-lg rounded-xl hover:bg-white/10 transition-all">
                  Learn More
                </Link>
              </div>

              {/* Stats Row */}
              <div className="flex flex-wrap gap-8 pt-8 border-t border-white/10">
                <div>
                  <div className="text-4xl sm:text-5xl font-black text-white">500K<span className="text-blue-200">+</span></div>
                  <div className="text-blue-200/70 text-sm mt-1 uppercase tracking-wider">Active Users</div>
                </div>
                <div>
                  <div className="text-4xl sm:text-5xl font-black text-white">2.5M</div>
                  <div className="text-blue-200/70 text-sm mt-1 uppercase tracking-wider">Cases Resolved</div>
                </div>
                <div>
                  <div className="text-4xl sm:text-5xl font-black text-white">99.9<span className="text-blue-200">%</span></div>
                  <div className="text-blue-200/70 text-sm mt-1 uppercase tracking-wider">Uptime</div>
                </div>
              </div>
            </div>

            {/* Right Content - Floating Cards */}
            <div className="lg:col-span-5 relative hidden lg:block">
              <div className="relative h-[600px]">
                {/* Main Card */}
                <div className="absolute top-0 right-0 w-80 bg-white rounded-3xl p-6 shadow-2xl transform rotate-3 hover:rotate-0 transition-transform duration-500">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-blue-950 rounded-xl flex items-center justify-center">
                        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                        </svg>
                      </div>
                      <span className="font-bold text-blue-950">License Status</span>
                    </div>
                    <span className="px-3 py-1 bg-green-100 text-green-700 text-xs font-bold rounded-full">VALID</span>
                  </div>
                  <div className="space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">License No</span>
                      <span className="font-semibold text-blue-950">B-1234567</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Expiry Date</span>
                      <span className="font-semibold text-blue-950">2028-12-31</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-gray-500">Categories</span>
                      <span className="font-semibold text-blue-950">A, B, C</span>
                    </div>
                  </div>
                </div>

                {/* Alert Card */}
                <div className="absolute top-40 -left-10 w-72 bg-blue-950 rounded-2xl p-5 shadow-xl transform -rotate-6 hover:rotate-0 transition-transform duration-500 border border-blue-800">
                  <div className="flex items-center space-x-3 mb-4">
                    <div className="w-8 h-8 bg-white/10 rounded-lg flex items-center justify-center">
                      <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                      </svg>
                    </div>
                    <span className="text-white font-semibold text-sm">New Notification</span>
                  </div>
                  <p className="text-blue-100 text-sm">Your fine payment has been processed successfully!</p>
                </div>

                {/* Quick Action Card */}
                <div className="absolute bottom-20 right-10 w-64 bg-gradient-to-br from-blue-100 to-white rounded-2xl p-5 shadow-xl transform rotate-2 hover:rotate-0 transition-transform duration-500">
                  <div className="text-blue-950 font-bold mb-3">Quick Actions</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button className="p-3 bg-blue-950 rounded-xl text-white text-xs font-medium hover:bg-blue-900 transition-colors">Pay Fine</button>
                    <button className="p-3 bg-blue-950 rounded-xl text-white text-xs font-medium hover:bg-blue-900 transition-colors">Report</button>
                  </div>
                </div>

                {/* Emergency Badge */}
                <div className="absolute bottom-0 left-0 bg-white rounded-2xl p-4 shadow-xl">
                  <div className="text-xs text-gray-500 uppercase tracking-wider mb-1">Emergency</div>
                  <div className="text-4xl font-black text-blue-950">119</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Scroll Indicator */}
        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center">
          <span className="text-blue-200/50 text-xs uppercase tracking-widest mb-2">Scroll</span>
          <div className="w-6 h-10 border-2 border-blue-200/30 rounded-full flex justify-center pt-2">
            <div className="w-1.5 h-3 bg-blue-200/50 rounded-full animate-bounce"></div>
          </div>
        </div>
      </section>

      {/* Section 2: Services - Bento Grid */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-white relative">
        <div className="max-w-7xl mx-auto">
          {/* Section Header */}
          <div className="max-w-2xl mb-16">
            <span className="inline-block text-blue-950 font-bold text-sm uppercase tracking-widest mb-4 border-l-4 border-blue-950 pl-4">
              Our Services
            </span>
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black text-blue-950 leading-tight">
              Everything you need,
              <span className="block text-blue-200">simplified.</span>
            </h2>
          </div>

          {/* Bento Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 auto-rows-[200px]">
            {/* Large Card - License Verification */}
            <div className="md:col-span-2 md:row-span-2 bg-blue-950 rounded-3xl p-8 flex flex-col justify-between relative overflow-hidden group">
              <div className="absolute top-0 right-0 w-64 h-64 bg-blue-800/30 rounded-full blur-3xl transform translate-x-1/2 -translate-y-1/2"></div>
              <div className="relative z-10">
                <div className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center mb-6">
                  <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </div>
                <h3 className="text-3xl sm:text-4xl font-bold text-white mb-4">License Verification</h3>
                <p className="text-blue-100/70 text-lg max-w-md leading-relaxed">
                  Instantly verify any driving license with our real-time digital verification system. Secure, fast, and official.
                </p>
              </div>
              <Link href="/verify" className="relative z-10 inline-flex items-center text-white font-semibold group-hover:translate-x-2 transition-transform">
                Verify Now
                <svg className="w-5 h-5 ml-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </Link>
            </div>

            {/* Pay Fines Card */}
            <div className="bg-blue-100 rounded-3xl p-6 flex flex-col justify-between group hover:bg-blue-950 transition-colors duration-500">
              <div className="w-12 h-12 bg-blue-950 group-hover:bg-white rounded-xl flex items-center justify-center transition-colors">
                <svg className="w-6 h-6 text-white group-hover:text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                </svg>
              </div>
              <div>
                <h3 className="text-xl font-bold text-blue-950 group-hover:text-white transition-colors">Pay Fines</h3>
                <p className="text-blue-800/60 group-hover:text-blue-100/60 text-sm mt-1 transition-colors">Instant online payments</p>
              </div>
            </div>

            {/* Report Violations Card */}
            <div className="bg-gradient-to-br from-blue-950 to-blue-900 rounded-3xl p-6 flex flex-col justify-between">
              <div className="w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div>
                <h3 className="text-xl font-bold text-white">Report Violations</h3>
                <p className="text-blue-200/60 text-sm mt-1">Help keep roads safe</p>
              </div>
            </div>

            {/* Appointments Card */}
            <div className="bg-blue-200/50 rounded-3xl p-6 flex flex-col justify-between hover:bg-blue-200 transition-colors">
              <div className="w-12 h-12 bg-blue-950 rounded-xl flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <div>
                <h3 className="text-xl font-bold text-blue-950">Appointments</h3>
                <p className="text-blue-800/60 text-sm mt-1">Book services online</p>
              </div>
            </div>

            {/* Notifications Card */}
            <div className="md:col-span-2 bg-gradient-to-r from-blue-100 to-white rounded-3xl p-6 flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <div className="w-14 h-14 bg-blue-950 rounded-2xl flex items-center justify-center">
                  <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-blue-950">Real-time Alerts</h3>
                  <p className="text-blue-800/60">Stay updated with instant notifications</p>
                </div>
              </div>
              <Link href="/alerts" className="hidden sm:inline-flex items-center px-6 py-3 bg-blue-950 text-white rounded-xl font-semibold hover:bg-blue-900 transition-colors">
                Enable
              </Link>
            </div>

            {/* Digital Records Card */}
            <div className="lg:col-span-2 bg-blue-950 rounded-3xl p-6 flex items-center justify-between relative overflow-hidden">
              <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-blue-800/30 rounded-full blur-2xl"></div>
              <div className="flex items-center space-x-4 relative z-10">
                <div className="w-14 h-14 bg-white/10 rounded-2xl flex items-center justify-center">
                  <svg className="w-7 h-7 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-2xl font-bold text-white">Digital Records</h3>
                  <p className="text-blue-200/60">Access all your documents anytime</p>
                </div>
              </div>
              <Link href="/records" className="hidden sm:inline-flex items-center px-6 py-3 bg-white text-blue-950 rounded-xl font-semibold hover:bg-blue-100 transition-colors relative z-10">
                View All
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: How It Works - Timeline Style */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-blue-950 relative overflow-hidden">
        {/* Background Elements */}
        <div className="absolute inset-0">
          <div className="absolute top-1/4 left-0 w-96 h-96 bg-blue-900/50 rounded-full blur-3xl"></div>
          <div className="absolute bottom-0 right-0 w-96 h-96 bg-blue-800/30 rounded-full blur-3xl"></div>
        </div>

        <div className="max-w-7xl mx-auto relative z-10">
          {/* Section Header */}
          <div className="text-center max-w-3xl mx-auto mb-20">
            <span className="inline-block text-blue-200 font-bold text-sm uppercase tracking-widest mb-4">
              Simple Process
            </span>
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black text-white leading-tight">
              Get started in
              <span className="text-blue-200"> 4 easy steps</span>
            </h2>
          </div>

          {/* Steps */}
          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-8">
            {[
              {
                step: "01",
                title: "Create Account",
                desc: "Sign up with your NIC and basic details in under 2 minutes",
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
                )
              },
              {
                step: "02",
                title: "Verify Identity",
                desc: "Complete OTP verification and upload required documents",
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                )
              },
              {
                step: "03",
                title: "Link Vehicles",
                desc: "Add your vehicle registration numbers to your profile",
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                )
              },
              {
                step: "04",
                title: "Start Using",
                desc: "Access all services from your personalized dashboard",
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
                )
              }
            ].map((item, index) => (
              <div key={index} className="relative group">
                <div className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-3xl p-8 hover:bg-white/10 transition-all duration-500 hover:-translate-y-2 h-full">
                  <div className="text-8xl font-black text-blue-800/30 absolute top-4 right-4 group-hover:text-blue-200/20 transition-colors">
                    {item.step}
                  </div>
                  <div className="relative z-10">
                    <div className="w-14 h-14 bg-white rounded-2xl flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                      <svg className="w-7 h-7 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        {item.icon}
                      </svg>
                    </div>
                    <h3 className="text-2xl font-bold text-white mb-3">{item.title}</h3>
                    <p className="text-blue-200/60 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
                {index < 3 && (
                  <div className="hidden lg:block absolute top-1/2 -right-4 w-8 h-0.5 bg-gradient-to-r from-blue-200/50 to-transparent"></div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 4: Statistics - Animated Counter Style */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-white relative">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            {/* Left - Text Content */}
            <div>
              <span className="inline-block text-blue-950 font-bold text-sm uppercase tracking-widest mb-4 border-l-4 border-blue-950 pl-4">
                Our Impact
              </span>
              <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black text-blue-950 leading-tight mb-6">
                Numbers that
                <span className="block text-blue-200">speak volumes</span>
              </h2>
              <p className="text-xl text-blue-800/60 leading-relaxed mb-8">
                Since our launch, we've been transforming how Sri Lankans interact with traffic services. 
                Our platform continues to grow, making roads safer every day.
              </p>
              <div className="flex items-center space-x-4">
                <div className="flex -space-x-3">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="w-10 h-10 bg-blue-950 rounded-full border-2 border-white flex items-center justify-center">
                      <span className="text-white text-xs font-bold">{i}K</span>
                    </div>
                  ))}
                </div>
                <span className="text-blue-800/60">New users daily</span>
              </div>
            </div>

            {/* Right - Stats Grid */}
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-blue-950 rounded-3xl p-8 text-center">
                <div className="text-5xl sm:text-6xl font-black text-white mb-2">500K</div>
                <div className="text-blue-200 font-medium">Registered Users</div>
              </div>
              <div className="bg-blue-100 rounded-3xl p-8 text-center">
                <div className="text-5xl sm:text-6xl font-black text-blue-950 mb-2">2.5M</div>
                <div className="text-blue-800/70 font-medium">Violations Processed</div>
              </div>
              <div className="bg-blue-200/50 rounded-3xl p-8 text-center">
                <div className="text-5xl sm:text-6xl font-black text-blue-950 mb-2">15K</div>
                <div className="text-blue-800/70 font-medium">Daily Transactions</div>
              </div>
              <div className="bg-gradient-to-br from-blue-950 to-blue-900 rounded-3xl p-8 text-center">
                <div className="text-5xl sm:text-6xl font-black text-white mb-2">99.9%</div>
                <div className="text-blue-200 font-medium">System Uptime</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Report Violations - Split Design */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-blue-100/30 relative overflow-hidden">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            {/* Left - Content */}
            <div className="order-2 lg:order-1">
              <span className="inline-block text-blue-950 font-bold text-sm uppercase tracking-widest mb-4">
                Citizen Reporting
              </span>
              <h2 className="text-4xl sm:text-5xl font-black text-blue-950 leading-tight mb-6">
                Be a part of
                <span className="block text-blue-800">road safety</span>
              </h2>
              <p className="text-xl text-blue-800/60 leading-relaxed mb-8">
                Your reports help make Sri Lankan roads safer for everyone. Report traffic violations 
                anonymously and track their status in real-time.
              </p>

              <div className="space-y-4 mb-8">
                {[
                  "Upload photo evidence securely",
                  "Anonymous reporting available",
                  "Real-time status tracking",
                  "Contribute to road safety"
                ].map((item, index) => (
                  <div key={index} className="flex items-center space-x-3">
                    <div className="w-6 h-6 bg-blue-950 rounded-full flex items-center justify-center flex-shrink-0">
                      <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <span className="text-blue-950 font-medium">{item}</span>
                  </div>
                ))}
              </div>

              <Link href="/report" className="inline-flex items-center px-8 py-4 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors group">
                Report a Violation
                <svg className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                </svg>
              </Link>
            </div>

            {/* Right - Live Reports Card */}
            <div className="order-1 lg:order-2">
              <div className="bg-white rounded-3xl p-8 shadow-2xl shadow-blue-950/10">
                <div className="flex items-center justify-between mb-8">
                  <h3 className="text-2xl font-bold text-blue-950">Live Reports</h3>
                  <span className="flex items-center space-x-2 px-3 py-1 bg-green-100 rounded-full">
                    <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                    <span className="text-green-700 text-sm font-medium">Live</span>
                  </span>
                </div>

                <div className="space-y-4">
                  {[
                    { type: "Speeding", location: "Colombo-Kandy Road", time: "2 mins ago", status: "Processing" },
                    { type: "No Helmet", location: "Galle Face Green", time: "15 mins ago", status: "Verified" },
                    { type: "Red Light", location: "Dehiwala Junction", time: "32 mins ago", status: "Resolved" }
                  ].map((report, index) => (
                    <div key={index} className="flex items-center justify-between p-4 bg-blue-50 rounded-2xl hover:bg-blue-100 transition-colors">
                      <div className="flex items-center space-x-4">
                        <div className="w-12 h-12 bg-blue-950 rounded-xl flex items-center justify-center">
                          <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                          </svg>
                        </div>
                        <div>
                          <div className="font-bold text-blue-950">{report.type}</div>
                          <div className="text-sm text-blue-800/60">{report.location} • {report.time}</div>
                        </div>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-xs font-bold ${
                        report.status === 'Verified' ? 'bg-green-100 text-green-700' :
                        report.status === 'Resolved' ? 'bg-blue-100 text-blue-700' :
                        'bg-yellow-100 text-yellow-700'
                      }`}>
                        {report.status}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="mt-6 pt-6 border-t border-blue-100 flex items-center justify-between">
                  <span className="text-blue-800/60 text-sm">Updated just now</span>
                  <button className="text-blue-950 font-semibold text-sm hover:underline">View All Reports</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 6: Testimonials - Modern Cards */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-7xl mx-auto">
          {/* Section Header */}
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="inline-block text-blue-950 font-bold text-sm uppercase tracking-widest mb-4">
              Testimonials
            </span>
            <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black text-blue-950 leading-tight">
              Trusted by thousands
              <span className="text-blue-200"> across Sri Lanka</span>
            </h2>
          </div>

          {/* Testimonial Cards */}
          <div className="grid md:grid-cols-3 gap-6">
            {[
              {
                name: "Rajitha Kumara",
                location: "Colombo",
                initial: "RK",
                text: "ATPMS has transformed how I manage traffic services. Paid my fines in minutes instead of waiting hours at the office. Incredible!",
                color: "bg-blue-950"
              },
              {
                name: "Nimalka Perera",
                location: "Kandy",
                initial: "NP",
                text: "The license verification feature is a game-changer. No more carrying physical documents. Everything is just a tap away.",
                color: "bg-blue-800"
              },
              {
                name: "Saman Fernando",
                location: "Galle",
                initial: "SF",
                text: "As a business owner with multiple vehicles, this platform saves me hours every week. The notifications keep me updated on everything.",
                color: "bg-blue-200"
              }
            ].map((testimonial, index) => (
              <div key={index} className="group bg-blue-50 hover:bg-blue-950 rounded-3xl p-8 transition-all duration-500 hover:-translate-y-2">
                <div className="flex items-center space-x-1 mb-6">
                  {[...Array(5)].map((_, i) => (
                    <svg key={i} className="w-5 h-5 text-yellow-500" fill="currentColor" viewBox="0 0 20 20">
                      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                    </svg>
                  ))}
                </div>
                <p className="text-blue-800/80 group-hover:text-blue-100 text-lg leading-relaxed mb-8 transition-colors">
                  "{testimonial.text}"
                </p>
                <div className="flex items-center space-x-4">
                  <div className={`w-12 h-12 ${index === 2 ? 'bg-blue-950 group-hover:bg-white' : testimonial.color + ' group-hover:bg-white'} rounded-full flex items-center justify-center transition-colors`}>
                    <span className={`${index === 2 ? 'text-white group-hover:text-blue-950' : 'text-white group-hover:text-blue-950'} font-bold transition-colors`}>
                      {testimonial.initial}
                    </span>
                  </div>
                  <div>
                    <div className="font-bold text-blue-950 group-hover:text-white transition-colors">{testimonial.name}</div>
                    <div className="text-sm text-blue-800/60 group-hover:text-blue-200 transition-colors">{testimonial.location}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 7: FAQ - Accordion Style */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-blue-950">
        <div className="max-w-4xl mx-auto">
          {/* Section Header */}
          <div className="text-center mb-16">
            <span className="inline-block text-blue-200 font-bold text-sm uppercase tracking-widest mb-4">
              FAQ
            </span>
            <h2 className="text-4xl sm:text-5xl font-black text-white leading-tight">
              Common questions,
              <span className="block text-blue-200">answered</span>
            </h2>
          </div>

          {/* FAQ Items */}
          <div className="space-y-4">
            {[
              { q: "How do I create an account on ATPMS?", a: "Simply click 'Get Started' and follow the registration process with your NIC number and mobile phone for verification." },
              { q: "Is my personal data secure?", a: "Yes, we use bank-level encryption and comply with all government data protection regulations to keep your information safe." },
              { q: "Can I pay fines using mobile banking?", a: "Absolutely! We accept all major banks, mobile wallets, and card payments for your convenience." },
              { q: "How do I report a traffic violation?", a: "Use our 'Report Violation' feature to upload photos and details. You can report anonymously if you prefer." }
            ].map((faq, index) => (
              <div key={index} className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl p-6 hover:bg-white/10 transition-colors">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="text-xl font-bold text-white mb-2">{faq.q}</h3>
                    <p className="text-blue-200/70 leading-relaxed">{faq.a}</p>
                  </div>
                  <div className="w-8 h-8 bg-white/10 rounded-lg flex items-center justify-center flex-shrink-0 ml-4">
                    <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Section 8: CTA - Final */}
      <section className="py-24 px-4 sm:px-6 lg:px-8 bg-white relative overflow-hidden">
        {/* Background Pattern */}
        <div className="absolute inset-0 opacity-5">
          <svg className="w-full h-full" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="cta-grid" width="60" height="60" patternUnits="userSpaceOnUse">
                <circle cx="30" cy="30" r="1.5" fill="#172554"/>
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#cta-grid)" />
          </svg>
        </div>

        <div className="max-w-5xl mx-auto relative z-10">
          <div className="bg-blue-950 rounded-[3rem] p-8 sm:p-12 lg:p-16 text-center relative overflow-hidden">
            {/* Decorative Elements */}
            <div className="absolute top-0 left-0 w-64 h-64 bg-blue-800/30 rounded-full blur-3xl"></div>
            <div className="absolute bottom-0 right-0 w-64 h-64 bg-blue-900/50 rounded-full blur-3xl"></div>

            <div className="relative z-10">
              <h2 className="text-4xl sm:text-5xl lg:text-6xl font-black text-white leading-tight mb-6">
                Ready to simplify your
                <span className="block text-blue-200">traffic services?</span>
              </h2>
              <p className="text-xl text-blue-100/70 max-w-2xl mx-auto mb-10 leading-relaxed">
                Join over 500,000 Sri Lankans who have already made the switch to digital traffic management. 
                It's free to get started.
              </p>

              <div className="flex flex-col sm:flex-row gap-4 justify-center">
                <Link href="/signup" className="inline-flex items-center justify-center px-10 py-5 bg-white text-blue-950 text-lg font-bold rounded-xl hover:bg-blue-100 transition-all transform hover:scale-105 shadow-2xl shadow-black/20 group">
                  Create Free Account
                  <svg className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                  </svg>
                </Link>
                <Link href="/contact" className="inline-flex items-center justify-center px-10 py-5 border-2 border-white/30 text-white text-lg font-semibold rounded-xl hover:bg-white/10 transition-all">
                  Contact Support
                </Link>
              </div>

              {/* Trust Badges */}
              <div className="flex flex-wrap justify-center gap-8 mt-12 pt-8 border-t border-white/10">
                <div className="flex items-center space-x-2 text-blue-200/70">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span>Free to use</span>
                </div>
                <div className="flex items-center space-x-2 text-blue-200/70">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                  </svg>
                  <span>100% Secure</span>
                </div>
                <div className="flex items-center space-x-2 text-blue-200/70">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                  <span>24/7 Support</span>
                </div>
                <div className="flex items-center space-x-2 text-blue-200/70">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                  <span>Government Verified</span>
                </div>
              </div>
>>>>>>> origin/development
            </div>
          </div>
        </div>
      </section>

<<<<<<< HEAD
      {/* Primary Portals Section */}
      <section className="-mt-16 pb-24 px-4 sm:px-6 lg:px-8 relative z-20">
        <div className="max-w-7xl mx-auto grid md:grid-cols-3 gap-8">

          {/* Police Portal Card */}
          <div className="bg-white rounded-2xl shadow-xl shadow-blue-900/5 border border-blue-100 overflow-hidden group hover:-translate-y-1 transition-all duration-300">
            <div className="p-8">
              <div className="w-14 h-14 bg-blue-50 rounded-xl flex items-center justify-center mb-6 group-hover:bg-blue-600 transition-colors duration-300">
                <ShieldCheck className="w-7 h-7 text-blue-600 group-hover:text-white transition-colors" />
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-2">Police Officer</h3>
              <p className="text-slate-600 mb-8 leading-relaxed">
                Access enforcement tools, issue fines, manage evidence vaults, and view real-time incident maps.
              </p>
              <Link href="/police/login" className="inline-flex items-center font-bold text-blue-600 group-hover:px-4 group-hover:bg-blue-50 py-2 rounded-lg transition-all">
                Officer Login <ArrowRight className="w-4 h-4 ml-2" />
              </Link>
            </div>
            <div className="px-8 py-4 bg-slate-50 border-t border-slate-100 text-xs font-mono text-slate-500">
              AUTHORIZED PERSONNEL ONLY
            </div>
          </div>

          {/* Court Portal Card */}
          <div className="bg-white rounded-2xl shadow-xl shadow-blue-900/5 border border-blue-100 overflow-hidden group hover:-translate-y-1 transition-all duration-300">
            <div className="p-8">
              <div className="w-14 h-14 bg-amber-50 rounded-xl flex items-center justify-center mb-6 group-hover:bg-amber-600 transition-colors duration-300">
                <Gavel className="w-7 h-7 text-amber-600 group-hover:text-white transition-colors" />
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-2">Court & Legal</h3>
              <p className="text-slate-600 mb-8 leading-relaxed">
                Review traffic cases, verify evidence integrity, adjudicate disputes, and process legal motions.
              </p>
              <Link href="/court/login" className="inline-flex items-center font-bold text-amber-700 group-hover:px-4 group-hover:bg-amber-50 py-2 rounded-lg transition-all">
                Court Portal <ArrowRight className="w-4 h-4 ml-2" />
              </Link>
            </div>
            <div className="px-8 py-4 bg-slate-50 border-t border-slate-100 text-xs font-mono text-slate-500">
              JUDICIAL ACCESS REQUIRED
            </div>
          </div>

          {/* Public Portal Card */}
          <div className="bg-white rounded-2xl shadow-xl shadow-blue-900/5 border border-blue-100 overflow-hidden group hover:-translate-y-1 transition-all duration-300">
            <div className="p-8">
              <div className="w-14 h-14 bg-green-50 rounded-xl flex items-center justify-center mb-6 group-hover:bg-green-600 transition-colors duration-300">
                <User className="w-7 h-7 text-green-600 group-hover:text-white transition-colors" />
              </div>
              <h3 className="text-2xl font-bold text-slate-900 mb-2">Driver / Public</h3>
              <p className="text-slate-600 mb-8 leading-relaxed">
                View fine details, access evidence vaults, verify license status, and submit payments.
              </p>
              <Link href="/login" className="inline-flex items-center font-bold text-green-700 group-hover:px-4 group-hover:bg-green-50 py-2 rounded-lg transition-all">
                Public Access <ArrowRight className="w-4 h-4 ml-2" />
              </Link>
            </div>
            <div className="px-8 py-4 bg-slate-50 border-t border-slate-100 text-xs font-mono text-slate-500">
              PUBLIC SERVICES
            </div>
          </div>

        </div>
      </section>

      {/* Feature Highlights */}
      <section className="pb-24 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-3xl font-black text-slate-900 mb-4">Advanced System Capabilities</h2>
            <p className="text-slate-600 max-w-2xl mx-auto">Powered by modern AI and secure cloud infrastructure.</p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {/* Feature 1 */}
            <div className="bg-white p-6 rounded-xl border border-slate-200 hover:border-blue-200 transition-colors">
              <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center mb-4 text-blue-700">
                <Radio className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-slate-900 mb-2">Automatic Vault Creation</h4>
              <p className="text-sm text-slate-600">Evidence vaults are automatically generated and linked when fines are issued.</p>
            </div>

            {/* Feature 2 */}
            <div className="bg-white p-6 rounded-xl border border-slate-200 hover:border-blue-200 transition-colors">
              <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center mb-4 text-purple-700">
                <Video className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-slate-900 mb-2">Deepfake Detection</h4>
              <p className="text-sm text-slate-600">All uploaded media is scanned by Gemini AI to verify authenticity and integrity.</p>
            </div>

            {/* Feature 3 */}
            <div className="bg-white p-6 rounded-xl border border-slate-200 hover:border-blue-200 transition-colors">
              <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center mb-4 text-amber-700">
                <FileText className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-slate-900 mb-2">Legal AI Assistant</h4>
              <p className="text-sm text-slate-600">Generate legal drafts and motions automatically for court submissions.</p>
            </div>

            {/* Feature 4 */}
            <div className="bg-white p-6 rounded-xl border border-slate-200 hover:border-blue-200 transition-colors">
              <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center mb-4 text-green-700">
                <Smartphone className="w-5 h-5" />
              </div>
              <h4 className="font-bold text-slate-900 mb-2">SMS Integration</h4>
              <p className="text-sm text-slate-600">Instant SMS notifications with secure links to evidence vaults for offenders.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer (Simplified) */}
      <footer className="bg-white border-t border-slate-200 py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row justify-between items-center opacity-60">
          <p className="text-sm text-slate-500">© 2024 Autonomous Traffic Police Management System.</p>
          <div className="flex space-x-6 mt-4 md:mt-0">
            <Link href="#" className="text-sm text-slate-500 hover:text-blue-900">Privacy Policy</Link>
            <Link href="#" className="text-sm text-slate-500 hover:text-blue-900">Terms of Service</Link>
            <Link href="#" className="text-sm text-slate-500 hover:text-blue-900">Contact Support</Link>
          </div>
        </div>
      </footer>

=======
      {/* Footer */}
      <footer className="py-12 px-4 sm:px-6 lg:px-8 bg-blue-950 border-t border-white/10">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col md:flex-row justify-between items-center space-y-6 md:space-y-0">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center">
                <span className="text-blue-950 font-black text-lg">A</span>
              </div>
              <span className="text-white font-bold text-xl">ATPMS</span>
            </div>

            <div className="flex flex-wrap justify-center gap-6">
              <Link href="/about" className="text-blue-200/70 hover:text-white transition-colors">About</Link>
              <Link href="/services" className="text-blue-200/70 hover:text-white transition-colors">Services</Link>
              <Link href="/contact" className="text-blue-200/70 hover:text-white transition-colors">Contact</Link>
              <Link href="/privacy" className="text-blue-200/70 hover:text-white transition-colors">Privacy</Link>
              <Link href="/terms" className="text-blue-200/70 hover:text-white transition-colors">Terms</Link>
            </div>

            <div className="text-blue-200/50 text-sm">
              © 2024 ATPMS. Sri Lanka Traffic Police.
            </div>
          </div>
        </div>
      </footer>
>>>>>>> origin/development
    </div>
  );
}