'use client';

import React from 'react';

interface ChatBubbleProps {
  speaker: string;
  text: string;
  language: string;
  timestamp: Date;
}

export default function ChatBubble({ speaker, text, language, timestamp }: ChatBubbleProps) {
  const isSpeaker1 = speaker === 'Speaker 1';
  const time = new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

  return (
    <div className={`flex ${isSpeaker1 ? 'justify-start' : 'justify-end'} mb-3`}>
      <div
        className={`max-w-[75%] rounded-2xl px-4 py-3 shadow-lg ${
          isSpeaker1
            ? 'bg-blue-600 text-white rounded-bl-sm'
            : 'bg-emerald-600 text-white rounded-br-sm'
        }`}
      >
        <div className="flex items-center gap-2 mb-1">
          <span className="text-xs font-bold opacity-90">
            {isSpeaker1 ? '👮 Officer' : '🧑 Civilian'}
          </span>
          <span className="text-[10px] opacity-60">{language === 'si' ? 'සිංහල' : 'EN'}</span>
        </div>
        <p className="text-sm leading-relaxed">{text}</p>
        <p className="text-[10px] text-right opacity-50 mt-1">{time}</p>
      </div>
    </div>
  );
}
