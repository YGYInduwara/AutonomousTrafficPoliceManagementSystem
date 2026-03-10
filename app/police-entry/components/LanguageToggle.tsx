'use client';

import React from 'react';

interface LanguageToggleProps {
  language: string;
  onToggle: (lang: string) => void;
}

export default function LanguageToggle({ language, onToggle }: LanguageToggleProps) {
  return (
    <div className="flex items-center bg-white/10 rounded-xl p-1">
      <button
        onClick={() => onToggle('en-US')}
        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
          language === 'en-US'
            ? 'bg-white/20 text-white shadow-sm'
            : 'text-gray-400 hover:text-white'
        }`}
      >
        🇬🇧 English
      </button>
      <button
        onClick={() => onToggle('si-LK')}
        className={`px-4 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${
          language === 'si-LK'
            ? 'bg-white/20 text-white shadow-sm'
            : 'text-gray-400 hover:text-white'
        }`}
      >
        🇱🇰 සිංහල
      </button>
    </div>
  );
}
