'use client';

import React from 'react';
import ModuleNavbar from '@/components/ModuleNavbar';

interface ChatHeaderProps {
  onToggleSidebar: () => void;
  sidebarOpen: boolean;
}

export default function ChatHeader({ onToggleSidebar, sidebarOpen }: ChatHeaderProps) {
  return (
    <div>
      <ModuleNavbar />
      <div className="bg-[#0f2847] border-b border-white/10 px-6 py-3">
        <div className="flex items-center gap-4">
          <button
            onClick={onToggleSidebar}
            className="w-9 h-9 flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white transition-all"
            title={sidebarOpen ? 'Close sidebar' : 'Open sidebar'}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center overflow-hidden shadow-lg">
            <img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">AI Police Assistant</h1>
            <p className="text-xs text-gray-400">
              Traffic law &amp; fine inquiry chatbot &bull; EN / සිංහල / Singlish
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
