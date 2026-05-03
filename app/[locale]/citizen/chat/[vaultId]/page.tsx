'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';

async function speakText(text: string, ttsRef: { current: HTMLAudioElement | null }) {
  if (ttsRef.current) { ttsRef.current.pause(); ttsRef.current = null; }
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
    ttsRef.current = audio;
    audio.onended = () => URL.revokeObjectURL(url);
    audio.play();
  } catch {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.rate = 0.95; u.lang = 'en-US';
      window.speechSynthesis.speak(u);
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

const STATUS_COLORS: Record<string, string> = {
  open: 'bg-blue-100 text-blue-700',
  under_review: 'bg-yellow-100 text-yellow-700',
  escalated_to_court: 'bg-orange-100 text-orange-700',
  closed: 'bg-gray-100 text-gray-600',
  archived: 'bg-slate-100 text-slate-500',
};

export default function CitizenChatPage() {
  const { vaultId } = useParams() as { vaultId: string };
  const router = useRouter();

  const [token, setToken]             = useState('');
  const [messages, setMessages]       = useState<Message[]>([]);
  const [vaultInfo, setVaultInfo]     = useState<VaultInfo | null>(null);
  const [input, setInput]             = useState('');
  const [loading, setLoading]         = useState(true);
  const [sending, setSending]         = useState(false);
  const [error, setError]             = useState('');
  const [summarizing, setSummarizing] = useState(false);
  const [summaryData, setSummaryData] = useState<{
    full: string | null;
    citizen: string;
    lawyer: string;
    ai: string;
  } | null>(null);
  const [showSummary, setShowSummary] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [aiMode, setAiMode]           = useState(false);
  const [aiLoading, setAiLoading]     = useState(false);

  const lawyerEndRef = useRef<HTMLDivElement>(null);
  const aiEndRef     = useRef<HTMLDivElement>(null);
  const pollingRef   = useRef<NodeJS.Timeout | null>(null);
  const ttsAudioRef  = useRef<HTMLAudioElement | null>(null);
  const textareaRef  = useRef<HTMLTextAreaElement>(null);
  const failCountRef = useRef(0);

  // ── Auth ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    const tok = localStorage.getItem('citizen_token') || localStorage.getItem('token');
    const usr = localStorage.getItem('citizen_user')  || localStorage.getItem('user');
    if (!tok || !usr) { router.push('/login'); return; }
    try {
      const parsed = JSON.parse(usr);
      if (parsed.role !== 'user') { router.push('/login'); return; }
      setToken(tok);
    } catch { router.push('/login'); }
  }, [router]);

  // ── Fetch messages ────────────────────────────────────────────────────────
  const fetchMessages = useCallback(async (silent = false) => {
    if (!token) return;
    if (!silent) setLoading(true);
    try {
      const res  = await fetch(`/api/chat/${vaultId}`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) {
        setMessages(data.messages);
        setVaultInfo(data.vault);
        setError('');
        failCountRef.current = 0;
      } else if (!silent) {
        setError(data.message || 'Failed to load messages');
      }
    } catch {
      failCountRef.current += 1;
      if (!silent) setError('Network error. Please try again.');
    } finally {
      if (!silent) setLoading(false);
    }
  }, [token, vaultId]);

  useEffect(() => { if (token) fetchMessages(); }, [token, fetchMessages]);

  useEffect(() => {
    if (!token) return;
    const poll = () => {
      if (!navigator.onLine || failCountRef.current >= 3) return;
      fetchMessages(true);
    };
    pollingRef.current = setInterval(poll, 5000);
    const handleOnline = () => { failCountRef.current = 0; fetchMessages(true); };
    window.addEventListener('online', handleOnline);
    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
      window.removeEventListener('online', handleOnline);
    };
  }, [token, fetchMessages]);

  // ── Auto-grow textarea ────────────────────────────────────────────────────
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = Math.min(el.scrollHeight, 120) + 'px';
  }, [input]);

  // ── Split messages into two panels ───────────────────────────────────────
  // User messages that immediately precede an AI message are AI thread messages
  const { lawyerMessages, aiMessages } = useMemo(() => {
    const aiThreadIds = new Set<string>();
    for (let i = 0; i < messages.length - 1; i++) {
      if (messages[i].sender_role === 'user' && messages[i + 1]?.sender_role === 'ai') {
        aiThreadIds.add(messages[i]._id);
      }
    }
    return {
      lawyerMessages: messages.filter(m => m.sender_role !== 'ai' && !aiThreadIds.has(m._id)),
      aiMessages:     messages.filter(m => m.sender_role === 'ai' || aiThreadIds.has(m._id)),
    };
  }, [messages]);

  // ── Auto-scroll each panel ────────────────────────────────────────────────
  useEffect(() => { lawyerEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [lawyerMessages.length]);
  useEffect(() => { aiEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [aiMessages.length]);

  // ── Send to lawyer ────────────────────────────────────────────────────────
  const handleSend = async () => {
    if (!input.trim() || sending) return;
    setSending(true);
    try {
      const res  = await fetch(`/api/chat/${vaultId}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ content: input.trim() }),
      });
      const data = await res.json();
      if (data.success) { setInput(''); await fetchMessages(true); }
      else setError(data.message || 'Failed to send message');
    } catch { setError('Network error. Please try again.'); }
    finally  { setSending(false); }
  };

  // ── Ask AI assistant ──────────────────────────────────────────────────────
  const handleAskAI = async () => {
    if (!input.trim() || aiLoading) return;
    setAiLoading(true);
    const question = input.trim();
    setInput('');
    try {
      const res  = await fetch(`/api/chat/${vaultId}/citizen-ai-reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ question }),
      });
      const data = await res.json();
      if (data.success) { await fetchMessages(true); setError(''); }
      else { setError(data.message || 'AI assistant failed to respond'); setInput(question); }
    } catch { setError('Network error. Please try again.'); setInput(question); }
    finally  { setAiLoading(false); }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); aiMode ? handleAskAI() : handleSend(); }
  };

  const speak = (text: string) => speakText(text, ttsAudioRef);

  // ── Summarize ─────────────────────────────────────────────────────────────
  const handleSummarize = async () => {
    setSummarizing(true); setShowSummary(false);
    try {
      const res  = await fetch(`/api/chat/${vaultId}/summary`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) {
        setSummaryData({
          full:    data.fullSummary   ?? null,
          citizen: data.citizenMessages,
          lawyer:  data.lawyerMessages,
          ai:      data.aiMessages,
        });
        setShowSummary(true);
      }
      else setError(data.message || 'Failed to summarize');
    } catch { setError('Failed to generate summary.'); }
    finally  { setSummarizing(false); }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-blue-50/50 flex items-center justify-center">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-100 border-t-blue-950 rounded-full animate-spin mx-auto mb-4" />
          <p className="text-blue-800/60 text-sm">Loading chat...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen bg-blue-50/50 flex overflow-hidden">

      {/* ── Sidebar ─────────────────────────────────────────────────────────── */}
      <aside className={`fixed inset-y-0 left-0 w-72 bg-blue-950 transform ${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      } lg:translate-x-0 transition-transform duration-300 z-50 flex flex-col`}>

        <div className="p-6 border-b border-white/10">
          <Link href="/citizen/dashboard" className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center overflow-hidden">
              <img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" />
            </div>
            <div>
              <span className="text-white font-bold text-xl block">ATPMS</span>
              <span className="text-blue-200/60 text-xs">Citizen Portal</span>
            </div>
          </Link>
        </div>

        {vaultInfo && (
          <div className="p-5 border-b border-white/10 space-y-3">
            <p className="text-xs font-semibold text-blue-200/50 uppercase tracking-wider">Case Details</p>
            <div className="space-y-2.5">
              <div>
                <p className="text-blue-200/50 text-xs mb-0.5">Vault ID</p>
                <p className="font-mono text-xs text-blue-100 font-medium">{vaultInfo.vault_id}</p>
              </div>
              {vaultInfo.fine && (
                <>
                  <div>
                    <p className="text-blue-200/50 text-xs mb-0.5">Violation</p>
                    <p className="text-sm text-blue-100">{vaultInfo.fine.violation_name}</p>
                  </div>
                  <div>
                    <p className="text-blue-200/50 text-xs mb-0.5">Fine Amount</p>
                    <p className="text-sm font-bold text-red-400">LKR {Number(vaultInfo.fine.fine_amount).toLocaleString()}</p>
                  </div>
                </>
              )}
              <div>
                <p className="text-blue-200/50 text-xs mb-0.5">Status</p>
                <span className={`inline-block text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_COLORS[vaultInfo.status] || 'bg-gray-100 text-gray-600'}`}>
                  {vaultInfo.status.replace(/_/g, ' ')}
                </span>
              </div>
              {vaultInfo.lawyer && (
                <div>
                  <p className="text-blue-200/50 text-xs mb-0.5">Your Lawyer</p>
                  <p className="text-sm font-medium text-blue-100">{vaultInfo.lawyer.name}</p>
                </div>
              )}
            </div>
          </div>
        )}

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          <Link href="/citizen/dashboard" className="flex items-center space-x-3 px-4 py-3 rounded-xl text-blue-200/70 hover:bg-white/10 hover:text-white transition-all">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
            <span>My Vaults</span>
          </Link>
          <Link href="/citizen/profile" className="flex items-center space-x-3 px-4 py-3 rounded-xl text-blue-200/70 hover:bg-white/10 hover:text-white transition-all">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <span>Profile</span>
          </Link>
        </nav>

        <div className="p-4 border-t border-white/10">
          <button
            onClick={handleSummarize}
            disabled={summarizing || messages.length === 0}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 text-blue-100 rounded-xl text-sm font-medium transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
          >
            {summarizing ? (
              <div className="w-4 h-4 border-2 border-blue-200 border-t-transparent rounded-full animate-spin" />
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            )}
            {summarizing ? 'Summarizing...' : 'Summarize Chat'}
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* ── Main area ───────────────────────────────────────────────────────── */}
      <div className="flex-1 flex flex-col lg:ml-72 min-w-0 overflow-hidden">

        {/* Header */}
        <header className="flex-shrink-0 bg-white border-b border-blue-100 z-30">
          <div className="flex items-center gap-3 px-4 sm:px-6 py-4">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-blue-50">
              <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div className="w-9 h-9 bg-blue-100 rounded-full flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="font-bold text-blue-950 text-sm truncate">
                {vaultInfo?.lawyer ? vaultInfo.lawyer.name : 'Case Chat'}
              </h1>
              <p className="text-xs text-blue-800/50 font-mono truncate">{vaultId}</p>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-green-600 flex-shrink-0">
              <span className="w-2 h-2 bg-green-500 rounded-full" />
              <span className="hidden sm:inline">Live</span>
            </div>
          </div>
        </header>

        {/* Mobile panel tab switcher */}
        <div className="lg:hidden flex-shrink-0 flex bg-white border-b border-blue-100">
          <button
            onClick={() => setAiMode(false)}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
              !aiMode
                ? 'border-blue-950 text-blue-950 bg-blue-50/50'
                : 'border-transparent text-blue-800/40 hover:text-blue-950'
            }`}
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            Lawyer Chat
          </button>
          <button
            onClick={() => setAiMode(true)}
            className={`flex-1 flex items-center justify-center gap-2 py-2.5 text-xs font-semibold border-b-2 transition-colors ${
              aiMode
                ? 'border-blue-600 text-blue-700 bg-blue-50/50'
                : 'border-transparent text-blue-800/40 hover:text-blue-700'
            }`}
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            AI Assistant
          </button>
        </div>

        {/* Error banner */}
        {error && (
          <div className="flex-shrink-0 mx-4 sm:mx-6 mt-3 px-4 py-3 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex items-center justify-between gap-3">
            <span>{error}</span>
            <button onClick={() => setError('')} className="text-red-400 hover:text-red-600 flex-shrink-0">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        )}

        {/* ── Two-panel message area ─────────────────────────────────────────── */}
        <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">

          {/* Panel 1: Lawyer Conversation */}
          <div className={`${!aiMode ? 'flex' : 'hidden'} lg:flex flex-col flex-1 min-h-0 overflow-hidden lg:border-r border-blue-100`}>

            {/* Desktop panel header */}
            <div className="hidden lg:flex items-center gap-2.5 px-4 py-2.5 bg-white border-b border-blue-100 flex-shrink-0">
              <div className="w-6 h-6 bg-blue-950 rounded-full flex items-center justify-center flex-shrink-0">
                <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <div>
                <span className="text-xs font-bold text-blue-950">Lawyer Conversation</span>
                <span className="text-blue-800/40 text-xs ml-2">Messages between you and your lawyer</span>
              </div>
              <span className="ml-auto text-xs font-mono text-blue-800/30 bg-blue-50 px-2 py-0.5 rounded-full">{lawyerMessages.length}</span>
            </div>

            {/* Message list */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
              {lawyerMessages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full py-10 text-center">
                  <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center mb-3">
                    <svg className="w-7 h-7 text-blue-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                  </div>
                  <p className="text-blue-950 font-semibold text-sm">No messages yet</p>
                  <p className="text-blue-800/40 text-xs mt-1">Start the conversation with your lawyer</p>
                </div>
              ) : (
                lawyerMessages.map((msg) => {
                  const isMine = msg.sender_role === 'user';
                  return (
                    <div key={msg._id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-xs sm:max-w-sm lg:max-w-md group ${isMine ? '' : 'flex items-end gap-2'}`}>
                        {!isMine && (
                          <div className="w-8 h-8 rounded-full bg-blue-950 flex items-center justify-center flex-shrink-0 mb-1">
                            <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                            </svg>
                          </div>
                        )}
                        <div className="flex flex-col">
                          {!isMine && (
                            <p className="text-xs text-blue-800/50 mb-1 ml-1">
                              <span className="font-semibold text-blue-950">{msg.sender_id?.name || 'Lawyer'}</span>
                              {msg.message_type === 'ai_generated' && (
                                <span className="ml-1 text-blue-400">(AI-assisted)</span>
                              )}
                            </p>
                          )}
                          <div className={`px-4 py-3 text-sm leading-relaxed ${
                            isMine
                              ? 'bg-blue-950 text-white rounded-2xl rounded-br-sm'
                              : 'bg-white text-blue-950 border border-blue-100 shadow-sm rounded-2xl rounded-bl-sm'
                          }`}>
                            {msg.content}
                          </div>
                          <div className={`flex items-center gap-2 mt-1 ${isMine ? 'justify-end' : 'justify-start ml-1'}`}>
                            <span className="text-xs text-blue-800/40">
                              {new Date(msg.createdAt).toLocaleTimeString('en-LK', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            {!isMine && (
                              <button
                                onClick={() => speak(msg.content)}
                                title="Read aloud"
                                className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-lg hover:bg-blue-100 text-blue-400 hover:text-blue-600"
                              >
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
              <div ref={lawyerEndRef} />
            </div>
          </div>

          {/* Panel 2: AI Legal Assistant */}
          <div className={`${aiMode ? 'flex' : 'hidden'} lg:flex flex-col flex-1 min-h-0 overflow-hidden bg-blue-50/30`}>

            {/* Desktop panel header */}
            <div className="hidden lg:flex items-center gap-2.5 px-4 py-2.5 bg-blue-50 border-b border-blue-200 flex-shrink-0">
              <div className="w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center flex-shrink-0">
                <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
              </div>
              <div>
                <span className="text-xs font-bold text-blue-700">AI Legal Assistant</span>
                <span className="text-blue-700/50 text-xs ml-2">Sri Lankan Traffic Law guidance</span>
              </div>
              <span className="ml-auto text-xs font-mono text-blue-700/40 bg-blue-100 px-2 py-0.5 rounded-full">{aiMessages.length}</span>
            </div>

            {/* Message list */}
            <div className="flex-1 min-h-0 overflow-y-auto px-4 sm:px-5 py-4 space-y-4">
              {aiMessages.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full py-10 text-center">
                  <div className="w-14 h-14 bg-blue-100 rounded-full flex items-center justify-center mb-3">
                    <svg className="w-7 h-7 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <p className="text-blue-700 font-semibold text-sm">AI Legal Assistant</p>
                  <p className="text-blue-700/50 text-xs mt-1 max-w-xs">
                    {aiMode
                      ? 'Ask a question below to get instant guidance on Sri Lankan traffic law.'
                      : 'Switch to "AI Assistant" tab to ask the AI Legal Assistant.'}
                  </p>
                </div>
              ) : (
                aiMessages.map((msg) => {
                  const isQuestion = msg.sender_role === 'user';
                  return (
                    <div key={msg._id} className={`flex ${isQuestion ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-xs sm:max-w-sm lg:max-w-md group ${isQuestion ? '' : 'flex items-end gap-2'}`}>
                        {!isQuestion && (
                          <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center flex-shrink-0 mb-1">
                            <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                            </svg>
                          </div>
                        )}
                        <div className="flex flex-col">
                          {!isQuestion && (
                            <p className="text-xs text-blue-600 font-semibold mb-1 ml-1">AI Legal Assistant</p>
                          )}
                          <div className={`px-4 py-3 text-sm leading-relaxed ${
                            isQuestion
                              ? 'bg-blue-200 text-blue-950 rounded-2xl rounded-br-sm'
                              : 'bg-white text-blue-950 border border-blue-200 shadow-sm rounded-2xl rounded-bl-sm'
                          }`}>
                            {msg.content}
                          </div>
                          <div className={`flex items-center gap-2 mt-1 ${isQuestion ? 'justify-end' : 'justify-start ml-1'}`}>
                            <span className="text-xs text-blue-700/40">
                              {new Date(msg.createdAt).toLocaleTimeString('en-LK', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                            {!isQuestion && (
                              <button
                                onClick={() => speak(msg.content)}
                                title="Read aloud"
                                className="opacity-0 group-hover:opacity-100 transition-opacity p-1 rounded-lg hover:bg-blue-100 text-blue-400 hover:text-blue-600"
                              >
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
              <div ref={aiEndRef} />
            </div>
          </div>
        </div>

        {/* ── Input area ────────────────────────────────────────────────────── */}
        <div className="flex-shrink-0 bg-white border-t border-blue-100 px-4 sm:px-6 py-4">

          {/* Mode toggle */}
          <div className="flex items-center gap-2 mb-3">
            <button
              onClick={() => setAiMode(false)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                !aiMode ? 'bg-blue-950 text-white' : 'text-blue-800/50 hover:bg-blue-50 hover:text-blue-950'
              }`}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              Message Lawyer
            </button>
            <button
              onClick={() => setAiMode(true)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                aiMode ? 'bg-blue-600 text-white' : 'text-blue-800/50 hover:bg-blue-50 hover:text-blue-700'
              }`}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              Ask AI Assistant
            </button>
          </div>

          {aiMode && (
            <p className="text-xs text-blue-700 bg-blue-50 border border-blue-100 rounded-lg px-3 py-2 mb-3">
              Ask the AI Legal Assistant for instant guidance on Sri Lankan traffic law.
            </p>
          )}
          {!aiMode && !vaultInfo?.lawyer && (
            <p className="text-xs text-amber-700 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2 mb-3">
              No lawyer assigned yet.{' '}
              <Link href="/citizen/dashboard" className="underline font-semibold">Book a lawyer</Link>
              {' '}or switch to AI Assistant for instant help.
            </p>
          )}

          <div className="flex items-end gap-3">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={aiMode ? 'Ask the AI Legal Assistant… (Enter to send)' : 'Type a message to your lawyer… (Enter to send)'}
              disabled={sending || aiLoading}
              rows={1}
              maxLength={2000}
              className="flex-1 resize-none px-4 py-3 bg-blue-50/60 border-2 border-blue-100 rounded-xl text-sm text-blue-950 placeholder-blue-300 focus:outline-none focus:border-blue-950 focus:bg-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              style={{ minHeight: '44px', maxHeight: '120px' }}
            />
            <button
              onClick={aiMode ? handleAskAI : handleSend}
              disabled={!input.trim() || sending || aiLoading}
              className={`p-3 text-white rounded-xl transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex-shrink-0 ${
                aiMode ? 'bg-blue-600 hover:bg-blue-500' : 'bg-blue-950 hover:bg-blue-900'
              }`}
            >
              {sending || aiLoading ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
              )}
            </button>
          </div>
          <p className="text-right text-xs text-blue-800/30 mt-1.5">{input.length}/2000</p>
        </div>
      </div>

      {/* ── Summary Dialog ──────────────────────────────────────────────────── */}
      {showSummary && summaryData && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={() => setShowSummary(false)}>
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="bg-blue-950 px-6 py-4 rounded-t-2xl flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-white/10 rounded-xl flex items-center justify-center">
                  <svg className="w-4 h-4 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-white font-bold text-base">Chat Summary</h2>
                  <p className="text-blue-200/70 text-xs">{vaultId}</p>
                </div>
              </div>
              <button onClick={() => setShowSummary(false)} className="text-white/60 hover:text-white text-2xl font-light leading-none">&times;</button>
            </div>

            <div className="overflow-y-auto flex-1 p-5 space-y-4">

              {/* ── Primary: AI-generated full conversation summary ── */}
              {summaryData.full ? (
                <div className="rounded-xl border-2 border-blue-300 overflow-hidden">
                  <div className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-blue-700 to-blue-600">
                    <svg className="w-4 h-4 text-white flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                    </svg>
                    <span className="text-white text-xs font-bold uppercase tracking-wider">AI Summary</span>
                    <span className="ml-auto text-blue-200 text-xs">Flan-T5 · Full Conversation</span>
                  </div>
                  <p className="px-4 py-3 text-sm text-blue-950 leading-relaxed whitespace-pre-line bg-blue-50">{summaryData.full}</p>
                </div>
              ) : (
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-700 flex items-center gap-2">
                  <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  AI summary unavailable (Flask offline). Showing message breakdown below.
                </div>
              )}

              {/* ── Secondary: per-role message breakdown ── */}
              <p className="text-xs font-semibold text-blue-800/40 uppercase tracking-wider px-1">Message Breakdown</p>

              <div className="rounded-xl border border-blue-100 overflow-hidden">
                <div className="flex items-center gap-2 px-4 py-2 bg-blue-950">
                  <svg className="w-4 h-4 text-blue-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  <span className="text-white text-xs font-semibold uppercase tracking-wider">Citizen Messages</span>
                </div>
                <p className="px-4 py-3 text-sm text-blue-900 leading-relaxed whitespace-pre-line bg-blue-50">{summaryData.citizen}</p>
              </div>

              <div className="rounded-xl border border-blue-100 overflow-hidden">
                <div className="flex items-center gap-2 px-4 py-2 bg-blue-800">
                  <svg className="w-4 h-4 text-blue-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                  <span className="text-white text-xs font-semibold uppercase tracking-wider">Lawyer Messages</span>
                </div>
                <p className="px-4 py-3 text-sm text-blue-900 leading-relaxed whitespace-pre-line bg-blue-50">{summaryData.lawyer}</p>
              </div>

              <div className="rounded-xl border border-blue-100 overflow-hidden">
                <div className="flex items-center gap-2 px-4 py-2 bg-blue-600">
                  <svg className="w-4 h-4 text-blue-100" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                  <span className="text-white text-xs font-semibold uppercase tracking-wider">AI Legal Assistant</span>
                </div>
                <p className="px-4 py-3 text-sm text-blue-900 leading-relaxed whitespace-pre-line bg-blue-50">{summaryData.ai}</p>
              </div>

            </div>

            <div className="px-5 pb-5 pt-3 border-t border-blue-100 flex items-center gap-3 flex-shrink-0">
              <button
                onClick={() => speak(summaryData.full ?? `Citizen: ${summaryData.citizen}. Lawyer: ${summaryData.lawyer}. AI: ${summaryData.ai}`)}
                className="flex items-center gap-2 px-4 py-2.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-xl text-sm font-semibold transition-colors border border-blue-200"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072M12 6v12m0 0l-3-3m3 3l3-3" />
                </svg>
                Read Aloud
              </button>
              <button
                onClick={() => setShowSummary(false)}
                className="flex-1 py-2.5 bg-blue-950 hover:bg-blue-900 text-white rounded-xl text-sm font-semibold transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
