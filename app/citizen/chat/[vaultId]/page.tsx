'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';

// ── AttorneyWise gTTS integration ─────────────────────────────────────────────
// Calls the Next.js proxy → Flask /api/tts (gTTS natural voice).
// Falls back to browser speechSynthesis if Flask is offline.
async function speakText(text: string, ttsLoadingRef: React.MutableRefObject<HTMLAudioElement | null>) {
  // Stop any currently playing audio
  if (ttsLoadingRef.current) {
    ttsLoadingRef.current.pause();
    ttsLoadingRef.current = null;
  }

  try {
    const res = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text }),
    });

    if (!res.ok) throw new Error('TTS unavailable');

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    ttsLoadingRef.current = audio;
    audio.onended = () => URL.revokeObjectURL(url);
    audio.play();
  } catch {
    // Flask offline — fall back to browser speech
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.95;
      utterance.lang = 'en-US';
      window.speechSynthesis.speak(utterance);
    }
  }
}

interface Message {
  _id: string;
  sender_id?: { _id: string; name: string; role: string };
  sender_role: 'user' | 'lawyer' | 'ai';
  content: string;
  message_type: 'text' | 'ai_generated';
  createdAt: string;
}

interface VaultInfo {
  vault_id: string;
  status: string;
  fine: { violation_name: string; fine_amount: number; status: string } | null;
  citizen: { name: string; nic: string } | null;
  lawyer: { _id: string; name: string; role: string } | null;
}

