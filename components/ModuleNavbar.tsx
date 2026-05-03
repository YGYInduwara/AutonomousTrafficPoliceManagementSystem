'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function ModuleNavbar() {
  const pathname = usePathname();
  const locale = pathname?.split('/')[1] || 'en';

  const isChatbot = pathname?.includes('/ai-chatbot');
  const isPoliceEntry = pathname?.includes('/police-entry');

  return (
    <nav className="bg-[#081425] border-b border-white/10 px-6 py-0">
      <div className="max-w-6xl mx-auto flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Link href={`/${locale}`} className="text-gray-400 hover:text-white transition-colors flex items-center gap-1.5 group">
            <svg className="w-4 h-4 group-hover:-translate-x-0.5 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            <span className="text-xs font-bold uppercase tracking-wider">Home</span>
          </Link>
          <div className="w-px h-4 bg-white/10 mx-2" />
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center overflow-hidden shadow-md">
              <img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" />
            </div>
            <span className="text-sm font-bold text-white tracking-wide">ATPMS</span>
          </div>
        </div>

        {/* Tab Links */}
        <div className="flex items-center">
          <Link
            href="/en/ai-chatbot"
            className={`relative px-5 py-4 text-sm font-medium transition-all duration-200 ${
              isChatbot
                ? 'text-blue-400'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <span className="flex items-center gap-2">
              🤖 AI Chatbot
            </span>
            {isChatbot && (
              <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-blue-500 rounded-t-full" />
            )}
          </Link>
        </div>

        {/* Right side - status */}
        <div className="flex items-center gap-2">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
          </span>
          <span className="text-[11px] text-green-400">Online</span>
        </div>
      </div>
    </nav>
  );
}
