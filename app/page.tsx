import Link from 'next/link';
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
            </div>
          </div>
        </div>
      </section>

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

    </div>
  );
}