'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';

interface EvidenceFile {
  _id: string;
  original_name: string;
  file_name: string;
  file_url: string;
  file_type: 'image' | 'video' | 'document' | 'audio' | 'other';
  file_size: number;
  mime_type: string;
  description?: string;
  uploaded_at: string;
  hash?: string;
  uploaded_by?: { name: string; role: string };
}

interface VaultDetail {
  _id: string;
  vault_id: string;
  status: string;
  citizen_decision?: string;
  access_level?: string;
  citizen_id?: { name: string; email: string; phone: string; nic?: string };
  officer_id?: { name: string; officerId?: string };
  fine_id?: { violation_name: string; fine_amount: number; vehicle_number: string; driver_name: string; nic?: string; recorded_at?: string; status?: string };
  allowed_users?: { name: string; role: string; email: string }[];
  createdAt?: string;
}

function fmtSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function fileIcon(type: string) {
  switch (type) {
    case 'image': return (
      <svg className="w-6 h-6 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    );
    case 'video': return (
      <svg className="w-6 h-6 text-purple-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.68v6.64a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
      </svg>
    );
    case 'audio': return (
      <svg className="w-6 h-6 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19V6l12-3v13M9 19c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zm12-3c0 1.105-1.343 2-3 2s-3-.895-3-2 1.343-2 3-2 3 .895 3 2zM9 10l12-3" />
      </svg>
    );
    default: return (
      <svg className="w-6 h-6 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
      </svg>
    );
  }
}

const STATUS_COLOR: Record<string, string> = {
  open: 'bg-blue-100 text-blue-800',
  under_review: 'bg-yellow-100 text-yellow-800',
  escalated_to_court: 'bg-purple-100 text-purple-800',
  closed: 'bg-gray-100 text-gray-600',
  archived: 'bg-gray-100 text-gray-500',
};

interface CustodyLog {
  _id: string;
  action: string;
  custodian_name: string;
  custodian_role: string;
  received_from?: string;
  transferred_to?: string;
  location?: string;
  notes?: string;
  performed_at: string;
}

const ACTION_LABELS: Record<string, { label: string; color: string; dot: string }> = {
  collected:       { label: 'Collected',        color: 'bg-blue-50 border-blue-200 text-blue-800',   dot: 'bg-blue-500'   },
  transferred:     { label: 'Transferred',       color: 'bg-yellow-50 border-yellow-200 text-yellow-800', dot: 'bg-yellow-500' },
  examined:        { label: 'Examined',          color: 'bg-purple-50 border-purple-200 text-purple-800', dot: 'bg-purple-500' },
  sealed:          { label: 'Sealed',            color: 'bg-gray-50 border-gray-300 text-gray-700',   dot: 'bg-gray-500'   },
  submitted_court: { label: 'Submitted to Court', color: 'bg-green-50 border-green-200 text-green-800', dot: 'bg-green-500' },
  returned:        { label: 'Returned',          color: 'bg-teal-50 border-teal-200 text-teal-800',   dot: 'bg-teal-500'   },
  destroyed:       { label: 'Destroyed',         color: 'bg-red-50 border-red-200 text-red-800',      dot: 'bg-red-500'    },
};

export default function PoliceVaultEvidencePage() {
  const params = useParams();
  const router = useRouter();
  const vaultId = params.vaultId as string;

  const [user, setUser] = useState<any>(null);
  const [token, setToken] = useState('');
  const [vault, setVault] = useState<VaultDetail | null>(null);
  const [evidence, setEvidence] = useState<EvidenceFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [evidenceLoading, setEvidenceLoading] = useState(false);

  // Upload state
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadDesc, setUploadDesc] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadMsg, setUploadMsg] = useState({ type: '', text: '' });
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Drag & drop
  const [dragging, setDragging] = useState(false);

  // Status update
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: '', text: '' });

  // Custody logs
  const [custodyLogs, setCustodyLogs] = useState<Record<string, CustodyLog[]>>({});
  const [custodyExpanded, setCustodyExpanded] = useState<Record<string, boolean>>({});
  const [custodyLoading, setCustodyLoading] = useState<Record<string, boolean>>({});
  const [custodyForm, setCustodyForm] = useState<Record<string, { action: string; received_from: string; transferred_to: string; location: string; notes: string }>>({});
  const [custodySubmitting, setCustodySubmitting] = useState<Record<string, boolean>>({});
  const [custodyMsg, setCustodyMsg] = useState<Record<string, { type: string; text: string }>>({});

  useEffect(() => {
    const t = localStorage.getItem('token') || '';
    const userData = localStorage.getItem('user');
    if (!t || !userData) { router.push('/login'); return; }
    try {
      const u = JSON.parse(userData);
      if (u.role !== 'police' && u.role !== 'admin') { router.push('/login'); return; }
      setUser(u);
      setToken(t);
    } catch { router.push('/login'); }
  }, [router]);

  const fetchVaultAndEvidence = useCallback(async () => {
    if (!token || !vaultId) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/vaults/${vaultId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const d = await res.json();
      if (d.success) {
        setVault(d.vault);
        setEvidence(d.evidence_files || []);
      }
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
        // refresh evidence list
        setEvidenceLoading(true);
        const res2 = await fetch(`/api/vaults/${vaultId}/evidence`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const d2 = await res2.json();
        if (d2.success) setEvidence(d2.evidence || []);
        setEvidenceLoading(false);
      } else {
        setUploadMsg({ type: 'error', text: d.message || 'Upload failed.' });
      }
    } catch { setUploadMsg({ type: 'error', text: 'Network error.' }); }
    finally { setUploading(false); }
  };

  const toggleCustody = async (evidenceId: string) => {
    const isOpen = custodyExpanded[evidenceId];
    setCustodyExpanded(prev => ({ ...prev, [evidenceId]: !isOpen }));
    if (!isOpen && !custodyLogs[evidenceId]) {
      setCustodyLoading(prev => ({ ...prev, [evidenceId]: true }));
      try {
        const res = await fetch(`/api/vaults/${vaultId}/evidence/${evidenceId}/custody`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const d = await res.json();
        if (d.success) setCustodyLogs(prev => ({ ...prev, [evidenceId]: d.data }));
      } catch { /* silent */ }
      finally { setCustodyLoading(prev => ({ ...prev, [evidenceId]: false })); }
    }
  };

  const logCustodyEvent = async (evidenceId: string) => {
    const form = custodyForm[evidenceId];
    if (!form?.action) {
      setCustodyMsg(prev => ({ ...prev, [evidenceId]: { type: 'error', text: 'Select an action.' } }));
      return;
    }
    setCustodySubmitting(prev => ({ ...prev, [evidenceId]: true }));
    setCustodyMsg(prev => ({ ...prev, [evidenceId]: { type: '', text: '' } }));
    try {
      const res = await fetch(`/api/vaults/${vaultId}/evidence/${evidenceId}/custody`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          action: form.action,
          received_from: form.received_from || undefined,
          transferred_to: form.transferred_to || undefined,
          location: form.location || undefined,
          notes: form.notes || undefined,
        }),
      });
      const d = await res.json();
      if (d.success) {
        setCustodyMsg(prev => ({ ...prev, [evidenceId]: { type: 'success', text: 'Custody event recorded.' } }));
        setCustodyForm(prev => ({ ...prev, [evidenceId]: { action: '', received_from: '', transferred_to: '', location: '', notes: '' } }));
        // Refresh logs
        const res2 = await fetch(`/api/vaults/${vaultId}/evidence/${evidenceId}/custody`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const d2 = await res2.json();
        if (d2.success) setCustodyLogs(prev => ({ ...prev, [evidenceId]: d2.data }));
      } else {
        setCustodyMsg(prev => ({ ...prev, [evidenceId]: { type: 'error', text: d.message || 'Failed.' } }));
      }
    } catch {
      setCustodyMsg(prev => ({ ...prev, [evidenceId]: { type: 'error', text: 'Network error.' } }));
    } finally {
      setCustodySubmitting(prev => ({ ...prev, [evidenceId]: false }));
    }
  };

  const updateVaultStatus = async (newStatus: string) => {
    if (!vault) return;
    setStatusUpdating(true);
    setStatusMsg({ type: '', text: '' });
    try {
      const res = await fetch(`/api/vaults/${vaultId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: newStatus }),
      });
      const d = await res.json();
      if (d.success) {
        setStatusMsg({ type: 'success', text: `Status updated to "${newStatus.replace(/_/g, ' ')}".` });
        await fetchVaultAndEvidence();
      } else {
        setStatusMsg({ type: 'error', text: d.message || 'Status update failed.' });
      }
    } catch { setStatusMsg({ type: 'error', text: 'Network error.' }); }
    finally { setStatusUpdating(false); }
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
        <p className="text-gray-500 font-semibold text-lg">Vault not found or access denied.</p>
        <Link href="/police/dashboard" className="mt-4 text-blue-600 hover:underline text-sm font-semibold">← Back to Dashboard</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Top bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm px-5 py-3 flex items-center gap-4">
        <Link href="/police/dashboard" className="p-2 rounded-lg hover:bg-gray-100 text-blue-950">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
          </svg>
        </Link>
        <div>
          <h1 className="text-lg font-black text-blue-950">Evidence Vault</h1>
          <p className="text-xs text-gray-500 font-mono">{vault.vault_id}</p>
        </div>
        <span className={`ml-auto text-xs font-semibold px-3 py-1 rounded-full ${STATUS_COLOR[vault.status] || 'bg-gray-100 text-gray-600'}`}>
          {vault.status?.replace(/_/g, ' ')}
        </span>
      </header>

      <div className="max-w-5xl mx-auto p-5 space-y-5">
        {/* Vault Info */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 bg-blue-950">
            <h2 className="text-white font-black text-lg">{vault.citizen_id?.name || vault.fine_id?.driver_name || '—'}</h2>
            <p className="text-blue-200/70 text-xs font-mono mt-0.5">{vault.vault_id}</p>
          </div>
          <div className="p-5 grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4 text-sm">
            {[
              { label: 'Citizen', value: vault.citizen_id?.name },
              { label: 'NIC', value: vault.citizen_id?.nic || vault.fine_id?.nic },
              { label: 'Phone', value: vault.citizen_id?.phone },
              { label: 'Officer', value: vault.officer_id?.name },
              { label: 'Violation', value: vault.fine_id?.violation_name },
              { label: 'Vehicle', value: vault.fine_id?.vehicle_number },
              { label: 'Fine Amount', value: vault.fine_id?.fine_amount ? `LKR ${vault.fine_id.fine_amount.toLocaleString()}` : '—' },
              { label: 'Fine Status', value: vault.fine_id?.status },
            ].map(f => (
              <div key={f.label}>
                <p className="text-xs text-gray-400">{f.label}</p>
                <p className="font-semibold text-gray-900">{f.value || '—'}</p>
              </div>
            ))}
          </div>

          {/* Status update */}
          <div className="px-5 pb-5">
            {statusMsg.text && (
              <div className={`mb-3 px-3 py-2 rounded-xl text-xs font-medium ${statusMsg.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{statusMsg.text}</div>
            )}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-gray-600">Update Status:</span>
              {['open', 'under_review', 'escalated_to_court', 'closed'].map(s => (
                <button
                  key={s}
                  onClick={() => updateVaultStatus(s)}
                  disabled={statusUpdating || vault.status === s}
                  className={`text-xs px-3 py-1.5 rounded-lg font-semibold transition-colors disabled:opacity-50 ${vault.status === s ? 'bg-blue-950 text-white' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                >
                  {s.replace(/_/g, ' ')}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Participants */}
        {vault.allowed_users && vault.allowed_users.length > 0 && (
          <div className="bg-white rounded-2xl shadow-sm p-5">
            <h3 className="font-bold text-blue-950 mb-3 text-sm">Vault Participants</h3>
            <div className="flex flex-wrap gap-2">
              {vault.allowed_users.map((u, i) => (
                <div key={i} className="flex items-center gap-2 px-3 py-2 bg-gray-50 rounded-xl border border-gray-100">
                  <div className="w-7 h-7 bg-blue-100 rounded-full flex items-center justify-center text-xs font-bold text-blue-950">{u.name?.charAt(0)}</div>
                  <div>
                    <p className="text-xs font-semibold text-gray-900">{u.name}</p>
                    <p className="text-xs text-gray-400 capitalize">{u.role}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Upload Evidence */}
        {!['closed', 'archived'].includes(vault.status) && (
          <div className="bg-white rounded-2xl shadow-sm p-5">
            <h3 className="font-bold text-blue-950 mb-4 text-sm">Upload Evidence</h3>
            {uploadMsg.text && (
              <div className={`mb-4 px-4 py-3 rounded-xl text-sm font-medium ${uploadMsg.type === 'success' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>{uploadMsg.text}</div>
            )}

            {/* Drop zone */}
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
                  <button onClick={e => { e.stopPropagation(); setUploadFile(null); if (fileInputRef.current) fileInputRef.current.value = ''; }} className="text-xs text-red-500 hover:underline mt-1">Remove</button>
                </div>
              ) : (
                <div className="space-y-2">
                  <svg className="w-10 h-10 mx-auto text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                  </svg>
                  <p className="text-sm font-medium text-gray-600">Drop file here or <span className="text-blue-600 font-semibold">click to browse</span></p>
                  <p className="text-xs text-gray-400">Images, videos, audio, PDFs, documents — max 50 MB</p>
                </div>
              )}
            </div>

            <div className="mt-3 space-y-3">
              <input
                type="text"
                placeholder="Description (optional)"
                value={uploadDesc}
                onChange={e => setUploadDesc(e.target.value)}
                className="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-blue-950"
              />
              <button
                onClick={uploadEvidence}
                disabled={uploading || !uploadFile}
                className="w-full py-2.5 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 disabled:opacity-60 text-sm transition-colors"
              >
                {uploading ? 'Uploading...' : 'Upload Evidence File'}
              </button>
            </div>
          </div>
        )}

        {/* Evidence Files */}
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
            <h3 className="font-bold text-blue-950">Evidence Files</h3>
            <span className="text-xs text-gray-400 bg-gray-100 px-2 py-1 rounded-full">{evidence.length} file{evidence.length !== 1 ? 's' : ''}</span>
          </div>

          {evidenceLoading ? (
            <div className="flex justify-center py-12"><div className="w-8 h-8 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" /></div>
          ) : evidence.length === 0 ? (
            <div className="text-center py-14">
              <svg className="w-12 h-12 mx-auto mb-3 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
              </svg>
              <p className="text-gray-500 font-medium text-sm">No evidence files uploaded yet</p>
              <p className="text-gray-400 text-xs mt-1">Upload photos, videos, or documents as evidence</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-50">
              {evidence.map(ef => (
                <div key={ef._id} className="px-5 py-4 flex items-start gap-4 hover:bg-gray-50 group">
                  <div className="mt-0.5 flex-shrink-0">{fileIcon(ef.file_type)}</div>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-sm text-gray-900 truncate">{ef.original_name}</p>
                    <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                      <span className="text-xs text-gray-400 capitalize">{ef.file_type}</span>
                      <span className="text-gray-300">·</span>
                      <span className="text-xs text-gray-400">{fmtSize(ef.file_size)}</span>
                      {ef.uploaded_by && (
                        <>
                          <span className="text-gray-300">·</span>
                          <span className="text-xs text-gray-400">by {ef.uploaded_by.name} ({ef.uploaded_by.role})</span>
                        </>
                      )}
                    </div>
                    {ef.description && <p className="text-xs text-gray-500 italic mt-1">{ef.description}</p>}
                    {ef.hash && <p className="text-xs text-gray-300 font-mono truncate mt-1">SHA-256: {ef.hash}</p>}

                    {/* Image preview */}
                    {ef.file_type === 'image' && (
                      <div className="mt-3">
                        <img src={ef.file_url} alt={ef.original_name} className="max-h-48 rounded-xl border border-gray-200 object-cover cursor-pointer hover:opacity-90 transition-opacity" onClick={() => window.open(ef.file_url, '_blank')} />
                      </div>
                    )}

                    <div className="flex items-center gap-2 mt-3 flex-wrap">
                      <a href={ef.file_url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-blue-600 border border-blue-200 px-3 py-1 rounded-lg hover:bg-blue-50 transition-colors">View</a>
                      <a href={ef.file_url} download={ef.original_name} className="text-xs font-semibold text-gray-600 border border-gray-200 px-3 py-1 rounded-lg hover:bg-gray-50 transition-colors">Download</a>
                      <button
                        onClick={() => toggleCustody(ef._id)}
                        className="text-xs font-semibold text-indigo-700 border border-indigo-200 px-3 py-1 rounded-lg hover:bg-indigo-50 transition-colors flex items-center gap-1"
                      >
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" /></svg>
                        Chain of Custody
                        {custodyLogs[ef._id]?.length ? <span className="bg-indigo-100 text-indigo-700 rounded-full px-1.5 py-0.5 text-xs font-bold">{custodyLogs[ef._id].length}</span> : null}
                      </button>
                    </div>

                    {/* Chain of Custody Panel */}
                    {custodyExpanded[ef._id] && (
                      <div className="mt-4 bg-indigo-50 rounded-xl border border-indigo-100 p-4">
                        <h4 className="text-xs font-extrabold text-indigo-900 uppercase tracking-wider mb-3">Chain of Custody</h4>

                        {/* Timeline */}
                        {custodyLoading[ef._id] ? (
                          <div className="flex items-center gap-2 text-xs text-indigo-500 mb-3"><div className="w-4 h-4 border-2 border-indigo-300 border-t-indigo-700 rounded-full animate-spin" />Loading…</div>
                        ) : custodyLogs[ef._id]?.length ? (
                          <ol className="relative border-l-2 border-indigo-200 ml-2 mb-4 space-y-3">
                            {custodyLogs[ef._id].map((log, idx) => {
                              const cfg = ACTION_LABELS[log.action] ?? { label: log.action, color: 'bg-gray-50 border-gray-200 text-gray-700', dot: 'bg-gray-400' };
                              return (
                                <li key={log._id} className="ml-4">
                                  <span className={`absolute -left-[9px] w-4 h-4 rounded-full border-2 border-white ${cfg.dot}`} />
                                  <div className={`rounded-lg border px-3 py-2 ${cfg.color}`}>
                                    <div className="flex items-center justify-between flex-wrap gap-1">
                                      <span className="text-xs font-extrabold">{cfg.label}</span>
                                      <span className="text-xs opacity-70">{new Date(log.performed_at).toLocaleString('en-LK', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                                    </div>
                                    <p className="text-xs mt-0.5">
                                      By <strong>{log.custodian_name}</strong> ({log.custodian_role})
                                    </p>
                                    {log.received_from && <p className="text-xs">From: {log.received_from}</p>}
                                    {log.transferred_to && <p className="text-xs">To: {log.transferred_to}</p>}
                                    {log.location && <p className="text-xs">Location: {log.location}</p>}
                                    {log.notes && <p className="text-xs italic mt-0.5">"{log.notes}"</p>}
                                  </div>
                                </li>
                              );
                            })}
                          </ol>
                        ) : (
                          <p className="text-xs text-indigo-400 italic mb-3">No custody events recorded yet.</p>
                        )}

                        {/* Add Custody Event Form */}
                        <div className="bg-white rounded-xl border border-indigo-100 p-3 space-y-2">
                          <p className="text-xs font-bold text-gray-700">Log New Custody Event</p>
                          {custodyMsg[ef._id]?.text && (
                            <p className={`text-xs px-2 py-1.5 rounded-lg ${custodyMsg[ef._id].type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>{custodyMsg[ef._id].text}</p>
                          )}
                          <select
                            value={custodyForm[ef._id]?.action ?? ''}
                            onChange={e => setCustodyForm(prev => ({ ...prev, [ef._id]: { ...prev[ef._id] ?? { action: '', received_from: '', transferred_to: '', location: '', notes: '' }, action: e.target.value } }))}
                            className="w-full text-xs border border-gray-200 rounded-lg px-2 py-2 focus:outline-none focus:border-indigo-400 bg-white"
                          >
                            <option value="">Select action…</option>
                            {Object.entries(ACTION_LABELS).map(([val, { label }]) => (
                              <option key={val} value={val}>{label}</option>
                            ))}
                          </select>
                          <div className="grid grid-cols-2 gap-2">
                            {(['received_from', 'transferred_to', 'location'] as const).map(field => (
                              <input key={field} type="text"
                                placeholder={field === 'received_from' ? 'Received from (optional)' : field === 'transferred_to' ? 'Transferred to (optional)' : 'Location (optional)'}
                                value={custodyForm[ef._id]?.[field] ?? ''}
                                onChange={e => setCustodyForm(prev => ({ ...prev, [ef._id]: { ...prev[ef._id] ?? { action: '', received_from: '', transferred_to: '', location: '', notes: '' }, [field]: e.target.value } }))}
                                className={`text-xs border border-gray-200 rounded-lg px-2 py-2 focus:outline-none focus:border-indigo-400 ${field === 'location' ? 'col-span-2' : ''}`}
                              />
                            ))}
                          </div>
                          <textarea rows={2}
                            placeholder="Notes (optional)"
                            value={custodyForm[ef._id]?.notes ?? ''}
                            onChange={e => setCustodyForm(prev => ({ ...prev, [ef._id]: { ...prev[ef._id] ?? { action: '', received_from: '', transferred_to: '', location: '', notes: '' }, notes: e.target.value } }))}
                            className="w-full text-xs border border-gray-200 rounded-lg px-2 py-2 focus:outline-none focus:border-indigo-400 resize-none"
                          />
                          <button
                            onClick={() => logCustodyEvent(ef._id)}
                            disabled={custodySubmitting[ef._id]}
                            className="w-full py-2 bg-indigo-700 hover:bg-indigo-800 text-white text-xs font-bold rounded-lg disabled:opacity-60 transition-colors"
                          >
                            {custodySubmitting[ef._id] ? 'Saving…' : 'Record Custody Event'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                  <p className="text-xs text-gray-400 flex-shrink-0">{new Date(ef.uploaded_at).toLocaleDateString('en-LK', { year: 'numeric', month: 'short', day: 'numeric' })}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
