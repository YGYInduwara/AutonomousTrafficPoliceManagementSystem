'use client';

import React from 'react';

interface RecorderControlsProps {
  isRecording: boolean;
  onStart: () => void;
  onStop: () => void;
  onSave: () => void;
  onClear: () => void;
  onExportPdf: () => void;
  isSaving: boolean;
  hasConversation: boolean;
}

export default function RecorderControls({
  isRecording,
  onStart,
  onStop,
  onSave,
  onClear,
  onExportPdf,
  isSaving,
  hasConversation,
}: RecorderControlsProps) {
  return (
    <div className="flex flex-wrap gap-3">
      {!isRecording ? (
        <button
          onClick={onStart}
          className="flex items-center gap-2 px-5 py-2.5 bg-red-500 hover:bg-red-600 text-white rounded-xl font-medium text-sm transition-all duration-200 shadow-lg shadow-red-500/30"
        >
          <span className="text-lg">🎤</span>
          Start Recording
        </button>
      ) : (
        <button
          onClick={onStop}
          className="flex items-center gap-2 px-5 py-2.5 bg-gray-600 hover:bg-gray-700 text-white rounded-xl font-medium text-sm transition-all duration-200 animate-pulse"
        >
          <span className="text-lg">⏹</span>
          Stop Recording
        </button>
      )}

      <button
        onClick={onSave}
        disabled={isSaving || !hasConversation}
        className="flex items-center gap-2 px-5 py-2.5 bg-green-600 hover:bg-green-700 disabled:bg-gray-600 disabled:opacity-50 text-white rounded-xl font-medium text-sm transition-all duration-200"
      >
        <span className="text-lg">💾</span>
        {isSaving ? 'Saving...' : 'Save'}
      </button>

      <button
        onClick={onExportPdf}
        disabled={!hasConversation}
        className="flex items-center gap-2 px-5 py-2.5 bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 disabled:opacity-50 text-white rounded-xl font-medium text-sm transition-all duration-200"
      >
        <span className="text-lg">📄</span>
        PDF
      </button>

      <button
        onClick={onClear}
        disabled={!hasConversation}
        className="flex items-center gap-2 px-5 py-2.5 bg-orange-600 hover:bg-orange-700 disabled:bg-gray-600 disabled:opacity-50 text-white rounded-xl font-medium text-sm transition-all duration-200"
      >
        <span className="text-lg">🗑</span>
        Clear
      </button>
    </div>
  );
}
