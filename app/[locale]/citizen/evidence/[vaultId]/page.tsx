'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';

function fmtSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

const STATUS_COLOR: Record<string, string> = {
  open: 'bg-blue-100 text-blue-800',
  under_review: 'bg-yellow-100 text-yellow-800',
  escalated_to_court: 'bg-purple-100 text-purple-800',
  closed: 'bg-gray-100 text-gray-600',
  archived: 'bg-gray-100 text-gray-500',
};

export default function CitizenEvidencePage() {
  const params = useParams();
  const router = useRouter();
  const vaultId = params.vaultId as string;

  const [token, setToken] = useState('');
  const [vault, setVault] = useState<any>(null);
  const [evidence, setEvidence] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  // Upload
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadDesc, setUploadDesc] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState({ type: '', text: '' });
  const [dragging, setDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const t = localStorage.getItem('citizen_token') || localStorage.getItem('token') || '';
    const userData = localStorage.getItem('user') || localStorage.getItem('citizen_user');
    if (!t || !userData) { router.push('/login'); return; }
    try {
      const u = JSON.parse(userData);
      if (u.role !== 'user') { router.push('/login'); return; }
      setToken(t);
    } catch { router.push('/login'); }
  }, [router]);

  const fetchVaultAndEvidence = useCallback(async () => {
    if (!token || !vaultId) return;
    setLoading(true);
    try {
      const [vaultRes, evRes] = await Promise.all([
        fetch(`/api/vaults/${vaultId}`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`/api/vaults/${vaultId}/evidence`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      const vaultData = await vaultRes.json();
      const evData = await evRes.json();
      if (vaultData.success) setVault(vaultData.vault);
      if (evData.success) setEvidence(evData.evidence || []);
    } catch { /* silent */ }
    finally { setLoading(false); }
  }, [token, vaultId]);

  useEffect(() => {
    if (token && vaultId) fetchVaultAndEvidence();
  }, [token, vaultId, fetchVaultAndEvidence]);

  const handleFileDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const f = e.dataTransfer.files[0];
    if (f) setUploadFile(f);
  };

  const uploadEvidence = async () => {
    if (!uploadFile) { setUploadMsg({ type: 'error', text: 'Select a file to upload.' }); return; }
    setUploading(true);
    setUploadMsg({ type: '', text: '' });
    try {
      const form = new FormData();
      form.append('file', uploadFile);
      if (uploadDesc.trim()) form.append('description', uploadDesc.trim());

      const res = await fetch(`/api/vaults/${vaultId}/evidence`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form,
      });
      const d = await res.json();
      if (d.success) {
        setUploadMsg({ type: 'success', text: `"${uploadFile.name}" uploaded successfully.` });
        setUploadFile(null);
        setUploadDesc('');
        if (fileInputRef.current) fileInputRef.current.value = '';
        // refresh
        const evRes = await fetch(`/api/vaults/${vaultId}/evidence`, { headers: { Authorization: `Bearer ${token}` } });
        const evData = await evRes.json();
        if (evData.success) setEvidence(evData.evidence || []);
      } else {
        setUploadMsg({ type: 'error', text: d.message || 'Upload failed.' });
      }
    } catch { setUploadMsg({ type: 'error', text: 'Network error.' }); }
    finally { setUploading(false); }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="w-12 h-12 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!vault) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gray-50">
        <p className="text-gray-500 font-semibold">Vault not found or access denied.</p>
        <Link href="/citizen/dashboard" className="mt-4 text-blue-600 hover:underline text-sm font-semibold">← Back to Dashboard</Link>
      </div>
    );
  }

  const isClosed = ['closed', 'archived'].includes(vault.status);

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm px-5 py-3 flex items-center gap-4">
        <Link href="/citizen/dashboard" className="p-2 rounded-lg hover:bg-gray-100 text-blue-950">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </Link>
        <div>
          <h1 className="text-lg font-black text-blue-950">Vault Evidence</h1>
          <p className="text-xs text-gray-500 font-mono">{vaultId}</p>
        </div>
        <span className={`ml-auto text-xs font-semibold px-3 py-1 rounded-full ${STATUS_COLOR[vault.status] || 'bg-gray-100 text-gray-600'}`}>
          {vault.status?.replace(/_/g, ' ')}
        </span>
      </header>

      <div className="max-w-3xl mx-auto p-5 space-y-5">
        {/* Vault summary */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 bg-blue-950">
            <h2 className="text-white font-black">{vault.fine_id?.violation_name || 'Traffic Violation'}</h2>
            <p className="text-blue-200/70 text-xs font-mono mt-0.5">{vault.vault_id}</p>
          </div>
          <div className="p-5 grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
            {[
              { label: 'Vehicle', value: vault.fine_id?.vehicle_number },
              { label: 'Fine Amount', value: vault.fine_id?.fine_amount ? `LKR ${vault.fine_id.fine_amount.toLocaleString()}` : '—' },
              { label: 'Fine Status', value: vault.fine_id?.status },
              { label: 'Vault Status', value: vault.status?.replace(/_/g, ' ') },
              { label: 'Decision', value: vault.citizen_decision || 'Pending' },
              { label: 'Officer', value: vault.officer_id?.name },
            ].map(f => (
              <div key={f.label}>
                <p className="text-xs text-gray-400">{f.label}</p>
                <p className="font-semibold text-gray-900 capitalize">{f.value || '—'}</p>
              </div>
            ))}
          </div>
          <div className="px-5 pb-4 flex gap-2">
            <Link href={`/citizen/vault/${vaultId}`} className="text-xs font-semibold text-blue-600 border border-blue-200 px-3 py-1.5 rounded-lg hover:bg-blue-50">
              Full Vault Details & Accept/Dispute
            </Link>
          </div>
        </div>

        {/* Upload section */}
        {!isClosed && (
          <div className="bg-white rounded-2xl shadow-sm p-5">
            <h3 className="font-bold text-blue-950 mb-1">Upload Supporting Evidence</h3>
            <p className="text-xs text-gray-500 mb-4">Upload photos, videos, or documents to support your case. Max 50 MB per file.</p>

            {uploadMsg.text && (
              <div className={`mb-4 px-4 py-3 rounded-xl text-sm font-medium ${uploadMsg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>{uploadMsg.text}</div>
            )}

            <div
              onDragOver={e => { e.preventDefault(); setDragging(true); }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleFileDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-colors ${dragging ? 'border-blue-500 bg-blue-50' : uploadFile ? 'border-green-400 bg-green-50' : 'border-gray-300 hover:border-blue-400 hover:bg-blue-50'}`}
            >
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={e => setUploadFile(e.target.files?.[0] || null)}
                accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.xls,.xlsx,.txt"
              />
              {uploadFile ? (
                <div className="space-y-1">
                  <p className="font-semibold text-green-700 text-sm">{uploadFile.name}</p>
                  <p className="text-xs text-green-600">{fmtSize(uploadFile.size)}</p>
                  <button onClick={e => { e.stopPropagation(); setUploadFile(null); if (fileInputRef.current) fileInputRef.current.value = ''; }} className="text-xs text-red-500 hover:underline">Remove</button>
                </div>
              ) : (
                <div className="space-y-2">
                  <svg className="w-10 h-10 mx-auto text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                  <p className="text-sm font-medium text-gray-600">Drop a file or <span className="text-blue-600 font-semibold">click to browse</span></p>
                  <p className="text-xs text-gray-400">Images, videos, PDFs, documents</p>
                </div>
              )}
            </div>

            <div className="mt-3 space-y-3">
              <input
                type="text"
                placeholder="Description (e.g. Dashboard camera footage showing no violation)"
                value={uploadDesc}
                onChange={e => setUploadDesc(e.target.value)}
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-blue-950"
              />
              <button
                onClick={uploadEvidence}
                disabled={uploading || !uploadFile}
                className="w-full py-2.5 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 disabled:opacity-60 text-sm"
              >
                {uploading ? 'Uploading...' : 'Upload Evidence'}
              </button>
            </div>
          </div>
        )}

        {isClosed && (
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 text-sm text-amber-800">
            This vault is closed. No new evidence can be uploaded.
          </div>
        )}

        {/* Evidence list */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="font-bold text-blue-950">All Evidence Files</h3>
            <span className="text-xs text-gray-400 bg-gray-100 px-2 py-1 rounded-full">{evidence.length} file{evidence.length !== 1 ? 's' : ''}</span>
          </div>

          {evidence.length === 0 ? (
            <div className="text-center py-14">
              <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
              <p className="text-gray-500 font-medium text-sm">No evidence files yet</p>
              <p className="text-gray-400 text-xs mt-1">Upload photos or documents to support your case</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {evidence.map((ef: any) => (
                <div key={ef._id} className="px-5 py-4 flex items-start gap-4 hover:bg-gray-50">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center flex-shrink-0">
                    {ef.file_type === 'image' ? (
                      <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                    ) : ef.file_type === 'video' ? (
                      <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.68v6.64a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                      </svg>
                    ) : (
                      <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                      </svg>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-gray-900 truncate">{ef.original_name}</p>
                    <div className="flex items-center gap-2 mt-0.5 text-xs text-gray-400 flex-wrap">
                      <span className="capitalize">{ef.file_type}</span>
                      <span>·</span>
                      <span>{fmtSize(ef.file_size)}</span>
                      {ef.uploaded_by && <><span>·</span><span>Uploaded by {ef.uploaded_by.name} ({ef.uploaded_by.role})</span></>}
                    </div>
                    {ef.description && <p className="text-xs text-gray-500 italic mt-1">{ef.description}</p>}
                    {ef.file_type === 'image' && (
                      <img src={ef.file_url} alt={ef.original_name} className="mt-3 max-h-48 rounded-xl border border-gray-200 object-cover cursor-pointer hover:opacity-90" onClick={() => window.open(ef.file_url, '_blank')} />
                    )}
                    {ef.file_type === 'video' && (
                      <video src={ef.file_url} controls className="mt-3 max-h-48 rounded-xl border border-gray-200 w-full" />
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
    </div>
  );
}
