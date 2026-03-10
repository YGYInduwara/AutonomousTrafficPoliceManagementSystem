'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';

interface AnalysisResult {
  classification?: string;
  confidence?: number;
  insights?: string;
  recommendations?: string;
  word_count?: number;
  analyzed_at?: string;
}

interface LegalDoc {
  _id: string;
  title: string;
  content: string;
  doc_type: 'uploaded' | 'generated';
  template_type?: string;
  analysis?: AnalysisResult;
  uploader_role: string;
  createdAt: string;
}

interface Comment {
  _id: string;
  author_name: string;
  author_role: string;
  content: string;
  createdAt: string;
}

interface Template {
  id: string;
  label: string;
  description: string;
}

interface ActivityEntry {
  _id: string;
  actor_name: string;
  actor_role: string;
  action: string;
  target?: string;
  createdAt: string;
}

const ACTION_LABELS: Record<string, string> = {
  uploaded_document:  'Uploaded a document',
  analyzed_document:  'Analyzed a document',
  generated_document: 'Generated a document',
  added_comment:      'Added a comment',
  shared_vault:       'Shared vault access',
  removed_access:     'Removed vault access',
  used_legal_assist:  'Used Legal Assist',
  deleted_document:   'Deleted a document',
};

type Tab = 'documents' | 'evidence' | 'generate' | 'legal-assist' | 'comments' | 'activity';

const TABS: { id: Tab; label: string }[] = [
  { id: 'evidence',     label: 'Evidence Files' },
  { id: 'documents',    label: 'Legal Documents' },
  { id: 'generate',     label: 'Generate (AI)' },
  { id: 'legal-assist', label: 'Legal Assist' },
  { id: 'comments',     label: 'Comments' },
  { id: 'activity',     label: 'Activity' },
];

/* ─── Icon helper ───────────────────────────────────────────────────────── */
function Icon({ d, className = 'w-5 h-5' }: { d: string; className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} />
    </svg>
  );
}

/* ─── SVG paths ─────────────────────────────────────────────────────────── */
const P = {
  home:     'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
  chat:     'M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z',
  doc:      'M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z',
  store:    'M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z',
  logout:   'M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1',
  shield:   'M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4',
  ai:       'M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z',
  generate: 'M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7',
  comment:  'M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z',
  activity: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z',
};

/* ─── Sidebar nav tabs with icons ───────────────────────────────────────── */
const NAV_TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'evidence',     label: 'Evidence Files',  icon: P.shield },
  { id: 'documents',    label: 'Legal Documents', icon: P.doc },
  { id: 'generate',     label: 'Generate (AI)',   icon: P.generate },
  { id: 'legal-assist', label: 'Legal Assist',    icon: P.ai },
  { id: 'comments',     label: 'Comments',        icon: P.comment },
  { id: 'activity',     label: 'Activity',        icon: P.activity },
];

