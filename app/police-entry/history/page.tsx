'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import AdminSidebar from '@/components/AdminSidebar';
import { exportToPdf } from '../components/ConversationExport';

interface ConversationMessage {
  speaker: string;
  text: string;
  language: string;
  timestamp: string;
}

interface PoliceEntry {
  _id: string;
  sessionId: string;
  officerName: string;
  caseNumber?: string;
  location?: string;
  conversation: ConversationMessage[];
  status: string;
  createdAt: string;
  updatedAt: string;
}

export default function PoliceEntryHistoryPage() {
  const router = useRouter();
  const [entries, setEntries] = useState<PoliceEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedEntry, setSelectedEntry] = useState<PoliceEntry | null>(null);
  const [search, setSearch] = useState('');
  const [authChecked, setAuthChecked] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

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

  const fetchEntries = useCallback(async () => {
    try {
      const res = await fetch('/api/police-entry/history');
      const data = await res.json();
      if (data.entries) {
        setEntries(data.entries);
      }
    } catch {
      console.error('Failed to fetch entries');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchEntries();
  }, [fetchEntries]);

  const filtered = entries.filter(
    (e) =>
      e.officerName.toLowerCase().includes(search.toLowerCase()) ||
      e.caseNumber?.toLowerCase().includes(search.toLowerCase()) ||
      e.location?.toLowerCase().includes(search.toLowerCase()) ||
      e.sessionId.toLowerCase().includes(search.toLowerCase())
  );

  const handleExportPdf = async (entry: PoliceEntry) => {
    await exportToPdf({
      conversation: entry.conversation.map((m) => ({
        ...m,
        timestamp: new Date(m.timestamp),
      })),
      officerName: entry.officerName,
      caseNumber: entry.caseNumber || '',
      location: entry.location || '',
      sessionId: entry.sessionId,
    });
  };

  const statusColor: Record<string, string> = {
    active: 'bg-green-500/20 text-green-400 border-green-500/30',
    completed: 'bg-blue-500/20 text-blue-400 border-blue-500/30',
    archived: 'bg-gray-500/20 text-gray-400 border-gray-500/30',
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
      <div className="flex-1 lg:ml-64 min-w-0">

      {/* Header */}
      <div className="bg-[#0f2847] border-b border-white/10 px-6 py-3">
        <div className="max-w-6xl mx-auto flex items-center gap-4">
          <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-white/10">
            <svg className="w-5 h-5 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" /></svg>
          </button>
          <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-xl">
            📋
          </div>
          <div className="flex-1">
            <h1 className="text-lg font-bold">Saved Police Entries</h1>
            <p className="text-xs text-gray-400">View and manage recorded inquiry sessions</p>
          </div>
          <Link
            href="/police-entry"
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-medium transition-colors"
          >
            <span>🎙️</span> New Recording
          </Link>
        </div>
      </div>

      <div className="max-w-6xl mx-auto p-6 space-y-6">
        {/* Search */}
        <div className="bg-white/5 backdrop-blur-md rounded-2xl border border-white/10 p-4">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full bg-white/10 border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors"
            placeholder="Search by officer name, case number, location, or session ID..."
          />
        </div>

        {/* Entry List */}
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-blue-500"></div>
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-20">
            <div className="text-5xl mb-4">📭</div>
            <p className="text-gray-400 text-sm">
              {search ? 'No entries match your search' : 'No saved entries yet'}
            </p>
            {!search && (
              <Link
                href="/police-entry"
                className="inline-block mt-4 px-5 py-2 bg-blue-600 hover:bg-blue-700 rounded-xl text-sm font-medium transition-colors"
              >
                Start a Recording
              </Link>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((entry) => (
              <div
                key={entry._id}
                className={`bg-white/5 backdrop-blur-md rounded-2xl border transition-all duration-200 ${
                  selectedEntry?._id === entry._id
                    ? 'border-blue-500/50'
                    : 'border-white/10 hover:border-white/20'
                }`}
              >
                {/* Summary Row */}
                <div
                  className="flex items-center gap-4 px-5 py-4 cursor-pointer"
                  onClick={() =>
                    setSelectedEntry(selectedEntry?._id === entry._id ? null : entry)
                  }
                >
                  <div className="w-10 h-10 bg-blue-600/20 rounded-xl flex items-center justify-center text-lg flex-shrink-0">
                    🎙️
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3">
                      <span className="font-semibold text-sm truncate">
                        {entry.officerName}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-bold uppercase rounded-full border ${
                          statusColor[entry.status] || statusColor.active
                        }`}
                      >
                        {entry.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 mt-1 text-xs text-gray-400">
                      {entry.caseNumber && <span>📁 {entry.caseNumber}</span>}
                      {entry.location && <span>📍 {entry.location}</span>}
                      <span>💬 {entry.conversation.length} messages</span>
                      <span>
                        🕐{' '}
                        {new Date(entry.createdAt).toLocaleDateString('en-LK', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-shrink-0">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleExportPdf(entry);
                      }}
                      className="px-3 py-1.5 bg-white/10 hover:bg-white/20 rounded-lg text-xs font-medium transition-colors"
                      title="Download PDF"
                    >
                      📄 PDF
                    </button>
                    <svg
                      className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${
                        selectedEntry?._id === entry._id ? 'rotate-180' : ''
                      }`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 9l-7 7-7-7"
                      />
                    </svg>
                  </div>
                </div>

                {/* Expanded Conversation */}
                {selectedEntry?._id === entry._id && (
                  <div className="px-5 pb-5 border-t border-white/10">
                    <div className="mt-4 space-y-3 max-h-[500px] overflow-y-auto pr-2">
                      {entry.conversation.map((msg, idx) => {
                        const isOfficer = msg.speaker === 'Speaker 1';
                        return (
                          <div
                            key={idx}
                            className={`flex ${isOfficer ? 'justify-start' : 'justify-end'}`}
                          >
                            <div
                              className={`max-w-[75%] rounded-2xl px-4 py-3 ${
                                isOfficer
                                  ? 'bg-blue-600/20 border border-blue-500/20'
                                  : 'bg-emerald-600/20 border border-emerald-500/20'
                              }`}
                            >
                              <div className="flex items-center gap-2 mb-1">
                                <span
                                  className={`text-[10px] font-bold uppercase tracking-wider ${
                                    isOfficer ? 'text-blue-400' : 'text-emerald-400'
                                  }`}
                                >
                                  {isOfficer ? '👮 Officer' : '🧑 Civilian'}
                                </span>
                                <span className="text-[10px] text-gray-500">
                                  {msg.language === 'si' ? '🇱🇰' : '🇬🇧'}
                                </span>
                                <span className="text-[10px] text-gray-500">
                                  {new Date(msg.timestamp).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                              <p className="text-sm text-gray-200 leading-relaxed whitespace-pre-wrap">
                                {msg.text}
                              </p>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="mt-4 pt-3 border-t border-white/10 flex items-center gap-3 text-xs text-gray-500">
                      <span>Session: {entry.sessionId}</span>
                      <span className="ml-auto">
                        Last updated:{' '}
                        {new Date(entry.updatedAt).toLocaleString('en-LK')}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      </div>
    </div>
  );
}
