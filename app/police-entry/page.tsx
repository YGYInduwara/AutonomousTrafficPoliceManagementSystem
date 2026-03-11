'use client';

import React, { useState, useRef, useCallback, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ChatBubble from './components/ChatBubble';
import SpeakerSelector from './components/SpeakerSelector';
import LanguageToggle from './components/LanguageToggle';
import RecorderControls from './components/RecorderControls';
import { exportToPdf } from './components/ConversationExport';
import AdminSidebar from '@/components/AdminSidebar';

interface ConversationMessage {
  speaker: string;
  text: string;
  language: string;
  timestamp: Date;
}

export default function PoliceEntryPage() {
  const router = useRouter();
  const [officerName, setOfficerName] = useState('');
  const [caseNumber, setCaseNumber] = useState('');
  const [location, setLocation] = useState('');
  const [activeSpeaker, setActiveSpeaker] = useState('Speaker 1');
  const [language, setLanguage] = useState('en-US');
  const [isRecording, setIsRecording] = useState(false);
  const [conversation, setConversation] = useState<ConversationMessage[]>([]);
  const [isSaving, setIsSaving] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const [interimText, setInterimText] = useState('');
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const chatEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);
  const activeSpeakerRef = useRef(activeSpeaker);
  const languageRef = useRef(language);

  // Generate sessionId on mount only (avoids SSR/client mismatch)
  useEffect(() => {
    setSessionId(`PE-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`);
  }, []);

  // Auth guard — require admin login
  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    if (!token || !userData) {
      router.push('/login');
      return;
    }
    try {
      const parsedUser = JSON.parse(userData);
      if (parsedUser.role !== 'admin') {
        router.push('/login');
        return;
      }
      setUser(parsedUser);
      setAuthChecked(true);
    } catch {
      router.push('/login');
    }
  }, [router]);

  // Keep refs in sync
  useEffect(() => {
    activeSpeakerRef.current = activeSpeaker;
  }, [activeSpeaker]);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  // Auto-scroll
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversation, interimText]);

  const startRecording = useCallback(() => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert('Speech recognition is not supported in this browser. Please use Chrome or Edge.');
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = language;
    recognition.continuous = true;
    recognition.interimResults = true;

    recognition.onresult = (event: any) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          const finalText = transcript.trim();
          if (finalText) {
            // Send to speech enhancer for correction
            const langCode = languageRef.current === 'si-LK' ? 'si' : 'en';
            fetch('/api/police-entry/correct', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ text: finalText, language: langCode }),
            })
              .then((res) => res.json())
              .then((data) => {
                setConversation((prev) => [
                  ...prev,
                  {
                    speaker: activeSpeakerRef.current,
                    text: data.corrected || finalText,
                    language: langCode,
                    timestamp: new Date(),
                  },
                ]);
              })
              .catch(() => {
                // Fallback: use raw text if enhancer is down
                setConversation((prev) => [
                  ...prev,
                  {
                    speaker: activeSpeakerRef.current,
                    text: finalText,
                    language: langCode,
                    timestamp: new Date(),
                  },
                ]);
              });
          }
          setInterimText('');
        } else {
          interim += transcript;
        }
      }
      if (interim) {
        setInterimText(interim);
      }
    };

    recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      if (event.error !== 'no-speech' && event.error !== 'aborted') {
        setIsRecording(false);
      }
    };

    recognition.onend = () => {
      // Auto-restart if still recording
      if (recognitionRef.current) {
        try {
          recognition.start();
        } catch {
          setIsRecording(false);
        }
      }
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsRecording(true);
    } catch {
      alert('Failed to start speech recognition.');
    }
  }, [language]);

  const stopRecording = useCallback(() => {
    if (recognitionRef.current) {
      const recognition = recognitionRef.current;
      recognitionRef.current = null;
      recognition.onend = null;
      recognition.stop();
    }
    setIsRecording(false);
    setInterimText('');
  }, []);

  const handleLanguageChange = useCallback(
    (newLang: string) => {
      setLanguage(newLang);
      if (isRecording) {
        stopRecording();
        setTimeout(() => {
          languageRef.current = newLang;
          startRecording();
        }, 300);
      }
    },
    [isRecording, stopRecording, startRecording]
  );

  const handleSave = async () => {
    if (!officerName.trim()) {
      alert('Please enter officer name before saving.');
      return;
    }
    if (conversation.length === 0) {
      alert('No conversation to save.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch('/api/police-entry/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId,
          officerName,
          caseNumber,
          location,
          conversation,
        }),
      });
      const data = await res.json();
      if (data.success) {
        alert('Entry saved successfully!');
      } else {
        alert('Failed to save: ' + (data.error || 'Unknown error'));
      }
    } catch (error) {
      alert('Failed to save entry. Please try again.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleExportPdf = async () => {
    await exportToPdf({
      conversation,
      officerName: officerName || 'Unknown Officer',
      caseNumber,
      location,
      sessionId,
    });
  };

  const handleClear = () => {
    if (window.confirm('Are you sure you want to clear the conversation?')) {
      stopRecording();
      setConversation([]);
      setInterimText('');
    }
  };

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#0f172a] flex items-center justify-center">
        <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0f172a] text-white flex">
      <div className="flex-1 lg:ml-64 min-w-0">
      {/* Print styles */}
      <style jsx global>{`
        @media print {
          body * { visibility: hidden; }
          .print-area, .print-area * { visibility: visible; }
          .print-area {
            position: absolute; left: 0; top: 0; width: 100%;
            background: white !important; color: black !important;
            padding: 40px;
          }
          .no-print { display: none !important; }
        }
      `}</style>

      {/* Admin Sidebar */}
      <AdminSidebar
        user={user}
        sidebarOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onLogout={() => {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          router.push('/login');
        }}
      />

      {/* Header */}
      <div className="no-print bg-[#0f2847] border-b border-white/10 px-6 py-3">
        <div className="max-w-5xl mx-auto flex items-center gap-4">
          <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-white/10">
            <svg className="w-5 h-5 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-xl">
            🎙️
          </div>
          <div>
            <h1 className="text-lg font-bold">Police Entry Recorder</h1>
            <p className="text-xs text-gray-400">Speech-to-text inquiry recording system</p>
          </div>
          <div className="ml-auto flex items-center gap-3">
            <Link
              href="/police-entry/history"
              className="flex items-center gap-1.5 px-3 py-2 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-medium transition-colors"
            >
              📋 Saved Entries
            </Link>
            <LanguageToggle language={language} onToggle={handleLanguageChange} />
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto p-6 space-y-6">
        {/* Info Fields */}
        <div className="no-print bg-white/5 backdrop-blur-md rounded-2xl border border-white/10 p-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-gray-400 mb-1.5 font-medium">Officer Name *</label>
              <input
                type="text"
                value={officerName}
                onChange={(e) => setOfficerName(e.target.value)}
                className="w-full bg-white/10 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors"
                placeholder="Enter officer name"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1.5 font-medium">Case Number</label>
              <input
                type="text"
                value={caseNumber}
                onChange={(e) => setCaseNumber(e.target.value)}
                className="w-full bg-white/10 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors"
                placeholder="Optional"
              />
            </div>
            <div>
              <label className="block text-xs text-gray-400 mb-1.5 font-medium">Location</label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full bg-white/10 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors"
                placeholder="Optional"
              />
            </div>
          </div>
        </div>

        {/* Controls */}
        <div className="no-print bg-white/5 backdrop-blur-md rounded-2xl border border-white/10 p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <SpeakerSelector activeSpeaker={activeSpeaker} onSelect={setActiveSpeaker} />
            <RecorderControls
              isRecording={isRecording}
              onStart={startRecording}
              onStop={stopRecording}
              onSave={handleSave}
              onClear={handleClear}
              onExportPdf={handleExportPdf}
              isSaving={isSaving}
              hasConversation={conversation.length > 0}
            />
          </div>

          {/* Recording indicator */}
          {isRecording && (
            <div className="mt-4 flex items-center gap-3 text-red-400 text-sm">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
              </span>
              Recording as {activeSpeaker === 'Speaker 1' ? '👮 Officer' : '🧑 Civilian'} in{' '}
              {language === 'si-LK' ? 'සිංහල' : 'English'}...
            </div>
          )}
        </div>

        {/* Conversation Area */}
        <div className="print-area bg-white/5 backdrop-blur-md rounded-2xl border border-white/10 p-5 min-h-[400px] max-h-[60vh] overflow-y-auto">
          {conversation.length === 0 && !interimText ? (
            <div className="flex flex-col items-center justify-center h-64 text-gray-500">
              <span className="text-5xl mb-4">🎙️</span>
              <p className="text-lg font-medium">No conversation yet</p>
              <p className="text-sm mt-1">Click &quot;Start Recording&quot; and begin speaking</p>
            </div>
          ) : (
            <>
              {conversation.map((msg, index) => (
                <ChatBubble
                  key={index}
                  speaker={msg.speaker}
                  text={msg.text}
                  language={msg.language}
                  timestamp={msg.timestamp}
                />
              ))}

              {/* Interim text */}
              {interimText && (
                <div className={`flex ${activeSpeaker === 'Speaker 1' ? 'justify-start' : 'justify-end'} mb-3`}>
                  <div className="max-w-[75%] rounded-2xl px-4 py-3 bg-white/10 border border-white/20">
                    <p className="text-sm text-gray-300 italic">{interimText}...</p>
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </>
          )}
        </div>

        {/* Session info */}
        <div className="no-print text-center text-xs text-gray-600">
          Session: {sessionId}
        </div>
      </div>
      </div>
    </div>
  );
}
