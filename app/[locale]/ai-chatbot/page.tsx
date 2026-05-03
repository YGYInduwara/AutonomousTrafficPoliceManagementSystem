'use client';

import React, { useState, useCallback, useEffect, useRef } from 'react';
import ChatHeader from './components/ChatHeader';
import ChatWindow from './components/ChatWindow';
import ChatInput from './components/ChatInput';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

type VoiceLang = 'en-US' | 'si-LK';

type SendMeta = {
  fromVoice: boolean;
  voiceLang: VoiceLang;
};

interface Message {
  role: 'user' | 'bot';
  content: string;
  timestamp?: Date;
}

interface HistorySession {
  sessionId: string;
  title: string;
  messageCount: number;
  createdAt: string;
}

const WELCOME_TEXT =
  'ආයුබෝවන්! I am the Traffic Police AI Assistant.\n\nYou can ask me in:\n🇬🇧 English — "What is the fine for speeding?"\n🇱🇰 සිංහල — "වේගය ඉක්මවීමේ දඩය කීයද?"\n💬 Singlish — "speed dada keeyada?"\n\nAsk me about traffic laws, fines, and penalties in Sri Lanka.';

function createSessionId() {
  return `CHAT-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
}

export default function AiChatbotPage() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'bot',
      content: WELCOME_TEXT,
    },
  ]);
  const [isClientReady, setIsClientReady] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const [sessionId, setSessionId] = useState('');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [historyList, setHistoryList] = useState<HistorySession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(true);
  const [conversationModeEnabled, setConversationModeEnabled] = useState(true);
  const [resumeListeningSignal, setResumeListeningSignal] = useState(0);
  const [user, setUser] = useState<any>(null);
  const pathname = usePathname();
  const locale = pathname?.split('/')[1] || 'en';
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);

  useEffect(() => {
    try {
      const userData = localStorage.getItem('user');
      if (userData) {
        setUser(JSON.parse(userData));
      }
    } catch (e) {
      console.error('Failed to parse user session', e);
    }
  }, []);

  useEffect(() => {
    setIsClientReady(true);
    setSessionId(createSessionId());
  }, []);

  const cleanupAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }

    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
  }, []);

  const speakReply = useCallback(
    async (text: string, voiceLang: VoiceLang, onEnd?: () => void) => {
      if (typeof window === 'undefined' || !text.trim()) {
        onEnd?.();
        return;
      }

      const cleanedText = text.replace(/\s+/g, ' ').replace(/[━•]/g, ' ').trim();
      const synth = window.speechSynthesis;
      synth?.cancel();
      cleanupAudio();

      const fallbackToBrowserVoice = () => {
        if (!synth) {
          onEnd?.();
          return;
        }

        const utterance = new SpeechSynthesisUtterance(cleanedText);
        utterance.lang = voiceLang;
        utterance.rate = voiceLang === 'si-LK' ? 0.85 : 0.95;
        utterance.pitch = 1;
        utterance.onend = () => onEnd?.();
        utterance.onerror = () => onEnd?.();

        const tryAssignVoice = () => {
          const voices = synth.getVoices();
          const preferred =
            voiceLang === 'si-LK'
              ? voices.find((v) => v.lang.toLowerCase().startsWith('si'))
              : voices.find((v) => v.lang.toLowerCase().startsWith('en'));

          if (preferred) {
            utterance.voice = preferred;
          }

          synth.speak(utterance);
        };

        if (synth.getVoices().length === 0) {
          const onVoicesChanged = () => {
            synth.removeEventListener('voiceschanged', onVoicesChanged);
            tryAssignVoice();
          };
          synth.addEventListener('voiceschanged', onVoicesChanged);
          return;
        }

        tryAssignVoice();
      };

      if (voiceLang === 'si-LK') {
        try {
          const response = await fetch('/api/ai-chatbot/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: cleanedText, language: 'si' }),
          });

          if (!response.ok) {
            fallbackToBrowserVoice();
            return;
          }

          const audioBlob = await response.blob();
          const audioUrl = URL.createObjectURL(audioBlob);
          const audio = new Audio(audioUrl);

          audioRef.current = audio;
          audioUrlRef.current = audioUrl;

          audio.onended = () => {
            cleanupAudio();
            onEnd?.();
          };

          audio.onerror = () => {
            cleanupAudio();
            fallbackToBrowserVoice();
          };

          await audio.play();
          return;
        } catch {
          fallbackToBrowserVoice();
          return;
        }
      }

      fallbackToBrowserVoice();
    },
    [cleanupAudio]
  );

  useEffect(() => {
    return () => {
      if (typeof window !== 'undefined' && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
      cleanupAudio();
    };
  }, [cleanupAudio]);

  // Load chat history list
  const loadHistoryList = useCallback(async (uid?: string) => {
    const currentUid = uid || user?.id || user?._id;
    if (!currentUid) return;

    try {
      const res = await fetch(`/api/ai-chatbot/history?userId=${encodeURIComponent(currentUid)}`);
      const data = await res.json();
      if (data.histories) {
        setHistoryList(data.histories);
      }
    } catch {
      // Silently fail
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      loadHistoryList();
    }
  }, [user, loadHistoryList]);

  const handleSend = useCallback(
    async (text: string, meta?: SendMeta) => {
      const currentSessionId = sessionId || createSessionId();
      if (!sessionId) {
        setSessionId(currentSessionId);
      }

      const shouldVoiceReply = voiceReplyEnabled && !!meta?.fromVoice;
      const replyVoiceLang = meta?.voiceLang || 'si-LK';
      const shouldResumeConversation = conversationModeEnabled && shouldVoiceReply;

      const userMessage: Message = {
        role: 'user',
        content: text,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, userMessage]);
      setIsTyping(true);

      try {
        const responseLanguage = replyVoiceLang === 'si-LK' ? 'sinhala' : 'english';

        const res = await fetch('/api/ai-chatbot/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: text,
            sessionId: currentSessionId,
            responseLanguage,
            userId: user?.id || user?._id,
          }),
        });

        const data = await res.json();
        const botMessage: Message = {
          role: 'bot',
          content: data.reply || 'Sorry, I could not process your request.',
          timestamp: new Date(),
        };

        setMessages((prev) => [...prev, botMessage]);

        if (shouldVoiceReply) {
          speakReply(botMessage.content, replyVoiceLang, () => {
            if (shouldResumeConversation) {
              setResumeListeningSignal((prev) => prev + 1);
            }
          });
        }

        // Refresh history list after each exchange
        setTimeout(() => loadHistoryList(), 500);
      } catch {
        const errorReply = 'Connection error. Please make sure the chatbot server is running.';

        setMessages((prev) => [
          ...prev,
          {
            role: 'bot',
            content: errorReply,
            timestamp: new Date(),
          },
        ]);

        if (shouldVoiceReply) {
          speakReply(errorReply, replyVoiceLang, () => {
            if (shouldResumeConversation) {
              setResumeListeningSignal((prev) => prev + 1);
            }
          });
        }
      } finally {
        setIsTyping(false);
      }
    },
    [sessionId, loadHistoryList, voiceReplyEnabled, speakReply, conversationModeEnabled]
  );

  // Load a previous session
  const loadSession = useCallback(async (sid: string) => {
    try {
      const res = await fetch(`/api/ai-chatbot/history?sessionId=${encodeURIComponent(sid)}`);
      const data = await res.json();
      if (data.messages && data.messages.length > 0) {
        setMessages(
          data.messages.map((m: any) => ({
            role: m.role,
            content: m.content,
            timestamp: new Date(m.timestamp),
          }))
        );
        setSessionId(sid);
        setActiveSessionId(sid);
      }
    } catch {
      // Silently fail
    }
  }, []);

  // Start new chat
  const startNewChat = useCallback(() => {
    const newId = createSessionId();
    setSessionId(newId);
    setActiveSessionId(null);
    setMessages([
      {
        role: 'bot',
        content: WELCOME_TEXT,
      },
    ]);
  }, []);

  // Delete a session
  const deleteSession = useCallback(
    async (sid: string, e: React.MouseEvent) => {
      e.stopPropagation();
      try {
        await fetch(`/api/ai-chatbot/history?sessionId=${encodeURIComponent(sid)}`, {
          method: 'DELETE',
        });
        setHistoryList((prev) => prev.filter((h) => h.sessionId !== sid));
        if (activeSessionId === sid) {
          startNewChat();
        }
      } catch {
        // Silently fail
      }
    },
    [activeSessionId, startNewChat]
  );

  if (!isClientReady) {
    return <div className="min-h-screen bg-[#0f172a]" />;
  }

  return (
    <div className="min-h-screen bg-[#0f172a] flex">
      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'w-72' : 'w-0'
        } transition-all duration-300 bg-[#0a1628] border-r border-white/10 flex flex-col overflow-hidden flex-shrink-0`}
      >
        {/* New Chat Button */}
        <div className="p-4 border-b border-white/10">
          <button
            onClick={startNewChat}
            className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium text-sm transition-all duration-200"
          >
            <span className="text-lg">+</span> New Chat
          </button>
        </div>

        {/* History List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-1">
          <p className="text-[10px] text-gray-500 uppercase tracking-wider px-2 mb-2 font-semibold">
            Chat History
          </p>
          {!user ? (
            <div className="py-10 px-4 text-center">
              <div className="w-12 h-12 bg-white/5 rounded-2xl flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <p className="text-xs text-gray-500 mb-4 leading-relaxed">
                Log in to save and sync your chat history across devices
              </p>
              <Link
                href={`/${locale}/login`}
                className="inline-flex items-center justify-center gap-2 w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl transition-all shadow-lg shadow-blue-900/20"
              >
                Sign In to ATPMS
              </Link>
            </div>
          ) : historyList.length === 0 ? (
            <p className="text-xs text-gray-600 px-2 py-4 text-center">No previous chats</p>
          ) : (
            historyList.map((session) => (
              <div
                key={session.sessionId}
                onClick={() => loadSession(session.sessionId)}
                className={`group flex items-center gap-2 px-3 py-2.5 rounded-lg cursor-pointer transition-all duration-150 ${
                  activeSessionId === session.sessionId
                    ? 'bg-blue-600/20 text-white'
                    : 'text-gray-400 hover:bg-white/5 hover:text-gray-200'
                }`}
              >
                <span className="text-sm flex-shrink-0">💬</span>
                <div className="flex-1 min-w-0">
                  <p className="text-xs truncate font-medium">{session.title}</p>
                  <p className="text-[10px] opacity-50">
                    {new Date(session.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <button
                  onClick={(e) => deleteSession(session.sessionId, e)}
                  className="opacity-0 group-hover:opacity-100 text-gray-500 hover:text-red-400 transition-all text-xs p-1"
                  title="Delete"
                >
                  🗑
                </button>
              </div>
            ))
          )}
        </div>

        {/* Sidebar Footer */}
        <div className="p-3 border-t border-white/10">
          <p className="text-[10px] text-gray-600 text-center">
            Supports: English • සිංහල • Singlish
          </p>
        </div>
      </aside>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <ChatHeader
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          sidebarOpen={sidebarOpen}
        />
        <ChatWindow messages={messages} isTyping={isTyping} />
        <ChatInput
          onSend={handleSend}
          disabled={isTyping}
          voiceReplyEnabled={voiceReplyEnabled}
          onToggleVoiceReply={() => {
            setVoiceReplyEnabled((prev) => {
              const next = !prev;
              if (!next) {
                setConversationModeEnabled(false);
              }
              return next;
            });
          }}
          conversationModeEnabled={conversationModeEnabled}
          onToggleConversationMode={() => {
            setConversationModeEnabled((prev) => {
              const next = !prev;
              if (next) {
                setVoiceReplyEnabled(true);
              }
              return next;
            });
          }}
          resumeListeningSignal={resumeListeningSignal}
        />
      </div>
    </div>
  );
}
