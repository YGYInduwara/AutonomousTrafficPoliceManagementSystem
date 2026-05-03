'use client';

import React from 'react';

interface ChatMessageProps {
  role: 'user' | 'bot';
  content: string;
  timestamp?: Date;
}

export default function ChatMessage({ role, content, timestamp }: ChatMessageProps) {
  const isUser = role === 'user';
  const time = timestamp
    ? new Date(timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '';

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-4`}>
      {!isUser && (
        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-lg mr-3 flex-shrink-0 mt-1">
          🤖
        </div>
      )}
      <div
        className={`max-w-[75%] rounded-2xl px-4 py-3 shadow-lg ${
          isUser
            ? 'bg-blue-600 text-white rounded-br-sm'
            : 'bg-white/10 text-gray-100 border border-white/10 rounded-bl-sm'
        }`}
      >
        <p className="text-sm leading-relaxed whitespace-pre-wrap">{content}</p>
        {time && <p className="text-[10px] text-right opacity-50 mt-1">{time}</p>}
      </div>
      {isUser && (
        <div className="w-9 h-9 rounded-full bg-gray-600 flex items-center justify-center text-lg ml-3 flex-shrink-0 mt-1">
          👤
        </div>
      )}
    </div>
  );
}
