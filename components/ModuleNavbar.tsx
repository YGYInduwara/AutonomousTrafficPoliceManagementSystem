'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

export default function ModuleNavbar() {
  const pathname = usePathname();

  const isChatbot = pathname?.includes('/ai-chatbot');
  const isPoliceEntry = pathname?.includes('/police-entry');
  const isTraffic = pathname?.includes('/traffic');

  return (
    <nav className="bg-[#081425] border-b border-white/10 px-6 py-0">
      <div className="max-w-6xl mx-auto flex items-center justify-between">
        {/* Logo / Brand */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center text-lg shadow-md">
            ⚡
          </div>
          <span className="text-sm font-bold text-white tracking-wide">ATPMS</span>
        </div>

        {/* Tab Links */}
        <div className="flex items-center">
          <Link
            href="/en/traffic/dashboard"
            className={`relative px-5 py-4 text-sm font-medium transition-all duration-200 ${
              isTraffic
                ? 'text-blue-400'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <span className="flex items-center gap-2">
              🚦 Traffic
            </span>
            {isTraffic && (
              <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-blue-500 rounded-t-full" />
            )}
          </Link>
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
          <Link
            href="/police-entry"
            className={`relative px-5 py-4 text-sm font-medium transition-all duration-200 ${
              isPoliceEntry
                ? 'text-blue-400'
                : 'text-gray-400 hover:text-gray-200'
            }`}
          >
            <span className="flex items-center gap-2">
              🎙️ Police Entry
            </span>
            {isPoliceEntry && (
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
