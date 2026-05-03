'use client';

import React, { useState, useRef, useCallback, useEffect } from 'react';

type VoiceLang = 'en-US' | 'si-LK';

type SendMeta = {
  fromVoice: boolean;
  voiceLang: VoiceLang;
};

interface ChatInputProps {
  onSend: (message: string, meta?: SendMeta) => void;
  disabled: boolean;
  voiceReplyEnabled: boolean;
  onToggleVoiceReply: () => void;
  conversationModeEnabled: boolean;
  onToggleConversationMode: () => void;
  resumeListeningSignal: number;
}

export default function ChatInput({
  onSend,
  disabled,
  voiceReplyEnabled,
  onToggleVoiceReply,
  conversationModeEnabled,
  onToggleConversationMode,
  resumeListeningSignal,
}: ChatInputProps) {
  const [input, setInput] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [voiceLang, setVoiceLang] = useState<VoiceLang>('si-LK');
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const voiceLangRef = useRef(voiceLang);
  const capturedFromVoiceRef = useRef(false);
  const shouldRestartListeningRef = useRef(false);

  useEffect(() => {
    voiceLangRef.current = voiceLang;
  }, [voiceLang]);

  const handleSend = () => {
    const trimmed = input.trim();
    if (!trimmed || disabled) return;

    onSend(trimmed, {
      fromVoice: capturedFromVoiceRef.current,
      voiceLang: voiceLangRef.current,
    });

    capturedFromVoiceRef.current = false;
    setInput('');
    inputRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const stopListening = useCallback(() => {
    shouldRestartListeningRef.current = false;

    if (recognitionRef.current) {
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      recognition.onend = null;
      recognition.stop();
    }

    setIsListening(false);
    setInterimText('');
  }, []);

  const startListening = useCallback(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert('Speech recognition is not supported. Please use Chrome or Edge.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = voiceLangRef.current;
    recognition.continuous = true;
    recognition.interimResults = true;
    shouldRestartListeningRef.current = true;

    recognition.onresult = (event: any) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          const finalText = transcript.trim();
          if (finalText) {
            const langCode = voiceLangRef.current === 'si-LK' ? 'si' : 'en';
            fetch('/api/police-entry/correct', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ text: finalText, language: langCode }),
            })
              .then((res) => res.json())
              .then((data) => {
                const corrected = data.corrected || finalText;
                capturedFromVoiceRef.current = true;

                if (conversationModeEnabled) {
                  stopListening();
                  onSend(corrected, {
                    fromVoice: true,
                    voiceLang: voiceLangRef.current,
                  });
                } else {
                  setInput((prev) => (prev ? prev + ' ' + corrected : corrected));
                }
              })
              .catch(() => {
                capturedFromVoiceRef.current = true;

                if (conversationModeEnabled) {
                  stopListening();
                  onSend(finalText, {
                    fromVoice: true,
                    voiceLang: voiceLangRef.current,
                  });
                } else {
                  setInput((prev) => (prev ? prev + ' ' + finalText : finalText));
                }
              });
          }
          setInterimText('');
        } else {
          interim += transcript;
        }
      }
      if (interim) setInterimText(interim);
    };

    recognition.onerror = (event: any) => {
      console.error('Speech error:', event.error);
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        shouldRestartListeningRef.current = false;
        setIsListening(false);
      }
    };

    recognition.onend = () => {
      if (recognitionRef.current && shouldRestartListeningRef.current) {
        try {
          recognition.start();
        } catch {
          shouldRestartListeningRef.current = false;
          setIsListening(false);
        }
      } else {
        setIsListening(false);
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
    } catch {
      alert('Failed to start speech recognition.');
    }
  }, [conversationModeEnabled, onSend, stopListening]);

  useEffect(() => {
    if (!conversationModeEnabled) {
      return;
    }

    if (disabled || isListening) {
      return;
    }

    startListening();
  }, [resumeListeningSignal, conversationModeEnabled, disabled, isListening, startListening]);

  const toggleVoiceLang = useCallback(() => {
    const newLang = voiceLang === 'en-US' ? 'si-LK' : 'en-US';
    setVoiceLang(newLang);
    if (isListening) {
      stopListening();
      setTimeout(() => {
        voiceLangRef.current = newLang;
        startListening();
      }, 300);
    }
  }, [voiceLang, isListening, stopListening, startListening]);

  return (
    <div className="bg-[#0f2847] border-t border-white/10 px-6 py-4">
      {/* Interim text indicator */}
      {interimText && (
        <div className="max-w-4xl mx-auto mb-2">
          <p className="text-xs text-gray-400 italic truncate">
            <span className="text-blue-400">🎤</span> {interimText}...
          </p>
        </div>
      )}

      <div className="max-w-4xl mx-auto flex items-center gap-2">
        {/* Language toggle for voice */}
        <button
          onClick={toggleVoiceLang}
          className="flex-shrink-0 w-9 h-9 flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/15 text-[11px] font-bold text-gray-300 hover:text-white transition-all"
          title={`Voice: ${voiceLang === 'en-US' ? 'English' : 'සිංහල'} — Click to switch`}
        >
          {voiceLang === 'en-US' ? 'EN' : 'සිං'}
        </button>

        {/* Mic button */}
        <button
          onClick={isListening ? stopListening : startListening}
          disabled={disabled}
          className={`flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-xl transition-all duration-200 ${
            isListening
              ? 'bg-red-500 hover:bg-red-600 text-white animate-pulse'
              : 'bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white'
          } disabled:opacity-50`}
          title={isListening ? 'Stop voice input' : 'Start voice input'}
        >
          {isListening ? (
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <rect x="6" y="6" width="12" height="12" rx="2" />
            </svg>
          ) : (
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4M12 15a3 3 0 003-3V5a3 3 0 00-6 0v7a3 3 0 003 3z" />
            </svg>
          )}
        </button>

        <button
          onClick={onToggleConversationMode}
          disabled={disabled}
          className={`flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-xl transition-all duration-200 ${
            conversationModeEnabled
              ? 'bg-violet-500 hover:bg-violet-600 text-white'
              : 'bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white'
          } disabled:opacity-50`}
          title={
            conversationModeEnabled
              ? 'Voice conversation ON'
              : 'Voice conversation OFF'
          }
        >
          {conversationModeEnabled ? '🗣️' : '💬'}
        </button>

        {/* Text input */}
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => {
            capturedFromVoiceRef.current = false;
            setInput(e.target.value);
          }}
          onKeyDown={handleKeyDown}
          placeholder={isListening ? 'Listening... speak now' : 'Type your message...'}
          disabled={disabled}
          className="flex-1 bg-white/10 border border-white/10 rounded-xl px-5 py-3 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors disabled:opacity-50"
        />

        {/* Voice reply toggle */}
        <button
          onClick={onToggleVoiceReply}
          disabled={disabled}
          className={`flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-xl transition-all duration-200 ${
            voiceReplyEnabled
              ? 'bg-emerald-500 hover:bg-emerald-600 text-white'
              : 'bg-white/10 hover:bg-white/20 text-gray-300 hover:text-white'
          } disabled:opacity-50`}
          title={
            voiceReplyEnabled
              ? 'Voice reply ON (Sinhala/English)'
              : 'Voice reply OFF'
          }
        >
          {voiceReplyEnabled ? '🔊' : '🔈'}
        </button>

        {/* Send button */}
        <button
          onClick={handleSend}
          disabled={disabled || !input.trim()}
          className="bg-blue-600 hover:bg-blue-700 disabled:bg-gray-600 disabled:opacity-50 text-white px-6 py-3 rounded-xl font-medium text-sm transition-all duration-200 flex items-center gap-2"
        >
          Send <span>➤</span>
        </button>
      </div>
    </div>
  );
}
