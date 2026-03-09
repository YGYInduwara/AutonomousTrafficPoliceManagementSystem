'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface Evidence {
  _id: string; original_name: string; file_name: string; file_url: string;
  file_type: string; file_size: number; mime_type: string;
  description?: string; uploaded_at: string;
  uploaded_by?: { name: string; role: string };
  hash?: string;
}

interface Vault {
  _id: string; vault_id: string; status: string; access_level: string;
  createdAt: string; citizen_decision?: string;
  citizen_id?: { name: string; email: string; phone: string; nic?: string };
  officer_id?: { name: string; officerId?: string; department?: string };
  fine_id?: { violation_name: string; fine_amount: number; vehicle_number: string; driver_name: string };
}

const STATUS_CFG: Record<string, { label: string; cls: string }> = {
  open:              { label: 'Open',              cls: 'bg-blue-100 text-blue-800' },
  under_review:      { label: 'Under Review',      cls: 'bg-yellow-100 text-yellow-800' },
  escalated_to_court:{ label: 'Escalated to Court', cls: 'bg-purple-100 text-purple-800' },
  closed:            { label: 'Closed',            cls: 'bg-gray-100 text-gray-600' },
  archived:          { label: 'Archived',          cls: 'bg-gray-100 text-gray-500' },
};

function fmtSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}

function fileIcon(type: string) {
  switch (type) {
    case 'image': return '🖼️';
    case 'video': return '🎬';
    case 'audio': return '🎵';
    case 'document': return '📄';
    default: return '📎';
  }
}