export default function CitizenChatPage() {
  const { vaultId } = useParams() as { vaultId: string };
  const router = useRouter();

  const [user, setUser] = useState<any>(null);
  const [token, setToken] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [vaultInfo, setVaultInfo] = useState<VaultInfo | null>(null);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [summarizing, setSummarizing] = useState(false);
  const [summary, setSummary] = useState('');
  const [showSummary, setShowSummary] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [aiMode, setAiMode] = useState(false);
  const [aiLoading, setAiLoading] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const pollingRef = useRef<NodeJS.Timeout | null>(null);
  const ttsAudioRef = useRef<HTMLAudioElement | null>(null);

  // ── Auth ──────────────────────────────────────────────────────────
  useEffect(() => {
    const storedToken = localStorage.getItem('citizen_token') || localStorage.getItem('token');
    const storedUser = localStorage.getItem('citizen_user') || localStorage.getItem('user');
    if (!storedToken || !storedUser) {
      router.push('/login');
      return;
    }
    try {
      const parsed = JSON.parse(storedUser);
      if (parsed.role !== 'user') {
        router.push('/login');
        return;
      }
      setUser(parsed);
      setToken(storedToken);
    } catch {
      router.push('/login');
    }
  }, [router]);

  // ── Fetch messages ────────────────────────────────────────────────
  const fetchMessages = useCallback(async (silent = false) => {
    if (!token) return;
    if (!silent) setLoading(true);
    try {
      const res = await fetch(`/api/chat/${vaultId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setMessages(data.messages);
        setVaultInfo(data.vault);
        setError('');
      } else {
        setError(data.message || 'Failed to load messages');
      }
    } catch {
      if (!silent) setError('Network error. Please try again.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [token, vaultId]);

  useEffect(() => {
    if (token) {
      fetchMessages();
    }
  }, [token, fetchMessages]);

  // ── Polling every 5s ──────────────────────────────────────────────
  useEffect(() => {
    if (!token) return;
    pollingRef.current = setInterval(() => fetchMessages(true), 5000);
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [token, fetchMessages]);

  // ── Auto-scroll ───────────────────────────────────────────────────
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // ── Send message ──────────────────────────────────────────────────
  const handleSend = async () => {
    if (!input.trim() || sending) return;
    setSending(true);
    try {
      const res = await fetch(`/api/chat/${vaultId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ content: input.trim() }),
      });
      const data = await res.json();
      if (data.success) {
        setInput('');
        await fetchMessages(true);
      } else {
        setError(data.message || 'Failed to send message');
      }
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      aiMode ? handleAskAI() : handleSend();
    }
  };

  // ── Ask AI Legal Assistant ─────────────────────────────────────────
  const handleAskAI = async () => {
    if (!input.trim() || aiLoading) return;
    setAiLoading(true);
    const question = input.trim();
    setInput('');
    try {
      const res = await fetch(`/api/chat/${vaultId}/citizen-ai-reply`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ question }),
      });
      const data = await res.json();
      if (data.success) {
        await fetchMessages(true);
        setError('');
      } else {
        setError(data.message || 'AI assistant failed to respond');
        setInput(question);
      }
    } catch {
      setError('Network error. Please try again.');
      setInput(question);
    } finally {
      setAiLoading(false);
    }
  };

  // ── Text-to-Speech (AttorneyWise gTTS via Flask) ──────────────────
  const speak = (text: string) => speakText(text, ttsAudioRef);

  // ── Summarize ─────────────────────────────────────────────────────
  const handleSummarize = async () => {
    setSummarizing(true);
    setShowSummary(false);
    try {
      const res = await fetch(`/api/chat/${vaultId}/summary`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setSummary(data.summary);
        setShowSummary(true);
      } else {
        setError(data.message || 'Failed to summarize');
      }
    } catch {
      setError('Failed to generate summary.');
    } finally {
      setSummarizing(false);
    }
  };

  const statusColors: Record<string, string> = {
    open: 'bg-blue-100 text-blue-700',
    under_review: 'bg-yellow-100 text-yellow-700',
    escalated_to_court: 'bg-orange-100 text-orange-700',
    closed: 'bg-gray-100 text-gray-600',
    archived: 'bg-slate-100 text-slate-500',
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-gray-500 text-sm">Loading chat...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <div
        className={`fixed inset-y-0 left-0 z-40 w-72 bg-white shadow-lg transform transition-transform duration-300 lg:relative lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="p-5 border-b border-gray-100">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-gradient-to-br from-blue-600 to-indigo-600 rounded-lg flex items-center justify-center">
                <span className="text-white font-bold text-sm">AT</span>
              </div>
              <div>
                <p className="font-bold text-gray-800 text-sm">ATPMS</p>
                <p className="text-xs text-gray-500">Citizen Portal</p>
              </div>
            </div>
          </div>

          {/* Case Info */}
          {vaultInfo && (
            <div className="p-4 border-b border-gray-100">
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-3">Case Details</p>
              <div className="space-y-2">
                <div>
                  <p className="text-xs text-gray-500">Vault ID</p>
                  <p className="font-mono text-xs text-gray-800 font-medium">{vaultInfo.vault_id}</p>
                </div>
                {vaultInfo.fine && (
                  <>
                    <div>
                      <p className="text-xs text-gray-500">Violation</p>
                      <p className="text-sm text-gray-800">{vaultInfo.fine.violation_name}</p>
                    </div>
                    <div>
                      <p className="text-xs text-gray-500">Fine Amount</p>
                      <p className="text-sm font-bold text-red-600">
                        LKR {Number(vaultInfo.fine.fine_amount).toLocaleString()}
                      </p>
                    </div>
                  </>
                )}
                <div>
                  <p className="text-xs text-gray-500">Status</p>
                  <span className={`inline-block text-xs px-2 py-0.5 rounded-full font-medium ${statusColors[vaultInfo.status] || 'bg-gray-100 text-gray-600'}`}>
                    {vaultInfo.status.replace(/_/g, ' ')}
                  </span>
                </div>
                {vaultInfo.lawyer && (
                  <div>
                    <p className="text-xs text-gray-500">Your Lawyer</p>
                    <p className="text-sm font-medium text-gray-800">{vaultInfo.lawyer.name}</p>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Nav */}
          <nav className="flex-1 p-4 space-y-1">
            <Link
              href="/citizen/dashboard"
              className="flex items-center gap-3 px-3 py-2 rounded-lg text-gray-600 hover:bg-gray-100 transition-colors text-sm"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              My Vaults
            </Link>
          </nav>

          {/* Summarize button */}
          <div className="p-4 border-t border-gray-100">
            <button
              onClick={handleSummarize}
              disabled={summarizing || messages.length === 0}
              className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-lg text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {summarizing ? (
                <div className="w-4 h-4 border-2 border-purple-500 border-t-transparent rounded-full animate-spin" />
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
              )}
              {summarizing ? 'Summarizing...' : 'Summarize Chat'}
            </button>
          </div>
        </div>
      </div>

      {/* Overlay for mobile sidebar */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Main chat area */}
      <div className="flex-1 flex flex-col min-h-screen">
        {/* Header */}
        <div className="bg-white border-b border-gray-200 px-4 py-3 flex items-center gap-3 sticky top-0 z-20">
          <button
            onClick={() => setSidebarOpen(true)}
            className="lg:hidden p-1.5 rounded-md hover:bg-gray-100"
          >
            <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <div className="w-8 h-8 bg-indigo-100 rounded-full flex items-center justify-center">
            <svg className="w-4 h-4 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M3 14h18m-9-4v8m-7 0h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
          </div>
          <div>
            <p className="font-semibold text-gray-800 text-sm">
              {vaultInfo?.lawyer ? `Chat with ${vaultInfo.lawyer.name}` : 'Case Chat'}
            </p>
            <p className="text-xs text-gray-500 font-mono">{vaultId}</p>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span className="inline-flex items-center gap-1 text-xs text-green-600">
              <span className="w-1.5 h-1.5 bg-green-500 rounded-full" />
              Live
            </span>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="mx-4 mt-3 px-4 py-2 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            {error}
          </div>
        )}

        {/* Summary panel */}
        {showSummary && summary && (
          <div className="mx-4 mt-3 p-4 bg-purple-50 border border-purple-200 rounded-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-purple-600 uppercase tracking-wider mb-1">AI Summary</p>
                <p className="text-sm text-gray-700 leading-relaxed">{summary}</p>
              </div>
              <div className="flex gap-2 flex-shrink-0">
                <button
                  onClick={() => speak(summary)}
                  title="Read aloud"
                  className="p-1.5 rounded-lg bg-purple-100 hover:bg-purple-200 text-purple-600 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072M12 6v12m0 0l-3-3m3 3l3-3" />
                  </svg>
                </button>
                <button
                  onClick={() => setShowSummary(false)}
                  className="p-1.5 rounded-lg hover:bg-purple-100 text-purple-500 transition-colors"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full py-16 text-center">
              <div className="w-14 h-14 bg-gray-100 rounded-full flex items-center justify-center mb-4">
                <svg className="w-7 h-7 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
              </div>
              <p className="text-gray-500 font-medium">No messages yet</p>
              <p className="text-gray-400 text-sm mt-1">Start the conversation with your lawyer</p>
            </div>
          ) : (
            messages.map((msg) => {
              const isMine = msg.sender_role === 'user';
              const isAI = msg.sender_role === 'ai';
              return (
                <div key={msg._id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-xs lg:max-w-md group ${isMine ? '' : 'flex gap-2'}`}>
                    {!isMine && (
                      <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-1 ${isAI ? 'bg-purple-100' : 'bg-indigo-100'}`}>
                        {isAI ? (
                          <svg className="w-4 h-4 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                          </svg>
                        ) : (
                          <svg className="w-4 h-4 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                          </svg>
                        )}
                      </div>
                    )}
                    <div>
                      {!isMine && (
                        <p className="text-xs text-gray-500 mb-1 ml-0.5">
                          {isAI ? (
                            <span className="font-semibold text-purple-600">AI Legal Assistant</span>
                          ) : (
                            <>
                              {msg.sender_id?.name || 'Lawyer'}
                              {msg.message_type === 'ai_generated' && (
                                <span className="ml-1 text-purple-500">(AI-assisted)</span>
                              )}
                            </>
                          )}
                        </p>
                      )}
                      <div
                        className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed ${
                          isMine
                            ? 'bg-blue-600 text-white rounded-br-sm'
                            : isAI
                            ? 'bg-purple-50 text-gray-800 border border-purple-200 rounded-bl-sm'
                            : 'bg-white text-gray-800 shadow-sm border border-gray-100 rounded-bl-sm'
                        }`}
                      >
                        {msg.content}
                      </div>
                      <div className={`flex items-center gap-2 mt-1 ${isMine ? 'justify-end' : 'justify-start'}`}>
                        <p className="text-xs text-gray-400">
                          {new Date(msg.createdAt).toLocaleTimeString('en-LK', { hour: '2-digit', minute: '2-digit' })}
                        </p>
                        {!isMine && (
                          <button
                            onClick={() => speak(msg.content)}
                            title="Read aloud"
                            className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded hover:bg-gray-100 text-gray-400 hover:text-gray-600"
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072M12 6v12m0 0l-3-3m3 3l3-3" />
                            </svg>
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input */}
        <div className="bg-white border-t border-gray-200 px-4 py-3">
          {/* Mode toggle */}
          <div className="flex items-center gap-2 mb-2">
            <button
              onClick={() => setAiMode(false)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                !aiMode ? 'bg-blue-100 text-blue-700' : 'text-gray-400 hover:bg-gray-100'
              }`}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              Message Lawyer
            </button>
            <button
              onClick={() => setAiMode(true)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                aiMode ? 'bg-purple-100 text-purple-700' : 'text-gray-400 hover:bg-gray-100'
              }`}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              Ask AI Assistant
            </button>
          </div>

          {aiMode && (
            <p className="text-xs text-purple-600 bg-purple-50 rounded-lg px-3 py-1.5 mb-2">
              Ask the AI Legal Assistant for instant legal guidance on your case.
            </p>
          )}
          {!aiMode && !vaultInfo?.lawyer && (
            <p className="text-xs text-amber-600 bg-amber-50 rounded-lg px-3 py-1.5 mb-2">
              No lawyer assigned yet.{' '}
              <Link href="/citizen/dashboard" className="underline font-semibold">
                Book a lawyer
              </Link>{' '}
              or switch to AI Assistant for instant help.
            </p>
          )}

          <div className="flex items-end gap-3">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={aiMode ? 'Ask the AI Legal Assistant… (Enter to send)' : 'Type a message to your lawyer… (Enter to send)'}
              disabled={sending || aiLoading}
              rows={1}
              maxLength={2000}
              className={`flex-1 resize-none px-4 py-2.5 bg-gray-50 border rounded-xl text-sm text-gray-800 placeholder-gray-400 focus:outline-none focus:ring-2 focus:border-transparent disabled:opacity-60 disabled:cursor-not-allowed ${
                aiMode
                  ? 'border-purple-200 focus:ring-purple-400'
                  : 'border-gray-200 focus:ring-blue-500'
              }`}
              style={{ minHeight: '44px', maxHeight: '120px' }}
            />
            <button
              onClick={aiMode ? handleAskAI : handleSend}
              disabled={!input.trim() || sending || aiLoading}
              className={`p-2.5 text-white rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex-shrink-0 ${
                aiMode ? 'bg-purple-600 hover:bg-purple-700' : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {sending || aiLoading ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : aiMode ? (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              ) : (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              )}
            </button>
          </div>
          <p className="text-right text-xs text-gray-400 mt-1">{input.length}/2000</p>
        </div>
      </div>
    </div>
  );
}
