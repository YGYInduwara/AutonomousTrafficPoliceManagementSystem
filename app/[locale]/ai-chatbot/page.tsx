'use client';

import React, { useState, useCallback, useEffect } from 'react';
import ChatHeader from './components/ChatHeader';
import ChatWindow from './components/ChatWindow';
import ChatInput from './components/ChatInput';

interface Message {
  role: 'user' | 'bot';
  content: string;
  timestamp: Date;
}

interface HistorySession {
  sessionId: string;
  title: string;
  messageCount: number;
  createdAt: string;
}

export default function AiChatbotPage() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'bot',
      content:
        'ආයුබෝවන්! I am the Traffic Police AI Assistant.\n\nYou can ask me in:\n🇬🇧 English — "What is the fine for speeding?"\n🇱🇰 සිංහල — "වේගය ඉක්මවීමේ දඩය කීයද?"\n💬 Singlish — "speed dada keeyada?"\n\nAsk me about traffic laws, fines, and penalties in Sri Lanka.',
      timestamp: new Date(),
    },
  ]);
  const [isTyping, setIsTyping] = useState(false);
  const [sessionId, setSessionId] = useState(
    () => `CHAT-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`
  );
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [historyList, setHistoryList] = useState<HistorySession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);

  // Load chat history list
  const loadHistoryList = useCallback(async () => {
    try {
      const res = await fetch('/api/ai-chatbot/history');
      const data = await res.json();
      if (data.histories) {
        setHistoryList(data.histories);
      }
    } catch {
      // Silently fail
    }
  }, []);

  useEffect(() => {
    loadHistoryList();
  }, [loadHistoryList]);

  const handleSend = useCallback(
    async (text: string) => {
      const userMessage: Message = {
        role: 'user',
        content: text,
        timestamp: new Date(),
      };

      setMessages((prev) => [...prev, userMessage]);
      setIsTyping(true);

      try {
        const res = await fetch('/api/ai-chatbot/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: text, sessionId }),
        });

        const data = await res.json();
        const botMessage: Message = {
          role: 'bot',
          content: data.reply || 'Sorry, I could not process your request.',
          timestamp: new Date(),
        };

        setMessages((prev) => [...prev, botMessage]);

        // Refresh history list after each exchange
        setTimeout(() => loadHistoryList(), 500);
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            role: 'bot',
            content: 'Connection error. Please make sure the chatbot server is running.',
            timestamp: new Date(),
          },
        ]);
      } finally {
        setIsTyping(false);
      }
    },
    [sessionId, loadHistoryList]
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
    const newId = `CHAT-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    setSessionId(newId);
    setActiveSessionId(null);
    setMessages([
      {
        role: 'bot',
        content:
          'ආයුබෝවන්! I am the Traffic Police AI Assistant.\n\nYou can ask me in:\n🇬🇧 English — "What is the fine for speeding?"\n🇱🇰 සිංහල — "වේගය ඉක්මවීමේ දඩය කීයද?"\n💬 Singlish — "speed dada keeyada?"\n\nAsk me about traffic laws, fines, and penalties in Sri Lanka.',
        timestamp: new Date(),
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
          {historyList.length === 0 ? (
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
        <ChatInput onSend={handleSend} disabled={isTyping} />
      </div>
    </div>
  );
}