export default function CourtVaultsPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [vaults, setVaults] = useState<Vault[]>([]);
  const [vaultsLoading, setVaultsLoading] = useState(false);
  const [search, setSearch] = useState('');

  // Selected vault detail
  const [selected, setSelected] = useState<Vault | null>(null);
  const [evidence, setEvidence] = useState<Evidence[]>([]);
  const [evidenceLoading, setEvidenceLoading] = useState(false);

  // Action states
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [deletingEv, setDeletingEv] = useState<string | null>(null);
  const [deletingVault, setDeletingVault] = useState(false);
  const [confirmDeleteVault, setConfirmDeleteVault] = useState(false);

  // Custody logs (read-only)
  const [custodyExpanded, setCustodyExpanded] = useState<Record<string, boolean>>({});
  const [custodyLogs, setCustodyLogs] = useState<Record<string, any[]>>({});
  const [custodyLoading, setCustodyLoading] = useState<Record<string, boolean>>({});

  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  const authHeader = { Authorization: `Bearer ${token}` };

  useEffect(() => {
    if (!token) { router.push('/login'); return; }
    try {
      const u = localStorage.getItem('user');
      if (u) {
        const parsed = JSON.parse(u);
        if (!['court_staff', 'admin', 'judge'].includes(parsed.role)) { router.push('/login'); return; }
        setUser(parsed);
      }
    } catch { /* ignore */ }
    setLoading(false);
  }, [token, router]);

  const fetchVaults = useCallback(async () => {
    setVaultsLoading(true);
    const res = await fetch('/api/vaults?status=escalated_to_court&limit=100', { headers: authHeader });
    const data = await res.json();
    if (data.success) setVaults(data.vaults || data.data || []);
    setVaultsLoading(false);
  }, []);

  useEffect(() => { if (!token) return; fetchVaults(); }, [token]);

  const fetchEvidence = useCallback(async (vaultId: string) => {
    setEvidenceLoading(true);
    const res = await fetch(`/api/vaults/${vaultId}`, { headers: authHeader });
    const data = await res.json();
    if (data.success) setEvidence(data.evidence_files || []);
    setEvidenceLoading(false);
  }, []);

  async function openVault(v: Vault) {
    setSelected(v); setEvidence([]); setError(''); setSuccess(''); setConfirmDeleteVault(false);
    await fetchEvidence(v.vault_id);
  }

  async function handleDeleteEvidence(evidenceId: string, name: string) {
    if (!selected) return;
    if (!confirm(`Delete evidence file "${name}"? This cannot be undone.`)) return;
    setDeletingEv(evidenceId); setError(''); setSuccess('');
    const res = await fetch(`/api/vaults/${selected.vault_id}/evidence/${evidenceId}`, {
      method: 'DELETE', headers: authHeader,
    });
    const data = await res.json();
    if (data.success) {
      setSuccess(data.message);
      setEvidence(ev => ev.filter(e => e._id !== evidenceId));
    } else setError(data.message || 'Failed to delete evidence');
    setDeletingEv(null);
  }

  async function handleDeleteVault() {
    if (!selected) return;
    setDeletingVault(true); setError(''); setSuccess('');
    const res = await fetch(`/api/vaults/${selected.vault_id}`, { method: 'DELETE', headers: authHeader });
    const data = await res.json();
    if (data.success) {
      setSuccess(data.message);
      setVaults(vs => vs.filter(v => v._id !== selected._id));
      setSelected(null);
    } else setError(data.message || 'Failed to delete vault');
    setDeletingVault(false);
    setConfirmDeleteVault(false);
  }

  const toggleCustody = async (evidenceId: string, vaultId: string) => {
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

  const ACTION_LABELS: Record<string, { label: string; dot: string; color: string }> = {
    collected:       { label: 'Collected',         dot: 'bg-blue-500',   color: 'bg-blue-50 border-blue-200 text-blue-800'    },
    transferred:     { label: 'Transferred',        dot: 'bg-yellow-500', color: 'bg-yellow-50 border-yellow-200 text-yellow-800' },
    examined:        { label: 'Examined',           dot: 'bg-purple-500', color: 'bg-purple-50 border-purple-200 text-purple-800' },
    sealed:          { label: 'Sealed',             dot: 'bg-gray-500',   color: 'bg-gray-50 border-gray-300 text-gray-700'    },
    submitted_court: { label: 'Submitted to Court', dot: 'bg-green-500',  color: 'bg-green-50 border-green-200 text-green-800' },
    returned:        { label: 'Returned',           dot: 'bg-teal-500',   color: 'bg-teal-50 border-teal-200 text-teal-800'    },
    destroyed:       { label: 'Destroyed',          dot: 'bg-red-500',    color: 'bg-red-50 border-red-200 text-red-800'       },
  };

  const handleLogout = () => { localStorage.clear(); router.push('/login'); };

  const filtered = vaults.filter(v =>
    !search || v.vault_id.toLowerCase().includes(search.toLowerCase()) ||
    v.citizen_id?.name?.toLowerCase().includes(search.toLowerCase()) ||
    v.fine_id?.vehicle_number?.toLowerCase().includes(search.toLowerCase()) ||
    v.fine_id?.violation_name?.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-blue-50">
      <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-950 rounded-full animate-spin" />
    </div>
  );

  const isAdmin = user?.role === 'admin' || user?.role === 'court_staff';

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50/30 flex">
      {/* ── Sidebar ────────────────────────────────────────────────────────── */}
      <aside className={`fixed inset-y-0 left-0 w-72 bg-blue-950 transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 transition-transform duration-300 z-50`}>
        <div className="flex flex-col h-full">
          <div className="p-6 border-b border-white/10">
            <Link href="/court/dashboard" className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center overflow-hidden">
                <img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" />
              </div>
              <div>
                <span className="text-white font-bold text-xl block">ATPMS</span>
                <span className="text-blue-200/60 text-xs">Court Portal</span>
              </div>
            </Link>
          </div>

          <div className="p-5 border-b border-white/10">
            <div className="flex items-center space-x-3">
              <div className="w-11 h-11 bg-blue-800 rounded-full flex items-center justify-center text-white font-bold text-lg">
                {user?.name?.charAt(0)?.toUpperCase() || 'C'}
              </div>
              <div>
                <div className="text-white font-semibold truncate max-w-[140px]">{user?.name}</div>
                <div className="text-blue-200/60 text-xs capitalize">{user?.role?.replace('_', ' ')}</div>
              </div>
            </div>
          </div>

          <nav className="flex-1 p-4 space-y-1">
            {[
              { href: '/court/dashboard',       label: 'Dashboard',         icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
              { href: '/court/hearings',        label: 'Hearings',          icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z' },
              { href: '/court/verdicts',        label: 'Verdicts',          icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
              { href: '/court/appeals',         label: 'Appeals',           icon: 'M12 6v6m0 0v6m0-6h6m-6 0H6' },
              { href: '/court_staff/scheduling',label: 'Court Scheduling',  icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' },
              { href: '/court/vaults',          label: 'Evidence Vaults',   icon: 'M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4', active: true },
            ].map(n => (
              <Link key={n.href} href={n.href}
                className={`flex items-center space-x-3 px-4 py-3 rounded-xl transition-colors text-sm ${n.active ? 'bg-white/15 text-white font-semibold' : 'text-blue-200/70 hover:bg-white/10 hover:text-white'}`}>
                <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={n.icon} />
                </svg>
                <span>{n.label}</span>
              </Link>
            ))}
          </nav>

          <div className="p-4 border-t border-white/10">
            <button onClick={handleLogout} className="w-full flex items-center space-x-2 px-4 py-3 bg-red-600/20 hover:bg-red-600/40 text-red-200 rounded-xl transition-colors font-medium text-sm">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              <span>Logout</span>
            </button>
          </div>
        </div>
      </aside>

      {sidebarOpen && <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* ── Main ──────────────────────────────────────────────────────────── */}
      <main className="flex-1 lg:ml-72 min-w-0 flex flex-col lg:flex-row">
        {/* Left: vault list */}
        <div className="w-full lg:w-96 xl:w-[420px] flex-shrink-0 border-r border-blue-100 bg-white flex flex-col">
          <header className="sticky top-0 z-20 bg-white border-b border-blue-100 shadow-sm px-4 py-4">
            <div className="flex items-center gap-3 mb-3">
              <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-1.5 rounded-lg hover:bg-blue-50">
                <svg className="w-5 h-5 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <div>
                <h1 className="text-lg font-black text-blue-950">Evidence Vaults</h1>
                <p className="text-xs text-gray-500">All court-escalated cases</p>
              </div>
            </div>
            <input
              type="text" placeholder="Search by vault ID, citizen, vehicle…"
              value={search} onChange={e => setSearch(e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300" />
          </header>

          {vaultsLoading ? (
            <div className="flex items-center justify-center flex-1 py-16">
              <div className="w-8 h-8 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex-1 flex items-center justify-center flex-col text-gray-400 py-16">
              <svg className="w-12 h-12 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
              </svg>
              <p className="text-sm font-semibold">No vaults found</p>
            </div>
          ) : (
            <div className="overflow-y-auto flex-1 divide-y divide-gray-100">
              {filtered.map(v => (
                <button key={v._id} onClick={() => openVault(v)}
                  className={`w-full text-left px-4 py-4 hover:bg-blue-50 transition-colors ${selected?._id === v._id ? 'bg-blue-50 border-l-4 border-blue-600' : ''}`}>
                  <div className="flex items-start justify-between">
                    <div className="flex-1 min-w-0">
                      <p className="font-mono text-xs text-gray-400 mb-0.5">{v.vault_id}</p>
                      <p className="font-bold text-gray-800 text-sm truncate">{v.citizen_id?.name || v.fine_id?.driver_name || '—'}</p>
                      <p className="text-xs text-gray-500 truncate">{v.fine_id?.violation_name} · {v.fine_id?.vehicle_number}</p>
                      <p className="text-xs text-gray-400 mt-0.5">LKR {v.fine_id?.fine_amount?.toLocaleString()}</p>
                    </div>
                    <span className={`ml-2 text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${STATUS_CFG[v.status]?.cls || 'bg-gray-100 text-gray-500'}`}>
                      {STATUS_CFG[v.status]?.label || v.status}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: vault detail */}
        <div className="flex-1 overflow-y-auto">
          {!selected ? (
            <div className="h-full flex items-center justify-center flex-col text-gray-300 p-8">
              <svg className="w-20 h-20 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
              </svg>
              <p className="text-lg font-semibold">Select a vault</p>
              <p className="text-sm mt-1">Click any vault from the list to view evidence</p>
            </div>
          ) : (
            <div className="p-6 space-y-5">
              {error && (
                <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex justify-between">
                  <span>{error}</span>
                  <button onClick={() => setError('')} className="ml-3 font-bold text-red-400">✕</button>
                </div>
              )}
              {success && (
                <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm flex justify-between">
                  <span>{success}</span>
                  <button onClick={() => setSuccess('')} className="ml-3 font-bold text-emerald-400">✕</button>
                </div>
              )}

              {/* Vault header */}
              <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                <div className="px-5 py-4 bg-blue-950 flex items-center justify-between">
                  <div>
                    <p className="text-blue-200/60 text-xs font-mono mb-0.5">{selected.vault_id}</p>
                    <h2 className="text-white font-black text-lg">{selected.citizen_id?.name || selected.fine_id?.driver_name}</h2>
                  </div>
                  <span className={`text-xs font-semibold px-3 py-1 rounded-full ${STATUS_CFG[selected.status]?.cls || 'bg-gray-100'}`}>
                    {STATUS_CFG[selected.status]?.label || selected.status}
                  </span>
                </div>
                <div className="px-5 py-4 grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
                  <div><p className="text-xs text-gray-400 mb-0.5">Citizen</p><p className="font-semibold">{selected.citizen_id?.name}</p><p className="text-xs text-gray-500">{selected.citizen_id?.phone}</p></div>
                  <div><p className="text-xs text-gray-400 mb-0.5">NIC</p><p className="font-semibold">{selected.citizen_id?.nic || '—'}</p></div>
                  <div><p className="text-xs text-gray-400 mb-0.5">Officer</p><p className="font-semibold">{selected.officer_id?.name || '—'}</p><p className="text-xs text-gray-500">{selected.officer_id?.department}</p></div>
                  <div><p className="text-xs text-gray-400 mb-0.5">Violation</p><p className="font-semibold">{selected.fine_id?.violation_name}</p></div>
                  <div><p className="text-xs text-gray-400 mb-0.5">Vehicle</p><p className="font-mono font-semibold">{selected.fine_id?.vehicle_number}</p></div>
                  <div><p className="text-xs text-gray-400 mb-0.5">Fine Amount</p><p className="font-bold text-red-600">LKR {selected.fine_id?.fine_amount?.toLocaleString()}</p></div>
                </div>
                {isAdmin && (
                  <div className="px-5 pb-4">
                    {!confirmDeleteVault ? (
                      <button onClick={() => setConfirmDeleteVault(true)}
                        className="text-xs font-bold text-red-600 border border-red-200 px-3 py-1.5 rounded-lg hover:bg-red-50">
                        Delete Entire Vault
                      </button>
                    ) : (
                      <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between gap-4">
                        <p className="text-xs text-red-700 font-semibold">This will permanently delete the vault and ALL evidence. Cannot be undone.</p>
                        <div className="flex gap-2 flex-shrink-0">
                          <button onClick={() => setConfirmDeleteVault(false)} className="text-xs border border-gray-200 px-3 py-1.5 rounded-lg hover:bg-gray-50 font-semibold">Cancel</button>
                          <button onClick={handleDeleteVault} disabled={deletingVault}
                            className="text-xs bg-red-600 text-white font-bold px-3 py-1.5 rounded-lg hover:bg-red-700 disabled:opacity-50">
                            {deletingVault ? 'Deleting…' : 'Confirm Delete'}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Evidence files */}
              <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                  <h3 className="font-bold text-blue-950 text-sm">Evidence Files</h3>
                  <span className="text-xs text-gray-400">{evidence.length} file(s)</span>
                </div>

                {evidenceLoading ? (
                  <div className="flex items-center justify-center py-10">
                    <div className="w-7 h-7 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : evidence.length === 0 ? (
                  <div className="py-10 text-center text-gray-400 text-sm">No evidence files uploaded yet.</div>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {evidence.map(ef => (
                      <div key={ef._id} className="px-5 py-4 flex items-start gap-4">
                        <div className="text-2xl flex-shrink-0">{fileIcon(ef.file_type)}</div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-gray-800 text-sm truncate">{ef.original_name}</p>
                          <p className="text-xs text-gray-500">{ef.file_type} · {fmtSize(ef.file_size)} · uploaded by {ef.uploaded_by?.name} ({ef.uploaded_by?.role})</p>
                          {ef.description && <p className="text-xs text-gray-400 mt-0.5 italic">{ef.description}</p>}
                          {ef.hash && <p className="text-xs text-gray-300 font-mono truncate mt-0.5">SHA-256: {ef.hash}</p>}
                          <div className="flex gap-2 mt-2 flex-wrap">
                            <a href={ef.file_url} target="_blank" rel="noopener noreferrer"
                              className="text-xs text-blue-600 border border-blue-200 px-2 py-1 rounded-lg hover:bg-blue-50 font-semibold">
                              View
                            </a>
                            <a href={ef.file_url} download
                              className="text-xs text-gray-600 border border-gray-200 px-2 py-1 rounded-lg hover:bg-gray-50 font-semibold">
                              Download
                            </a>
                            <button
                              onClick={() => toggleCustody(ef._id, selected!.vault_id)}
                              className="text-xs text-indigo-700 border border-indigo-200 px-2 py-1 rounded-lg hover:bg-indigo-50 font-semibold flex items-center gap-1"
                            >
                              📋 Chain of Custody
                              {custodyLogs[ef._id]?.length ? <span className="bg-indigo-100 rounded-full px-1.5 text-indigo-700 font-bold">{custodyLogs[ef._id].length}</span> : null}
                            </button>
                            {isAdmin && (
                              <button onClick={() => handleDeleteEvidence(ef._id, ef.original_name)}
                                disabled={deletingEv === ef._id}
                                className="text-xs text-red-600 border border-red-200 px-2 py-1 rounded-lg hover:bg-red-50 font-semibold disabled:opacity-50">
                                {deletingEv === ef._id ? 'Deleting…' : 'Delete'}
                              </button>
                            )}
                          </div>

                          {/* Custody Timeline (read-only) */}
                          {custodyExpanded[ef._id] && (
                            <div className="mt-3 bg-indigo-50 rounded-xl border border-indigo-100 p-3">
                              <p className="text-xs font-extrabold text-indigo-900 uppercase tracking-wider mb-2">Chain of Custody</p>
                              {custodyLoading[ef._id] ? (
                                <div className="flex items-center gap-2 text-xs text-indigo-400"><div className="w-3 h-3 border-2 border-indigo-300 border-t-indigo-600 rounded-full animate-spin" />Loading…</div>
                              ) : custodyLogs[ef._id]?.length ? (
                                <ol className="relative border-l-2 border-indigo-200 ml-2 space-y-2">
                                  {custodyLogs[ef._id].map((log: any) => {
                                    const cfg = ACTION_LABELS[log.action] ?? { label: log.action, dot: 'bg-gray-400', color: 'bg-gray-50 border-gray-200 text-gray-700' };
                                    return (
                                      <li key={log._id} className="ml-4">
                                        <span className={`absolute -left-[9px] w-4 h-4 rounded-full border-2 border-white ${cfg.dot}`} />
                                        <div className={`rounded-lg border px-3 py-2 text-xs ${cfg.color}`}>
                                          <div className="flex items-center justify-between gap-2">
                                            <span className="font-bold">{cfg.label}</span>
                                            <span className="opacity-70 text-xs">{new Date(log.performed_at).toLocaleString('en-LK', { dateStyle: 'medium', timeStyle: 'short' })}</span>
                                          </div>
                                          <p>By <strong>{log.custodian_name}</strong> ({log.custodian_role})</p>
                                          {log.received_from && <p>From: {log.received_from}</p>}
                                          {log.transferred_to && <p>To: {log.transferred_to}</p>}
                                          {log.location && <p>Location: {log.location}</p>}
                                          {log.notes && <p className="italic mt-0.5">"{log.notes}"</p>}
                                        </div>
                                      </li>
                                    );
                                  })}
                                </ol>
                              ) : (
                                <p className="text-xs text-indigo-400 italic">No custody events recorded yet.</p>
                              )}
                            </div>
                          )}
                        </div>
                        <p className="text-xs text-gray-400 flex-shrink-0">{new Date(ef.uploaded_at).toLocaleDateString('en-LK')}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
