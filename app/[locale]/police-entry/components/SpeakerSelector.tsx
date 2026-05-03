'use client';

import React from 'react';

interface SpeakerSelectorProps {
  activeSpeaker: string;
  onSelect: (speaker: string) => void;
}

export default function SpeakerSelector({ activeSpeaker, onSelect }: SpeakerSelectorProps) {
  return (
    <div className="flex gap-3">
      <button
        onClick={() => onSelect('Speaker 1')}
        className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all duration-200 ${
          activeSpeaker === 'Speaker 1'
            ? 'bg-blue-600 text-white shadow-lg shadow-blue-600/30 scale-105'
            : 'bg-white/10 text-gray-300 hover:bg-white/20'
        }`}
      >
        <span className="text-lg">👮</span>
        Speaker 1 (Officer)
      </button>
      <button
        onClick={() => onSelect('Speaker 2')}
        className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-medium text-sm transition-all duration-200 ${
          activeSpeaker === 'Speaker 2'
            ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30 scale-105'
            : 'bg-white/10 text-gray-300 hover:bg-white/20'
        }`}
      >
        <span className="text-lg">🧑</span>
        Speaker 2 (Civilian)
      </button>
    </div>
  );
}
