'use client';

import { useState, useEffect, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';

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
  uploaded_document: 'Uploaded a document',
  analyzed_document: 'Analyzed a document',
  generated_document: 'Generated a document',
  added_comment: 'Added a comment',
  shared_vault: 'Shared vault access',
  removed_access: 'Removed vault access',
  used_legal_assist: 'Used Legal Assist',
  deleted_document: 'Deleted a document',
};

export default function LawyerDocumentsPage() {
  const { vaultId } = useParams<{ vaultId: string }>();
  const router = useRouter();
  const [tab, setTab] = useState<'documents' | 'generate' | 'comments' | 'activity'>('documents');

  const [docs, setDocs] = useState<LegalDoc[]>([]);
  const [templates, setTemplates] = useState<Template[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [selectedDoc, setSelectedDoc] = useState<LegalDoc | null>(null);

  const [analyzing, setAnalyzing] = useState<string | null>(null);

  // Upload state
  const [newTitle, setNewTitle] = useState('');
  const [newContent, setNewContent] = useState('');
  const [uploading, setUploading] = useState(false);

  // Generate state
  const [templateType, setTemplateType] = useState('appeal_letter');
  const [genContext, setGenContext] = useState('');
  const [genTitle, setGenTitle] = useState('');
  const [generating, setGenerating] = useState(false);
  const [generatedText, setGeneratedText] = useState('');

  // Comments
  const [newComment, setNewComment] = useState('');
  const [postingComment, setPostingComment] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  const authHeader = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  const fetchDocs = useCallback(async () => {
    const res = await fetch(`/api/vaults/${vaultId}/documents`, { headers: authHeader });
    const data = await res.json();
    if (data.success) setDocs(data.data);
  }, [vaultId]);

  const fetchComments = useCallback(async () => {
    const res = await fetch(`/api/vaults/${vaultId}/comments`, { headers: authHeader });
    const data = await res.json();
    if (data.success) setComments(data.data);
  }, [vaultId]);

  const fetchActivity = useCallback(async () => {
    const res = await fetch(`/api/vaults/${vaultId}/activity`, { headers: authHeader });
    const data = await res.json();
    if (data.success) setActivity(data.data);
  }, [vaultId]);

  const fetchTemplates = useCallback(async () => {
    const res = await fetch('/api/documents/templates');
    const data = await res.json();
    if (data.success) setTemplates(data.data);
  }, []);

  useEffect(() => {
    if (!token) { router.push('/login'); return; }
    setLoading(true);
    Promise.all([fetchDocs(), fetchComments(), fetchActivity(), fetchTemplates()])
      .catch(() => setError('Failed to load data'))
      .finally(() => setLoading(false));
  }, [vaultId, token]);

  async function handleUpload() {
    if (!newTitle.trim() || !newContent.trim()) return;
    setUploading(true);
    const res = await fetch(`/api/vaults/${vaultId}/documents`, {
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
    const res = await fetch(`/api/vaults/${vaultId}/documents/${docId}/analyze`, {
      method: 'POST', headers: authHeader,
    });
    const data = await res.json();
    if (data.success) {
      await fetchDocs(); await fetchActivity();
      setSelectedDoc((prev) => prev?._id === docId ? { ...prev, analysis: data.data.analysis } : prev);
    } else setError(data.message || 'Analysis failed');
    setAnalyzing(null);
  }

  async function handleGenerate() {
    if (!genContext.trim()) return;
    setGenerating(true); setGeneratedText('');
    const res = await fetch('/api/documents/generate', {
      method: 'POST', headers: authHeader,
      body: JSON.stringify({
        vault_id: vaultId, template_type: templateType,
        context: genContext, title: genTitle || undefined,
      }),
    });
    const data = await res.json();
    if (data.success) {
      setGeneratedText(data.data.content);
      await fetchDocs(); await fetchActivity();
    } else setError(data.message || 'Document generation failed');
    setGenerating(false);
  }

  async function handlePostComment() {
    if (!newComment.trim()) return;
    setPostingComment(true);
    const res = await fetch(`/api/vaults/${vaultId}/comments`, {
      method: 'POST', headers: authHeader,
      body: JSON.stringify({ content: newComment }),
    });
    const data = await res.json();
    if (data.success) { setNewComment(''); await fetchComments(); await fetchActivity(); }
    else setError(data.message || 'Failed to post comment');
    setPostingComment(false);
  }

  if (loading) return <div className="flex items-center justify-center min-h-screen text-gray-500">Loading…</div>;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-5xl mx-auto p-6">
        <div className="mb-6">
          <button onClick={() => router.back()} className="text-blue-600 text-sm mb-1">← Back</button>
          <h1 className="text-2xl font-bold text-gray-800">Case Documents</h1>
          <p className="text-sm text-gray-500">Vault: {vaultId} · Lawyer workspace</p>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded text-red-700 text-sm flex justify-between">
            <span>{error}</span>
            <button onClick={() => setError('')} className="font-bold">✕</button>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-1 mb-6 border-b border-gray-200">
          {(['documents', 'generate', 'comments', 'activity'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-2 text-sm font-medium capitalize rounded-t transition-colors ${
                tab === t ? 'bg-white border border-b-white border-gray-200 -mb-px text-blue-600' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {t === 'generate' ? 'Generate Doc (AI)' : t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </div>

        {/* DOCUMENTS TAB */}
        {tab === 'documents' && (
          <div className="space-y-6">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
              <h2 className="font-semibold text-gray-700 mb-3">Upload Client Document</h2>
              <input
                value={newTitle} onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Document title"
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm mb-2 focus:outline-none focus:ring-2 focus:ring-blue-300"
              />
              <textarea
                value={newContent} onChange={(e) => setNewContent(e.target.value)}
                placeholder="Paste document text content…"
                rows={5}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-blue-300"
              />
              <button
                onClick={handleUpload} disabled={uploading || !newTitle.trim() || !newContent.trim()}
                className="bg-blue-600 text-white text-sm px-5 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {uploading ? 'Uploading & Analysing…' : 'Upload + Auto-Analyse'}
              </button>
            </div>

            <div className="space-y-4">
              {docs.length === 0 && <p className="text-gray-400 text-sm text-center py-8">No documents yet.</p>}
              {docs.map((doc) => (
                <div key={doc._id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-semibold text-gray-800">{doc.title}</h3>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {doc.doc_type === 'generated' ? '🤖 AI Generated' : '📄 Uploaded'} ·{' '}
                        {doc.template_type && <span className="capitalize">{doc.template_type.replace(/_/g, ' ')} · </span>}
                        {new Date(doc.createdAt).toLocaleDateString()}
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setSelectedDoc(selectedDoc?._id === doc._id ? null : doc)}
                        className="text-xs text-blue-600 border border-blue-200 px-3 py-1 rounded hover:bg-blue-50"
                      >
                        {selectedDoc?._id === doc._id ? 'Hide' : 'View'}
                      </button>
                      <button
                        onClick={() => handleAnalyze(doc._id)}
                        disabled={analyzing === doc._id}
                        className="text-xs text-purple-600 border border-purple-200 px-3 py-1 rounded hover:bg-purple-50 disabled:opacity-50"
                      >
                        {analyzing === doc._id ? 'Analysing…' : 'Analyse'}
                      </button>
                    </div>
                  </div>

                  {doc.analysis?.classification && (
                    <div className="mt-3 bg-indigo-50 rounded-lg p-3 text-sm space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-indigo-700">{doc.analysis.classification}</span>
                        {doc.analysis.confidence && (
                          <span className="text-xs bg-indigo-100 text-indigo-600 px-2 py-0.5 rounded-full">
                            {doc.analysis.confidence}% confidence
                          </span>
                        )}
                        {doc.analysis.word_count && (
                          <span className="text-xs text-gray-400">{doc.analysis.word_count} words</span>
                        )}
                      </div>
                      {doc.analysis.insights && (
                        <p className="text-gray-600 text-xs"><span className="font-medium">Insights:</span> {doc.analysis.insights}</p>
                      )}
                      {doc.analysis.recommendations && (
                        <p className="text-gray-600 text-xs"><span className="font-medium">Recommendation:</span> {doc.analysis.recommendations}</p>
                      )}
                    </div>
                  )}

                  {selectedDoc?._id === doc._id && (
                    <div className="mt-3 bg-gray-50 rounded-lg p-3 text-sm text-gray-700 whitespace-pre-wrap max-h-72 overflow-y-auto">
                      {doc.content}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* GENERATE TAB */}
        {tab === 'generate' && (
          <div className="space-y-6">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
              <h2 className="font-semibold text-gray-700 mb-1">Document Automation</h2>
              <p className="text-xs text-gray-400 mb-4">
                Generate legal documents from templates using GPT-2. The document will be saved to this vault.
              </p>

              <div className="mb-3">
                <label className="block text-xs font-medium text-gray-600 mb-1">Template Type</label>
                <select
                  value={templateType} onChange={(e) => setTemplateType(e.target.value)}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
                >
                  {templates.map((t) => (
                    <option key={t.id} value={t.id}>{t.label} — {t.description}</option>
                  ))}
                </select>
              </div>

              <div className="mb-3">
                <label className="block text-xs font-medium text-gray-600 mb-1">Document Title (optional)</label>
                <input
                  value={genTitle} onChange={(e) => setGenTitle(e.target.value)}
                  placeholder="Leave blank for auto-generated title"
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
                />
              </div>

              <div className="mb-4">
                <label className="block text-xs font-medium text-gray-600 mb-1">Case Context / Key Details</label>
                <textarea
                  value={genContext} onChange={(e) => setGenContext(e.target.value)}
                  placeholder="Describe the case: client name, violation details, fine amount, grounds for appeal, etc."
                  rows={4}
                  className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
                />
              </div>

              <button
                onClick={handleGenerate} disabled={generating || !genContext.trim()}
                className="bg-green-600 text-white text-sm px-6 py-2 rounded-lg hover:bg-green-700 disabled:opacity-50"
              >
                {generating ? 'Generating document…' : 'Generate Document'}
              </button>
            </div>

            {generatedText && (
              <div className="bg-white rounded-xl shadow-sm border border-green-200 p-5">
                <div className="flex justify-between mb-2">
                  <h3 className="font-semibold text-gray-700">Generated Document</h3>
                  <button
                    onClick={() => navigator.clipboard?.writeText(generatedText)}
                    className="text-xs text-green-600 border border-green-200 px-3 py-1 rounded hover:bg-green-50"
                  >
                    Copy
                  </button>
                </div>
                <div className="bg-gray-50 rounded-lg p-4 text-sm text-gray-700 whitespace-pre-wrap max-h-80 overflow-y-auto">
                  {generatedText}
                </div>
                <p className="text-xs text-gray-400 mt-2">Document has been saved to this vault.</p>
              </div>
            )}
          </div>
        )}

        {/* COMMENTS TAB */}
        {tab === 'comments' && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
              <textarea
                value={newComment} onChange={(e) => setNewComment(e.target.value)}
                placeholder="Add a case note or comment…"
                rows={3}
                className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm mb-2 focus:outline-none focus:ring-2 focus:ring-blue-300"
              />
              <button
                onClick={handlePostComment} disabled={postingComment || !newComment.trim()}
                className="bg-blue-600 text-white text-sm px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {postingComment ? 'Posting…' : 'Post Comment'}
              </button>
            </div>

            {comments.length === 0 && <p className="text-gray-400 text-sm text-center py-8">No comments yet.</p>}
            {comments.map((c) => (
              <div key={c._id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
                <div className="flex justify-between text-xs text-gray-400 mb-1">
                  <span className="font-medium text-gray-600">{c.author_name} <span className="text-gray-400">({c.author_role})</span></span>
                  <span>{new Date(c.createdAt).toLocaleString()}</span>
                </div>
                <p className="text-sm text-gray-700">{c.content}</p>
              </div>
            ))}
          </div>
        )}

        {/* ACTIVITY TAB */}
        {tab === 'activity' && (
          <div className="space-y-2">
            {activity.length === 0 && <p className="text-gray-400 text-sm text-center py-8">No activity yet.</p>}
            {activity.map((a) => (
              <div key={a._id} className="bg-white rounded-lg shadow-sm border border-gray-100 px-4 py-3 flex justify-between items-center">
                <div>
                  <span className="text-sm font-medium text-gray-700">{a.actor_name}</span>
                  <span className="text-sm text-gray-500"> — {ACTION_LABELS[a.action] || a.action}</span>
                  {a.target && <span className="text-sm text-gray-400"> "{a.target}"</span>}
                </div>
                <span className="text-xs text-gray-400">{new Date(a.createdAt).toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