export default function LawyerDocumentsPage() {
  const { vaultId } = useParams<{ vaultId: string }>();
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('evidence');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [clock, setClock] = useState('');

  useEffect(() => {
    const tick = () =>
      setClock(new Date().toLocaleTimeString('en-LK', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  // Evidence
  const [evidence, setEvidence] = useState<any[]>([]);
  const [evidenceLoading, setEvidenceLoading] = useState(false);

  const [docs, setDocs]         = useState<LegalDoc[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<LegalDoc | null>(null);
  const [analyzing, setAnalyzing] = useState<string | null>(null);

  // Upload state
  const [newTitle, setNewTitle]     = useState('');
  const [newContent, setNewContent] = useState('');
  const [uploading, setUploading]   = useState(false);

  // Generate state
  const [templateType, setTemplateType] = useState('appeal_letter');
  const [genContext, setGenContext]     = useState('');
  const [genTitle, setGenTitle]         = useState('');
  const [generating, setGenerating]     = useState(false);
  const [generatedText, setGeneratedText] = useState('');

  // Legal Assist state
  const [legalQuestion, setLegalQuestion] = useState('');
  const [legalAnswer, setLegalAnswer]     = useState('');
  const [askingLegal, setAskingLegal]     = useState(false);

  // Comments
  const [newComment, setNewComment]       = useState('');
  const [postingComment, setPostingComment] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');

  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  const authHeader = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  useEffect(() => {
    if (!token) { router.push('/login'); return; }
    try {
      const userData = localStorage.getItem('user');
      if (userData) setUser(JSON.parse(userData));
    } catch { /* ignore */ }
  }, [token, router]);

  const fetchEvidence = useCallback(async () => {
    if (!token) return;
    setEvidenceLoading(true);
    try {
      const res = await fetch(`/api/vaults/${vaultId}/evidence`, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      if (data.success) setEvidence(data.evidence || []);
    } catch { /* silent */ }
    finally { setEvidenceLoading(false); }
  }, [vaultId, token]);

  const fetchDocs = useCallback(async () => {
    const res  = await fetch(`/api/vaults/${vaultId}/documents`, { headers: authHeader });
    const data = await res.json();
    if (data.success) setDocs(data.data);
  }, [vaultId]);

  const fetchComments = useCallback(async () => {
    const res  = await fetch(`/api/vaults/${vaultId}/comments`, { headers: authHeader });
    const data = await res.json();
    if (data.success) setComments(data.data);
  }, [vaultId]);

  const fetchActivity = useCallback(async () => {
    const res  = await fetch(`/api/vaults/${vaultId}/activity`, { headers: authHeader });
    const data = await res.json();
    if (data.success) setActivity(data.data);
  }, [vaultId]);

  const fetchTemplates = useCallback(async () => {
    const res  = await fetch('/api/documents/templates');
    const data = await res.json();
    if (data.success) setTemplates(data.data);
  }, []);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    Promise.all([fetchEvidence(), fetchDocs(), fetchComments(), fetchActivity(), fetchTemplates()])
      .catch(() => setError('Failed to load data'))
      .finally(() => setLoading(false));
  }, [vaultId, token]);

  async function handleUpload() {
    if (!newTitle.trim() || !newContent.trim()) return;
    setUploading(true);
    const res  = await fetch(`/api/vaults/${vaultId}/documents`, {
      method: 'POST', headers: authHeader,
      body: JSON.stringify({ title: newTitle, content: newContent, auto_analyze: true }),
    });
    const data = await res.json();
    if (data.success) {
      setNewTitle(''); setNewContent('');
      await fetchDocs(); await fetchActivity();
    } else setError(data.message || 'Upload failed');
    setUploading(false);
  }

  async function handleAnalyze(docId: string) {
    setAnalyzing(docId);
    const res  = await fetch(`/api/vaults/${vaultId}/documents/${docId}/analyze`, {
      method: 'POST', headers: authHeader,
    });
    const data = await res.json();
    if (data.success) {
      await fetchDocs(); await fetchActivity();
      setSelectedDoc(prev => prev?._id === docId ? { ...prev, analysis: data.data.analysis } : prev);
    } else setError(data.message || 'Analysis failed');
    setAnalyzing(null);
  }

  async function handleGenerate() {
    if (!genContext.trim()) return;
    setGenerating(true); setGeneratedText('');
    const res  = await fetch('/api/documents/generate', {
      method: 'POST', headers: authHeader,
      body: JSON.stringify({
        vault_id: vaultId, template_type: templateType,
        context: genContext, title: genTitle || undefined,
      }),
    });
    const data = await res.json();
    if (data.success) {
      setGeneratedText(data.data.content);
      await fetchActivity();
    } else setError(data.message || 'Document generation failed');
    setGenerating(false);
  }

  async function handleLegalAssist() {
    if (!legalQuestion.trim()) return;
    setAskingLegal(true); setLegalAnswer('');
    const res  = await fetch(`/api/vaults/${vaultId}/legal-assist`, {
      method: 'POST', headers: authHeader,
      body: JSON.stringify({ question: legalQuestion }),
    });
    const data = await res.json();
    if (data.success) {
      setLegalAnswer(data.response || 'No answer returned.');
      await fetchActivity();
    } else setError(data.message || 'Legal Assist failed');
    setAskingLegal(false);
  }

  async function handlePostComment() {
    if (!newComment.trim()) return;
    setPostingComment(true);
    const res  = await fetch(`/api/vaults/${vaultId}/comments`, {
      method: 'POST', headers: authHeader,
      body: JSON.stringify({ content: newComment }),
    });
    const data = await res.json();
    if (data.success) { setNewComment(''); await fetchComments(); await fetchActivity(); }
    else setError(data.message || 'Failed to post comment');
    setPostingComment(false);
  }

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/login');
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-3">
          <div className="w-10 h-10 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" />
          <span className="text-gray-500 text-sm">Loading case workspace…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* ── Sidebar ──────────────────────────────────────────────────────────── */}
      <aside className={`fixed inset-y-0 left-0 w-64 bg-blue-950 flex flex-col z-50 transition-transform duration-300 ease-in-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}>

        {/* Brand */}
        <div className="px-5 py-5 border-b border-white/10 flex-shrink-0">
          <Link href="/lawyer/dashboard" className="flex items-center gap-3">
            <div className="w-9 h-9 bg-blue-700 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg shadow-blue-950/40">
              <img
                src="/logo.png" alt="ATPMS"
                className="w-7 h-7 object-contain"
                onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
              />
            </div>
            <div>
              <p className="text-white font-black text-base leading-none tracking-tight">ATPMS</p>
              <p className="text-blue-300 text-[11px] mt-0.5 font-medium">Lawyer Portal</p>
            </div>
          </Link>
        </div>

        {/* User card */}
        <div className="px-4 py-4 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center gap-3 p-3 bg-blue-900 rounded-xl">
            <div className="w-10 h-10 bg-blue-700 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0 shadow">
              {user?.name?.charAt(0)?.toUpperCase() || 'L'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-white text-sm font-semibold truncate">{user?.name || 'Lawyer'}</p>
              <p className="text-blue-300 text-[11px] truncate">{user?.specialization || 'Attorney at Law'}</p>
            </div>
            <span className="w-2.5 h-2.5 bg-green-400 rounded-full flex-shrink-0 ring-2 ring-blue-950" />
          </div>
          <p className="text-center text-blue-300/60 text-xs font-mono mt-2.5 tabular-nums">{clock}</p>
        </div>

        {/* Current case */}
        <div className="px-4 py-3 border-b border-white/10 flex-shrink-0 bg-white/5">
          <p className="text-blue-300/70 text-[10px] font-bold uppercase tracking-widest mb-1.5">Current Case</p>
          <p className="text-white font-mono text-xs bg-white/10 rounded-lg px-3 py-2 break-all">{vaultId}</p>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-5 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-blue-800">

          {/* WORKSPACE */}
          <div>
            <p className="text-blue-300/70 text-[10px] font-bold uppercase tracking-widest px-2 mb-1.5 select-none">WORKSPACE</p>
            <div className="space-y-0.5">
              <Link href="/lawyer/dashboard"
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-blue-200 hover:bg-blue-900 hover:text-white transition-all duration-150">
                <Icon d={P.home} className="w-4 h-4 flex-shrink-0" />
                <span className="font-medium">Dashboard</span>
              </Link>
              <Link href="/lawyer/marketplace"
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-blue-200 hover:bg-blue-900 hover:text-white transition-all duration-150">
                <Icon d={P.store} className="w-4 h-4 flex-shrink-0" />
                <span className="font-medium">Marketplace</span>
              </Link>
            </div>
          </div>

          {/* COMMUNICATION */}
          <div>
            <p className="text-blue-300/70 text-[10px] font-bold uppercase tracking-widest px-2 mb-1.5 select-none">COMMUNICATION</p>
            <div className="space-y-0.5">
              <Link href={`/lawyer/chat/${vaultId}`}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-blue-200 hover:bg-blue-900 hover:text-white transition-all duration-150">
                <Icon d={P.chat} className="w-4 h-4 flex-shrink-0" />
                <span className="font-medium">Client Chat</span>
              </Link>
            </div>
          </div>

          {/* CASE WORKSPACE */}
          <div>
            <p className="text-blue-300/70 text-[10px] font-bold uppercase tracking-widest px-2 mb-1.5 select-none">CASE WORKSPACE</p>
            <div className="space-y-0.5">
              {NAV_TABS.map(item => {
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => { setTab(item.id); setSidebarOpen(false); }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-left transition-all duration-150
                      ${active
                        ? 'bg-blue-700 text-white shadow-sm'
                        : 'text-blue-200 hover:bg-blue-900 hover:text-white'
                      }`}
                  >
                    <Icon d={item.icon} className="w-4 h-4 flex-shrink-0" />
                    <span className="font-medium flex-1">{item.label}</span>
                    {active && <span className="w-1.5 h-1.5 bg-white/70 rounded-full" />}
                  </button>
                );
              })}
            </div>
          </div>
        </nav>

        {/* Footer */}
        <div className="px-3 pb-4 pt-3 border-t border-white/10 flex-shrink-0 space-y-2">
          {user?.barCouncilId && (
            <div className="px-3 py-2.5 bg-blue-900 rounded-xl">
              <p className="text-blue-300/70 text-[10px] font-bold uppercase tracking-wider">Bar Council ID</p>
              <p className="text-blue-100 text-xs font-mono mt-0.5">{user.barCouncilId}</p>
            </div>
          )}
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-colors"
          >
            <Icon d={P.logout} className="w-4 h-4" />
            <span className="font-medium">Sign Out</span>
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* ── Main content ─────────────────────────────────────────────────────── */}
      <main className="flex-1 lg:ml-64 min-w-0">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-gray-100 transition-colors">
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div>
              <h1 className="text-xl font-black text-blue-950">Case Documents & AI Tools</h1>
              <p className="text-xs text-gray-500 font-mono">{vaultId}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href={`/lawyer/chat/${vaultId}`}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg transition-colors">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              Chat
            </Link>
            <Link href="/lawyer/dashboard"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-semibold rounded-lg transition-colors">
              ← Dashboard
            </Link>
          </div>
        </header>

        <div className="p-6">
          {/* Error */}
          {error && (
            <div className="mb-5 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex justify-between items-start">
              <span>{error}</span>
              <button onClick={() => setError('')} className="ml-3 text-red-400 hover:text-red-600 font-bold">✕</button>
            </div>
          )}

          {/* Tab bar */}
          <div className="flex gap-1 mb-6 border-b border-gray-200 overflow-x-auto">
            {TABS.map(t => (
              <button key={t.id} onClick={() => setTab(t.id)}
                className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap rounded-t transition-colors ${
                  tab === t.id
                    ? 'bg-white border border-b-white border-gray-200 -mb-px text-blue-950 font-bold'
                    : 'text-gray-500 hover:text-gray-700'
                }`}>
                {t.label}
              </button>
            ))}
          </div>

          {/* ── EVIDENCE FILES TAB ─────────────────────────────────────────── */}
          {tab === 'evidence' && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                  <div>
                    <h3 className="font-bold text-blue-950">Evidence Files</h3>
                    <p className="text-xs text-gray-500 mt-0.5">Uploaded by police, citizen, or other authorized parties</p>
                  </div>
                  <span className="text-xs text-gray-400 bg-gray-100 px-2 py-1 rounded-full">{evidence.length} file{evidence.length !== 1 ? 's' : ''}</span>
                </div>
                {evidenceLoading ? (
                  <div className="flex justify-center py-12"><div className="w-8 h-8 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" /></div>
                ) : evidence.length === 0 ? (
                  <div className="text-center py-14 text-gray-400">
                    <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                    </svg>
                    <p className="text-sm font-medium">No evidence files yet</p>
                    <p className="text-xs mt-1">The police officer or citizen can upload evidence to this vault</p>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-50">
                    {evidence.map((ef: any) => (
                      <div key={ef._id} className="px-5 py-4 flex items-start gap-4 hover:bg-gray-50">
                        <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0">
                          <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            {ef.file_type === 'image' ? (
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            ) : ef.file_type === 'video' ? (
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.68v6.64a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                            ) : (
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                            )}
                          </svg>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm text-gray-900 truncate">{ef.original_name}</p>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap text-xs text-gray-400">
                            <span className="capitalize">{ef.file_type}</span>
                            <span>·</span>
                            <span>{ef.file_size < 1024 * 1024 ? `${(ef.file_size / 1024).toFixed(1)} KB` : `${(ef.file_size / (1024 * 1024)).toFixed(1)} MB`}</span>
                            {ef.uploaded_by && <><span>·</span><span>by {ef.uploaded_by.name} ({ef.uploaded_by.role})</span></>}
                          </div>
                          {ef.description && <p className="text-xs text-gray-500 italic mt-1">{ef.description}</p>}
                          {ef.hash && <p className="text-xs text-gray-300 font-mono truncate mt-1">SHA-256: {ef.hash}</p>}
                          {ef.file_type === 'image' && (
                            <img src={ef.file_url} alt={ef.original_name} className="mt-3 max-h-40 rounded-xl border border-gray-200 object-cover cursor-pointer hover:opacity-90" onClick={() => window.open(ef.file_url, '_blank')} />
                          )}
                          <div className="flex gap-2 mt-3">
                            <a href={ef.file_url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-blue-600 border border-blue-200 px-3 py-1 rounded-lg hover:bg-blue-50">View</a>
                            <a href={ef.file_url} download={ef.original_name} className="text-xs font-semibold text-gray-600 border border-gray-200 px-3 py-1 rounded-lg hover:bg-gray-50">Download</a>
                          </div>
                        </div>
                        <p className="text-xs text-gray-400 flex-shrink-0">{new Date(ef.uploaded_at).toLocaleDateString('en-LK', { month: 'short', day: 'numeric', year: 'numeric' })}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ── DOCUMENTS TAB ──────────────────────────────────────────────── */}
          {tab === 'documents' && (() => {
            // Evidence Vault only contains uploaded documents (generated drafts are excluded)
            const vaultDocs = docs.filter(d => d.doc_type !== 'generated');

            // Read-only for any document NOT uploaded by a lawyer (police/citizen/admin evidence)
            const isReadOnly = (doc: LegalDoc) => !['lawyer', 'admin'].includes(doc.uploader_role);

            // Badge config per uploader role
            const roleBadge = (doc: LegalDoc) => {
              if (doc.uploader_role === 'police')
                return { label: 'Police Evidence · Read Only', cls: 'bg-orange-100 text-orange-700 border-orange-200', lock: true };
              if (doc.uploader_role === 'user')
                return { label: 'Citizen Document · Read Only', cls: 'bg-blue-100 text-blue-700 border-blue-200', lock: true };
              if (doc.uploader_role === 'lawyer')
                return { label: 'Your Document', cls: 'bg-emerald-100 text-emerald-700 border-emerald-200' };
              return { label: doc.uploader_role, cls: 'bg-gray-100 text-gray-600 border-gray-200' };
            };

            const readOnlyContentBg = (doc: LegalDoc) => {
              if (doc.uploader_role === 'police') return 'bg-orange-50 border-orange-100';
              if (doc.uploader_role === 'user')   return 'bg-blue-50 border-blue-100';
              return 'bg-gray-50 border-gray-100';
            };

            const readOnlyNote = (doc: LegalDoc) => {
              if (doc.uploader_role === 'police') return { text: 'Read-only police evidence — cannot be modified or deleted', cls: 'text-orange-600' };
              if (doc.uploader_role === 'user')   return { text: 'Read-only citizen document — cannot be modified or deleted', cls: 'text-blue-600' };
              return null;
            };

            return (
              <div className="space-y-5">

                {/* ── Evidence Vault header ── */}
                <div className="bg-white rounded-2xl border-2 border-blue-950/10 overflow-hidden">
                  <div className="flex items-center gap-3 px-5 py-4 bg-blue-950 rounded-t-2xl">
                    <svg className="w-5 h-5 text-white flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                    </svg>
                    <div className="flex-1">
                      <p className="font-bold text-white text-sm">Evidence Vault</p>
                      <p className="text-blue-200/70 text-xs">
                        All case documents — police evidence and citizen submissions are <span className="font-semibold text-blue-200">read-only</span>. Your uploaded documents are fully manageable.
                      </p>
                    </div>
                    <span className="text-xs font-mono bg-white/20 text-white px-2 py-0.5 rounded-full">{vaultDocs.length} docs</span>
                  </div>

                  {/* Upload form — adds directly to the Evidence Vault */}
                  <div className="px-5 py-4 border-b border-gray-100 bg-gray-50/50">
                    <p className="text-xs font-semibold text-blue-950 mb-3 flex items-center gap-1.5">
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                      Add Document to Evidence Vault
                    </p>
                    <input value={newTitle} onChange={e => setNewTitle(e.target.value)}
                      placeholder="Document title"
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-blue-300 bg-white" />
                    <textarea value={newContent} onChange={e => setNewContent(e.target.value)}
                      placeholder="Paste document text content…"
                      rows={4}
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-blue-300 bg-white" />
                    <button onClick={handleUpload} disabled={uploading || !newTitle.trim() || !newContent.trim()}
                      className="bg-blue-950 text-white text-sm px-6 py-2 rounded-xl hover:bg-blue-900 disabled:opacity-50 font-semibold transition-colors">
                      {uploading ? 'Uploading & Analysing…' : 'Add to Evidence Vault'}
                    </button>
                  </div>

                  {/* Document list */}
                  <div className="divide-y divide-gray-100">
                    {vaultDocs.length === 0 ? (
                      <div className="text-center py-12 px-6">
                        <svg className="w-10 h-10 mx-auto mb-2 text-gray-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                            d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
                        </svg>
                        <p className="text-gray-400 text-sm">No documents in the vault yet.</p>
                        <p className="text-gray-300 text-xs mt-1">Police and citizen submissions appear here automatically once added.</p>
                      </div>
                    ) : (
                      vaultDocs.map(doc => {
                        const ro     = isReadOnly(doc);
                        const badge  = roleBadge(doc);
                        const note   = ro ? readOnlyNote(doc) : null;
                        const bgNote = readOnlyContentBg(doc);
                        return (
                          <div key={doc._id} className={`p-5 ${ro ? 'bg-gray-50/40' : 'bg-white'}`}>
                            <div className="flex justify-between items-start gap-3">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 flex-wrap mb-0.5">
                                  <h3 className="font-bold text-gray-800 text-sm">{doc.title}</h3>
                                  <span className={`inline-flex items-center gap-1 text-xs border px-2 py-0.5 rounded-full font-semibold ${badge.cls}`}>
                                    {(badge as any).lock && (
                                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                          d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                      </svg>
                                    )}
                                    {badge.label}
                                  </span>
                                </div>
                                <p className="text-xs text-gray-400">
                                  {doc.doc_type === 'generated' ? '🤖 AI Generated' : '📄 Uploaded'}
                                  {doc.template_type && <span className="capitalize"> · {doc.template_type.replace(/_/g, ' ')}</span>}
                                  {' · '}{new Date(doc.createdAt).toLocaleDateString('en-LK')}
                                </p>
                              </div>
                              <div className="flex gap-2 flex-shrink-0">
                                <button onClick={() => setSelectedDoc(selectedDoc?._id === doc._id ? null : doc)}
                                  className="text-xs text-blue-600 border border-blue-200 px-3 py-1 rounded-lg hover:bg-blue-50 font-medium">
                                  {selectedDoc?._id === doc._id ? 'Hide' : 'View'}
                                </button>
                                <button onClick={() => handleAnalyze(doc._id)} disabled={analyzing === doc._id}
                                  className="text-xs text-purple-600 border border-purple-200 px-3 py-1 rounded-lg hover:bg-purple-50 disabled:opacity-50 font-medium">
                                  {analyzing === doc._id ? 'Analysing…' : 'Analyse'}
                                </button>
                              </div>
                            </div>

                            {doc.analysis?.classification && (
                              <div className="mt-3 bg-indigo-50 rounded-xl p-3.5 text-sm space-y-1.5">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-bold text-indigo-700">{doc.analysis.classification}</span>
                                  {doc.analysis.confidence && (
                                    <span className="text-xs bg-indigo-100 text-indigo-600 px-2 py-0.5 rounded-full font-medium">
                                      {doc.analysis.confidence}% confidence
                                    </span>
                                  )}
                                  {doc.analysis.word_count && (
                                    <span className="text-xs text-gray-400">{doc.analysis.word_count} words</span>
                                  )}
                                </div>
                                {doc.analysis.insights && (
                                  <p className="text-gray-600 text-xs"><span className="font-semibold">Insights:</span> {doc.analysis.insights}</p>
                                )}
                                {doc.analysis.recommendations && (
                                  <p className="text-gray-600 text-xs"><span className="font-semibold">Recommendation:</span> {doc.analysis.recommendations}</p>
                                )}
                              </div>
                            )}

                            {selectedDoc?._id === doc._id && (
                              <div className={`mt-3 rounded-xl p-4 text-sm text-gray-700 whitespace-pre-wrap max-h-72 overflow-y-auto border ${bgNote}`}>
                                {note && (
                                  <p className={`text-xs font-semibold mb-2 flex items-center gap-1 ${note.cls}`}>
                                    <svg className="w-3.5 h-3.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                    </svg>
                                    {note.text}
                                  </p>
                                )}
                                {doc.content}
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* ── GENERATE TAB ───────────────────────────────────────────────── */}
          {tab === 'generate' && (
            <div className="space-y-5">
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <h2 className="font-bold text-blue-950 mb-1">AI Document Generation</h2>
                <p className="text-xs text-gray-400 mb-5">
                  Generate legal documents from templates. The document is saved to this vault automatically.
                </p>

                <div className="mb-4">
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">Template Type</label>
                  <select value={templateType} onChange={e => setTemplateType(e.target.value)}
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300">
                    {templates.map(t => (
                      <option key={t.id} value={t.id}>{t.label} — {t.description}</option>
                    ))}
                  </select>
                </div>

                <div className="mb-4">
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">Document Title (optional)</label>
                  <input value={genTitle} onChange={e => setGenTitle(e.target.value)}
                    placeholder="Leave blank for auto-generated title"
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300" />
                </div>

                <div className="mb-5">
                  <label className="block text-xs font-semibold text-gray-600 mb-1.5">Case Context / Key Details</label>
                  <textarea value={genContext} onChange={e => setGenContext(e.target.value)}
                    placeholder="Describe the case: client name, violation details, fine amount, grounds for appeal, etc."
                    rows={5}
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300" />
                </div>

                <button onClick={handleGenerate} disabled={generating || !genContext.trim()}
                  className="bg-emerald-600 text-white text-sm px-6 py-2.5 rounded-xl hover:bg-emerald-700 disabled:opacity-50 font-semibold transition-colors">
                  {generating ? 'Generating document…' : 'Generate Document'}
                </button>
              </div>

              {generatedText && (
                <div className="bg-white rounded-2xl shadow-sm border border-emerald-200 p-6">
                  <div className="flex justify-between items-center mb-3">
                    <h3 className="font-bold text-gray-800">Generated Document</h3>
                    <button onClick={() => navigator.clipboard?.writeText(generatedText)}
                      className="text-xs text-emerald-600 border border-emerald-200 px-3 py-1 rounded-lg hover:bg-emerald-50 font-medium">
                      Copy to clipboard
                    </button>
                  </div>
                  <div className="bg-gray-50 rounded-xl p-4 text-sm text-gray-700 whitespace-pre-wrap max-h-96 overflow-y-auto border border-gray-100">
                    {generatedText}
                  </div>
                  <p className="text-xs text-gray-400 mt-2 italic">This is a draft — copy the text above and upload it via the Documents tab to add it to the Evidence Vault.</p>
                </div>
              )}
            </div>
          )}

          {/* ── LEGAL ASSIST TAB ───────────────────────────────────────────── */}
          {tab === 'legal-assist' && (
            <div className="space-y-5">
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <div className="flex items-start gap-4 mb-5">
                  <div className="w-11 h-11 bg-amber-100 rounded-xl flex items-center justify-center flex-shrink-0">
                    <svg className="w-6 h-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                        d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                    </svg>
                  </div>
                  <div>
                    <h2 className="font-bold text-blue-950">AI Legal Assist</h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Ask the AI assistant about Sri Lankan traffic law. Answers are grounded in the Motor Traffic Act
                      with exact section numbers and penalty amounts where available.
                    </p>
                  </div>
                </div>

                <textarea value={legalQuestion} onChange={e => setLegalQuestion(e.target.value)}
                  placeholder="E.g. What are the penalties for driving without a license under Section 3? What is the process for bail in a traffic case?"
                  rows={4}
                  className="w-full border border-gray-200 rounded-xl px-4 py-3 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-amber-300" />
                <button onClick={handleLegalAssist} disabled={askingLegal || !legalQuestion.trim()}
                  className="bg-amber-500 hover:bg-amber-600 text-white text-sm px-6 py-2.5 rounded-xl disabled:opacity-50 font-semibold transition-colors">
                  {askingLegal ? 'Asking AI…' : 'Ask AI Legal Assist'}
                </button>
              </div>

              {legalAnswer && (
                <div className="bg-white rounded-2xl shadow-sm border border-amber-200 p-6">
                  <div className="flex items-center gap-2 mb-3">
                    <div className="w-6 h-6 bg-amber-100 rounded-full flex items-center justify-center">
                      <svg className="w-4 h-4 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                          d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <h3 className="font-bold text-gray-800 text-sm">AI Legal Response</h3>
                  </div>
                  <div className="bg-amber-50 rounded-xl p-4 text-sm text-gray-700 leading-relaxed whitespace-pre-wrap border border-amber-100">
                    {legalAnswer}
                  </div>
                  <p className="text-xs text-gray-400 mt-2 italic">
                    Based on Motor Traffic Act No. 14 of 1951 (as amended). For final advice, verify with official sources.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ── COMMENTS TAB ───────────────────────────────────────────────── */}
          {tab === 'comments' && (
            <div className="space-y-4">
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <h2 className="font-bold text-blue-950 mb-3">Add Case Note</h2>
                <textarea value={newComment} onChange={e => setNewComment(e.target.value)}
                  placeholder="Add a case note, observation, or reminder…"
                  rows={3}
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-blue-300" />
                <button onClick={handlePostComment} disabled={postingComment || !newComment.trim()}
                  className="bg-blue-950 text-white text-sm px-5 py-2.5 rounded-xl hover:bg-blue-900 disabled:opacity-50 font-semibold transition-colors">
                  {postingComment ? 'Posting…' : 'Post Comment'}
                </button>
              </div>

              {comments.length === 0 && (
                <div className="text-center py-10 bg-white rounded-2xl border border-gray-100">
                  <p className="text-gray-400 text-sm">No comments yet.</p>
                </div>
              )}
              {comments.map(c => (
                <div key={c._id} className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                  <div className="flex justify-between text-xs text-gray-400 mb-1">
                    <span className="font-semibold text-gray-700">
                      {c.author_name} <span className="font-normal text-gray-400 capitalize">({c.author_role})</span>
                    </span>
                    <span>{new Date(c.createdAt).toLocaleString('en-LK')}</span>
                  </div>
                  <p className="text-sm text-gray-700 mt-1">{c.content}</p>
                </div>
              ))}
            </div>
          )}

          {/* ── ACTIVITY TAB ───────────────────────────────────────────────── */}
          {tab === 'activity' && (
            <div className="space-y-2">
              {activity.length === 0 && (
                <div className="text-center py-10 bg-white rounded-2xl border border-gray-100">
                  <p className="text-gray-400 text-sm">No activity yet.</p>
                </div>
              )}
              {activity.map(a => (
                <div key={a._id}
                  className="bg-white rounded-xl shadow-sm border border-gray-100 px-5 py-3.5 flex justify-between items-center">
                  <div>
                    <span className="text-sm font-semibold text-gray-700">{a.actor_name}</span>
                    <span className="text-sm text-gray-500"> — {ACTION_LABELS[a.action] || a.action}</span>
                    {a.target && <span className="text-sm text-gray-400"> "{a.target}"</span>}
                  </div>
                  <span className="text-xs text-gray-400 flex-shrink-0 ml-4">
                    {new Date(a.createdAt).toLocaleString('en-LK')}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
