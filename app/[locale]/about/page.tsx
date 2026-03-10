import Link from 'next/link';
import Image from 'next/image';

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-white overflow-hidden">

      {/* ── NAV ──────────────────────────────────────────────────────────────── */}
      <nav className="fixed top-0 inset-x-0 z-50 bg-blue-950/95 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <Link href="/" className="flex items-center space-x-3">
              <div className="w-9 h-9 bg-white rounded-xl flex items-center justify-center overflow-hidden">
                <img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" />
              </div>
              <div>
                <span className="text-white font-black text-lg leading-none">ATPMS</span>
                <p className="text-blue-300/60 text-[10px] leading-none mt-0.5 hidden sm:block">Sri Lanka Traffic Police</p>
              </div>
            </Link>
            <div className="hidden lg:flex items-center space-x-8">
              {[{ label: 'Home', href: '/' }, { label: 'AI Chatbot', href: '/en/ai-chatbot' }, { label: 'About', href: '/about' }, { label: 'Contact', href: '/contact' }].map((item) => (
                <Link key={item.label} href={item.href} className={`text-sm font-medium transition-colors ${item.href === '/about' ? 'text-white' : 'text-blue-200/70 hover:text-white'}`}>
                  {item.label}
                </Link>
              ))}
            </div>
            <div className="flex items-center space-x-3">
              <Link href="/login" className="hidden sm:inline-flex items-center px-4 py-2 text-blue-200 text-sm font-semibold hover:text-white transition-colors">Sign In</Link>
              <Link href="/signup" className="inline-flex items-center px-5 py-2 bg-white text-blue-950 text-sm font-bold rounded-lg hover:bg-blue-100 transition-colors">Register</Link>
            </div>
          </div>
        </div>
      </nav>

      {/* ── HERO ─────────────────────────────────────────────────────────────── */}
      <section className="relative pt-16 pb-24 bg-blue-950 overflow-hidden">
        <div className="absolute inset-0 opacity-[0.06]">
          <svg className="w-full h-full"><defs><pattern id="g" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="0.5"/></pattern></defs><rect width="100%" height="100%" fill="url(#g)"/></svg>
        </div>
        <div className="absolute top-20 right-16 w-[400px] h-[400px] bg-blue-600/15 rounded-full blur-[100px]"></div>
        <div className="absolute bottom-0 left-24 w-[300px] h-[300px] bg-blue-400/10 rounded-full blur-[80px]"></div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-20">
          {/* Government seal row */}
          <div className="flex items-center space-x-4 mb-10">
            <div className="flex items-center space-x-3 bg-white/8 border border-white/15 rounded-2xl px-5 py-3">
              <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center flex-shrink-0 overflow-hidden">
                <Image src="/emblem_sri_lanka.png" alt="Emblem of Sri Lanka" width={40} height={40} className="w-full h-full object-contain p-0.5" />
              </div>
              <div>
                <p className="text-white font-bold text-xs">Democratic Socialist Republic of Sri Lanka</p>
                <p className="text-blue-300/60 text-[10px]">Ministry of Public Security · Department of Traffic Police</p>
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-2 gap-12 items-end">
            <div>
              <span className="inline-block text-blue-300 text-xs font-bold uppercase tracking-widest mb-4">About the Platform</span>
              <h1 className="text-5xl sm:text-6xl font-black text-white leading-tight mb-6">
                Autonomous Traffic
                <span className="block text-blue-300">Police Management</span>
                <span className="block text-white">System</span>
              </h1>
              <p className="text-blue-100/65 text-lg leading-relaxed max-w-lg">
                ATPMS is Sri Lanka&apos;s national digital platform for traffic enforcement, fine management, legal proceedings, and citizen services built to eliminate paper, reduce corruption, and accelerate justice.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {[
                { val: '2026', label: 'Year Established' },
                { val: '25+',  label: 'Districts Covered' },
                { val: '1,200+', label: 'Officers Enrolled' },
                { val: '850K+', label: 'Citizens Registered' },
              ].map((s) => (
                <div key={s.label} className="bg-white/6 border border-white/10 rounded-2xl p-5">
                  <div className="text-3xl font-black text-white">{s.val}</div>
                  <div className="text-blue-300/50 text-xs mt-1 uppercase tracking-wider">{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Bottom wave */}
        <div className="absolute bottom-0 inset-x-0">
          <svg viewBox="0 0 1440 60" fill="none" xmlns="http://www.w3.org/2000/svg" className="w-full">
            <path d="M0 60L1440 60L1440 30C1200 60 960 0 720 30C480 60 240 0 0 30L0 60Z" fill="white"/>
          </svg>
        </div>
      </section>

      {/* ── MISSION & VISION ─────────────────────────────────────────────────── */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-3 gap-8">
            {[
              {
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064" />
                ),
                title: 'Our Mission',
                body: 'To modernise Sri Lanka\'s traffic enforcement through technology creating a transparent, efficient, and corruption free system that protects citizens and upholds the rule of law on every road.',
                bg: 'bg-blue-950',
                text: 'text-white',
                sub: 'text-blue-200/60',
              },
              {
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                ),
                title: 'Our Vision',
                body: 'A Sri Lanka where every traffic interaction is digital, every fine is issued fairly, every payment is traceable, and every citizen can access justice regardless of geography or income.',
                bg: 'bg-blue-100',
                text: 'text-blue-950',
                sub: 'text-blue-800/60',
              },
              {
                icon: (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                ),
                title: 'Core Values',
                body: 'Transparency in every transaction. Accountability for every officer. Security for every citizen. Speed in every process. And equity in every verdict these principles guide every line of code we write.',
                bg: 'bg-blue-950',
                text: 'text-white',
                sub: 'text-blue-200/60',
              },
            ].map((card) => (
              <div key={card.title} className={`${card.bg} rounded-3xl p-8`}>
                <div className="w-12 h-12 bg-white/15 rounded-2xl flex items-center justify-center mb-5">
                  <svg className={`w-6 h-6 ${card.text}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    {card.icon}
                  </svg>
                </div>
                <h3 className={`text-xl font-bold ${card.text} mb-3`}>{card.title}</h3>
                <p className={`${card.sub} text-sm leading-relaxed`}>{card.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── BACKGROUND & HISTORY ─────────────────────────────────────────────── */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-blue-50">
        <div className="max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div>
              <span className="inline-block text-blue-950 font-bold text-xs uppercase tracking-widest mb-4 border-l-4 border-blue-950 pl-3">Background</span>
              <h2 className="text-4xl font-black text-blue-950 leading-tight mb-6">
                Why ATPMS was built
              </h2>
              <div className="space-y-5 text-blue-800/70 leading-relaxed">
                <p>
                  Prior to ATPMS, Sri Lanka&apos;s traffic enforcement relied on paper based systems handwritten fine receipts, physical court dockets, and manual license checks. This created significant delays, opportunities for corruption, and an inaccessible system for ordinary citizens.
                </p>
                <p>
                  In 2025, the Ministry of Public Security commissioned a comprehensive digital transformation project. Following an 12 month development cycle involving the Sri Lanka Police, the Department of Motor Traffic, and the Ministry of Justice, ATPMS went live in 2026.
                </p>
                <p>
                  The platform integrates real time fine issuance, digital evidence collection, online payments, lawyer marketplace, AI powered legal assistance, and court case management all under a single, secured government infrastructure.
                </p>
              </div>
            </div>

            {/* Timeline */}
            <div className="space-y-0">
              {[
                { year: '2025', event: 'Project Commissioned', desc: 'Ministry of Public Security approves the ATPMS initiative under Digital Sri Lanka 2025' },
                { year: '2025', event: 'Platform Launch', desc: 'ATPMS goes live across Colombo, Kandy, and Galle districts with 200 pilot officers' },
                { year: '2026', event: 'National Rollout', desc: 'Extended to all 25 districts. Lawyer Marketplace and Court Module activated' },
                { year: '2027', event: 'AI Integration', desc: 'NIC OCR verification and Flan T5 AI Legal Assistant deployed for all users' },
                { year: '2028', event: 'Present Day', desc: 'Over 850,000 citizens, 2.8M fines processed, and 99.9% platform uptime maintained' },
              ].map((item, i) => (
                <div key={item.year} className="flex gap-5">
                  <div className="flex flex-col items-center">
                    <div className="w-10 h-10 bg-blue-950 rounded-full flex items-center justify-center flex-shrink-0">
                      <span className="text-white text-[10px] font-black">{item.year}</span>
                    </div>
                    {i < 4 && <div className="w-0.5 h-full bg-blue-200 my-1 min-h-[32px]"></div>}
                  </div>
                  <div className="pb-8">
                    <h4 className="font-bold text-blue-950 text-sm">{item.event}</h4>
                    <p className="text-blue-800/55 text-xs mt-1 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── PLATFORM FEATURES ────────────────────────────────────────────────── */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-14">
            <span className="inline-block text-blue-950 font-bold text-xs uppercase tracking-widest mb-3">What we built</span>
            <h2 className="text-4xl font-black text-blue-950 leading-tight">Platform capabilities</h2>
            <p className="text-blue-800/50 mt-3 max-w-xl mx-auto text-sm">Every module purpose is built for Sri Lanka&apos;s legal and enforcement requirements</p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />,
                title: 'Digital Fine Issuance',
                desc: 'Officers issue GPS tagged, digitally signed fines from mobile devices. Citizens are notified instantly via SMS and the portal.',
                tag: 'Police · Citizen',
              },
              {
                icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0" />,
                title: 'NIC Identity Verification',
                desc: 'Tesseract.js OCR reads National Identity Cards during citizen registration and ensuring only verified identities access the system.',
                tag: 'Citizen',
              },
              {
                icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />,
                title: 'Secure Online Payments',
                desc: 'Citizens pay fines via bank transfer, card, or mobile wallet through a PCI compliant payment gateway integrated into the platform.',
                tag: 'Citizen',
              },
              {
                icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />,
                title: 'Case Vault System',
                desc: 'Every fine creates a case vault, a secure document repository shared between citizen, officer, and lawyer, with full activity logs.',
                tag: 'Citizen · Lawyer',
              },
              {
                icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />,
                title: 'Lawyer Marketplace',
                desc: 'Citizens find registered traffic law specialists by rating, specialization, and hourly rate. Admin verified listings only.',
                tag: 'Citizen · Lawyer',
              },
              {
                icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17H3a2 2 0 01-2-2V5a2 2 0 012-2h14a2 2 0 012 2v10a2 2 0 01-2 2h-2" />,
                title: 'AI Legal Assistant',
                desc: 'Flan T5 RAG model answers Sri Lankan traffic law questions, analyses uploaded documents, and assists lawyer client communication.',
                tag: 'Citizen · Lawyer',
              },
              {
                icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />,
                title: 'Court Management Module',
                desc: 'Judges and court staff manage hearings, issue verdicts, and track appeals all digitally, with a real time case dashboard.',
                tag: 'Court · Admin',
              },
              {
                icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />,
                title: 'Duty Assignment Scheduling',
                desc: 'Admin managers schedule officer patrol duties by location and shift. Officers view assignments in their dashboard.',
                tag: 'Admin · Police',
              },
              {
                icon: <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />,
                title: 'Analytics & Reporting',
                desc: 'Admin dashboards display real time violation trends, officer performance, fine collection rates, and district level heatmaps.',
                tag: 'Admin',
              },
            ].map((f) => (
              <div key={f.title} className="bg-blue-50 rounded-2xl p-6 hover:bg-blue-100 transition-colors group">
                <div className="flex items-start justify-between mb-4">
                  <div className="w-10 h-10 bg-blue-950 rounded-xl flex items-center justify-center flex-shrink-0">
                    <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">{f.icon}</svg>
                  </div>
                  <span className="text-[10px] font-bold text-blue-800/40 bg-blue-200/40 px-2 py-1 rounded-full">{f.tag}</span>
                </div>
                <h3 className="font-bold text-blue-950 mb-2">{f.title}</h3>
                <p className="text-blue-800/60 text-sm leading-relaxed">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── TECHNOLOGY STACK ─────────────────────────────────────────────────── */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-blue-950 relative overflow-hidden">
        <div className="absolute inset-0">
          <div className="absolute top-0 right-0 w-[400px] h-[400px] bg-blue-700/15 rounded-full blur-[100px]"></div>
          <div className="absolute bottom-0 left-0 w-[300px] h-[300px] bg-blue-500/10 rounded-full blur-[80px]"></div>
        </div>
        <div className="max-w-7xl mx-auto relative z-10">
          <div className="grid lg:grid-cols-2 gap-16 items-center">
            <div>
              <span className="inline-block text-blue-300 font-bold text-xs uppercase tracking-widest mb-4">Built on modern infrastructure</span>
              <h2 className="text-4xl font-black text-white leading-tight mb-5">
                Enterprise grade
                <span className="block text-blue-300">technology stack</span>
              </h2>
              <p className="text-blue-200/60 leading-relaxed mb-8">
                ATPMS is built on proven, open, and scalable technologies ensuring long term maintainability, security, and performance for a national scale system.
              </p>
              <div className="flex flex-wrap gap-3">
                {[
                  'Next.js 15', 'TypeScript', 'MongoDB', 'Mongoose',
                  'JWT Auth', 'Tesseract.js OCR', 'Flan-T5 AI', 'Tailwind CSS',
                  'Node.js', 'Flask (Python)', 'REST API', 'Next-Auth',
                ].map((tech) => (
                  <span key={tech} className="px-3 py-1.5 bg-white/8 border border-white/10 rounded-lg text-blue-200 text-xs font-mono">
                    {tech}
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              {[
                { label: 'Security', value: 'AES-256 + TLS 1.3', icon: '🔐' },
                { label: 'Auth',     value: 'JWT Bearer Tokens',  icon: '🔑' },
                { label: 'AI Engine', value: 'Flan-T5-Base RAG',  icon: '🤖' },
                { label: 'OCR',     value: 'Tesseract.js v7',     icon: '📷' },
                { label: 'Database', value: 'MongoDB Atlas',       icon: '🗄️' },
                { label: 'Uptime',   value: '99.9% SLA',          icon: '⚡' },
              ].map((item) => (
                <div key={item.label} className="bg-white/5 border border-white/10 rounded-2xl p-5">
                  <div className="text-2xl mb-2">{item.icon}</div>
                  <div className="text-blue-300/50 text-[10px] uppercase tracking-wider">{item.label}</div>
                  <div className="text-white font-bold text-sm mt-1">{item.value}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ── GOVERNING BODIES ─────────────────────────────────────────────────── */}
      <section className="py-20 px-4 sm:px-6 lg:px-8 bg-white">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-14">
            <span className="inline-block text-blue-950 font-bold text-xs uppercase tracking-widest mb-3">Oversight & Governance</span>
            <h2 className="text-4xl font-black text-blue-950">Government stakeholders</h2>
            <p className="text-blue-800/50 mt-3 text-sm max-w-lg mx-auto">ATPMS operates under the authority and oversight of Sri Lanka&apos;s key public institutions</p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                name: 'Ministry of Public Security',
                role: 'Primary governing authority. Oversees all law enforcement digitisation under Digital Sri Lanka 2025.',
                abbr: 'MPS',
              },
              {
                name: 'Sri Lanka Police Traffic Division',
                role: 'Operational authority. Responsible for officer onboarding, fine issuance protocols, and enforcement standards.',
                abbr: 'SLP',
              },
              {
                name: 'Department of Motor Traffic',
                role: 'Provides the official vehicle registration and driving licence data integrated into the ATPMS verification layer.',
                abbr: 'DMT',
              },
              {
                name: 'Ministry of Justice',
                role: 'Oversees the Court and Legal modules, ensuring digital proceedings adhere to Sri Lanka\'s judicial framework.',
                abbr: 'MOJ',
              },
            ].map((g) => (
              <div key={g.name} className="bg-blue-50 rounded-2xl p-6 hover:bg-blue-100 transition-colors">
                <div className="w-12 h-12 bg-blue-950 rounded-xl flex items-center justify-center mb-4">
                  <span className="text-white font-black text-xs">{g.abbr}</span>
                </div>
                <h3 className="font-bold text-blue-950 text-sm mb-2">{g.name}</h3>
                <p className="text-blue-800/55 text-xs leading-relaxed">{g.role}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── CTA ──────────────────────────────────────────────────────────────── */}
      <section className="py-16 px-4 sm:px-6 lg:px-8 bg-blue-50">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl font-black text-blue-950 mb-4">
            Ready to access ATPMS?
          </h2>
          <p className="text-blue-800/60 mb-8 max-w-lg mx-auto">
            Citizens register for free. Police officers, court staff, and lawyers are onboarded through their respective departments.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            <Link href="/signup" className="inline-flex items-center justify-center px-8 py-4 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors group">
              Create Citizen Account
              <svg className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
              </svg>
            </Link>
            <Link href="/contact" className="inline-flex items-center justify-center px-8 py-4 border-2 border-blue-950 text-blue-950 font-bold rounded-xl hover:bg-blue-950 hover:text-white transition-colors">
              Contact Us
            </Link>
          </div>
        </div>
      </section>

      {/* ── FOOTER ───────────────────────────────────────────────────────────── */}
      <footer className="bg-blue-950 border-t border-white/8 py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center overflow-hidden">
              <img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" />
            </div>
            <span className="text-white font-bold">ATPMS</span>
          </div>
          <div className="flex flex-wrap justify-center gap-6">
            {[{ l: 'Home', h: '/' }, { l: 'About', h: '/about' }, { l: 'Contact', h: '/contact' }, { l: 'Login', h: '/login' }, { l: 'Register', h: '/signup' }].map((item) => (
              <Link key={item.l} href={item.h} className="text-blue-300/50 hover:text-white text-xs transition-colors">{item.l}</Link>
            ))}
          </div>
          <p className="text-blue-300/30 text-xs">© 2026 ATPMS · Sri Lanka Traffic Police</p>
        </div>
      </footer>

    </div>
  );
}
