'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

/* ─── Types ────────────────────────────────────────────────────────────── */
type Tab =
  | 'overview'
  | 'cases'
  | 'chat'
  | 'documents'
  | 'hearings'
  | 'legal_assist'
  | 'marketplace'
  | 'billing'
  | 'notifications'
  | 'profile';

/* ─── Status config ─────────────────────────────────────────────────────── */
const VAULT_STATUS: Record<string, { label: string; cls: string; dot: string }> = {
  open:               { label: 'Open',         cls: 'bg-blue-100 text-blue-800',   dot: 'bg-blue-500' },
  under_review:       { label: 'Under Review', cls: 'bg-amber-100 text-amber-800', dot: 'bg-amber-500' },
  escalated_to_court: { label: 'Court',        cls: 'bg-purple-100 text-purple-800', dot: 'bg-purple-500' },
  closed:             { label: 'Closed',       cls: 'bg-gray-100 text-gray-500',   dot: 'bg-gray-400' },
  archived:           { label: 'Archived',     cls: 'bg-gray-100 text-gray-400',   dot: 'bg-gray-300' },
};

function VaultBadge({ status }: { status: string }) {
  const cfg = VAULT_STATUS[status] || { label: status, cls: 'bg-gray-100 text-gray-600', dot: 'bg-gray-400' };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-full ${cfg.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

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
  home:      'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
  brief:     'M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z',
  chat:      'M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z',
  doc:       'M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z',
  cal:       'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
  ai:        'M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z',
  store:     'M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z',
  billing:   'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z',
  bell:      'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9',
  user:      'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z',
  logout:    'M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1',
  menu:      'M4 6h16M4 12h16M4 18h16',
  search:    'M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z',
  refresh:   'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15',
  check:     'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
  scale:     'M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3',
  star:      'M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z',
  plus:      'M12 4v16m8-8H4',
  trash:     'M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16',
};

/* ─── Nav groups ────────────────────────────────────────────────────────── */
const NAV_GROUPS: { label: string; items: { id: Tab; label: string; icon: string }[] }[] = [
  {
    label: 'WORKSPACE',
    items: [
      { id: 'overview',    label: 'Overview',       icon: P.home },
      { id: 'cases',       label: 'My Cases',        icon: P.brief },
    ],
  },
  {
    label: 'COMMUNICATION',
    items: [
      { id: 'chat',          label: 'Client Chat',   icon: P.chat },
      { id: 'notifications', label: 'Notifications', icon: P.bell },
    ],
  },
  {
    label: 'CASE MANAGEMENT',
    items: [
      { id: 'documents', label: 'Documents',      icon: P.doc },
      { id: 'hearings',  label: 'Court Hearings', icon: P.cal },
    ],
  },
  {
    label: 'AI TOOLS',
    items: [
      { id: 'legal_assist', label: 'Legal Assistant', icon: P.ai },
    ],
  },
  {
    label: 'BUSINESS',
    items: [
      { id: 'marketplace', label: 'Case Marketplace', icon: P.store },
      { id: 'billing',     label: 'Billing & Fees',   icon: P.billing },
    ],
  },
  {
    label: 'ACCOUNT',
    items: [
      { id: 'profile', label: 'My Profile', icon: P.user },
    ],
  },
];

/* ═══════════════════════════════════════════════════════════════════════════
   COMPONENT
═══════════════════════════════════════════════════════════════════════════ */
export default function LawyerDashboard() {
  const router = useRouter();
  const [tab, setTab]               = useState<Tab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser]             = useState<any>(null);
  const [token, setToken]           = useState('');
  const [clock, setClock]           = useState('');

  /* Data */
  const [vaults, setVaults]         = useState<any[]>([]);
  const [vaultsLoading, setVaultsLoading] = useState(false);
  const [allVaults, setAllVaults]   = useState<any[]>([]);
  const [marketLoading, setMarketLoading] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [notifsLoading, setNotifsLoading] = useState(false);

  /* Cases filter */
  const [caseSearch, setCaseSearch]         = useState('');
  const [caseStatusFilter, setCaseStatusFilter] = useState('all');

  /* Legal Assist */
  const [assistVaultId, setAssistVaultId]   = useState('');
  const [assistQuestion, setAssistQuestion] = useState('');
  const [assistLoading, setAssistLoading]   = useState(false);
  const [assistAnswer, setAssistAnswer]     = useState('');
  const [assistError, setAssistError]       = useState('');

  /* Profile */
  const [profileForm, setProfileForm] = useState({
    name: '', email: '', phone: '', specialization: '', barCouncilId: '',
  });
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileMsg, setProfileMsg] = useState({ type: '', text: '' });

  /* Billing (localStorage) */
  const [billingEntries, setBillingEntries] = useState<any[]>([]);
  const [billingForm, setBillingForm] = useState({
    vaultId: '', description: '', hours: '', rate: '5000',
  });
  const [billingMsg, setBillingMsg] = useState('');

  /* Clock */
  useEffect(() => {
    const tick = () =>
      setClock(new Date().toLocaleTimeString('en-LK', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  /* Auth */
  useEffect(() => {
    const t = localStorage.getItem('token') || '';
    const userData = localStorage.getItem('user');
    if (!t || !userData) { router.push('/login'); return; }
    try {
      const u = JSON.parse(userData);
      if (u.role !== 'lawyer') { router.push('/login'); return; }
      setUser(u);
      setToken(t);
      setProfileForm({
        name: u.name || '', email: u.email || '', phone: u.phone || '',
        specialization: u.specialization || '', barCouncilId: u.barCouncilId || '',
      });
      const saved = localStorage.getItem('lawyer_billing');
      if (saved) setBillingEntries(JSON.parse(saved));
    } catch { router.push('/login'); }
  }, [router]);

  /* Fetchers */
  const fetchVaults = useCallback(async () => {
    if (!token) return;
    setVaultsLoading(true);
    try {
      const res = await fetch('/api/vaults', { headers: { Authorization: `Bearer ${token}` } });
      const d = await res.json();
      if (d.success) setVaults(d.vaults || []);
    } catch { /* silent */ } finally { setVaultsLoading(false); }
  }, [token]);

  const fetchMarketplace = useCallback(async () => {
    if (!token) return;
    setMarketLoading(true);
    try {
      const res = await fetch('/api/vaults', { headers: { Authorization: `Bearer ${token}` } });
      const d = await res.json();
      if (d.success) setAllVaults(d.vaults || []);
    } catch { /* silent */ } finally { setMarketLoading(false); }
  }, [token]);

  const fetchNotifications = useCallback(async () => {
    if (!token) return;
    setNotifsLoading(true);
    try {
      const res = await fetch('/api/notifications', { headers: { Authorization: `Bearer ${token}` } });
      const d = await res.json();
      if (d.success) setNotifications(d.notifications || []);
    } catch { /* silent */ } finally { setNotifsLoading(false); }
  }, [token]);

  /* Hydrate user with fresh DB fields (phone, specialization, barCouncilId) */
  useEffect(() => {
    if (!token) return;
    fetch('/api/user/profile', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(d => {
        if (d.success && d.user) {
          const u = d.user;
          setUser((prev: any) => ({
            ...prev,
            phone:          u.phone          || prev?.phone          || '',
            specialization: u.specialization || prev?.specialization || '',
            barCouncilId:   u.barCouncilId   || prev?.barCouncilId   || '',
          }));
        }
      })
      .catch(() => { /* silent */ });
  }, [token]);

  useEffect(() => {
    if (!token) return;
    fetchVaults();
    fetchNotifications();
  }, [token, fetchVaults, fetchNotifications]);

  useEffect(() => {
    if (tab === 'marketplace') fetchMarketplace();
  }, [tab, fetchMarketplace]);

  useEffect(() => {
    if (tab !== 'profile' || !token) return;
    fetch('/api/user/profile', { headers: { Authorization: `Bearer ${token}` } })
      .then(r => r.json())
      .then(d => {
        if (d.success && d.user) {
          const u = d.user;
          setProfileForm({
            name:           u.name           || '',
            email:          u.email          || '',
            phone:          u.phone          || '',
            specialization: u.specialization || '',
            barCouncilId:   u.barCouncilId   || '',
          });
        }
      })
      .catch(() => { /* silent */ });
  }, [tab, token]);

  /* Actions */
  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/login');
  };

  const submitLegalAssist = async () => {
    if (!assistVaultId || !assistQuestion.trim()) {
      setAssistError('Select a case and enter a question.');
      return;
    }
    setAssistLoading(true);
    setAssistError('');
    setAssistAnswer('');
    try {
      const res = await fetch(`/api/vaults/${assistVaultId}/legal-assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ question: assistQuestion.trim() }),
      });
      const d = await res.json();
      if (d.success) setAssistAnswer(d.answer || d.data?.answer || '');
      else setAssistError(d.message || 'Failed to get answer.');
    } catch { setAssistError('Network error.'); }
    finally { setAssistLoading(false); }
  };

  const submitProfile = async () => {
    setProfileLoading(true);
    setProfileMsg({ type: '', text: '' });
    try {
      const res = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          phone:          profileForm.phone,
          specialization: profileForm.specialization,
        }),
      });
      const d = await res.json();
      if (d.user || d.message === 'Profile updated successfully') {
        setProfileMsg({ type: 'success', text: 'Profile updated successfully.' });
        // Sync sidebar user state with new values
        setUser((prev: any) => ({
          ...prev,
          phone:          profileForm.phone,
          specialization: profileForm.specialization,
        }));
      } else {
        setProfileMsg({ type: 'error', text: d.message || 'Update failed.' });
      }
    } catch { setProfileMsg({ type: 'error', text: 'Network error.' }); }
    finally { setProfileLoading(false); }
  };

  const markNotifRead = async (id: string) => {
    try {
      await fetch(`/api/notifications/${id}/read`, {
        method: 'PUT', headers: { Authorization: `Bearer ${token}` },
      });
      setNotifications(prev => prev.map(n => n._id === id ? { ...n, is_read: true } : n));
    } catch { /* silent */ }
  };

  const addBillingEntry = () => {
    if (!billingForm.vaultId || !billingForm.description || !billingForm.hours) {
      setBillingMsg('error:Please fill all fields.');
      return;
    }
    const entry = {
      id: Date.now().toString(),
      ...billingForm,
      total: parseFloat(billingForm.hours) * parseFloat(billingForm.rate || '0'),
      date: new Date().toLocaleDateString('en-LK'),
      status: 'pending',
    };
    const updated = [...billingEntries, entry];
    setBillingEntries(updated);
    localStorage.setItem('lawyer_billing', JSON.stringify(updated));
    setBillingForm({ vaultId: '', description: '', hours: '', rate: '5000' });
    setBillingMsg('success:Billing entry added.');
    setTimeout(() => setBillingMsg(''), 3000);
  };

  const removeBillingEntry = (id: string) => {
    const updated = billingEntries.filter(e => e.id !== id);
    setBillingEntries(updated);
    localStorage.setItem('lawyer_billing', JSON.stringify(updated));
  };

  /* Derived */
  const activeCases  = vaults.filter(v => !['closed', 'archived'].includes(v.status));
  const closedCases  = vaults.filter(v => ['closed', 'archived'].includes(v.status));
  const courtCases   = vaults.filter(v => v.status === 'escalated_to_court');
  const unreadNotifs = notifications.filter(n => !n.is_read).length;
  const totalBilled  = billingEntries.reduce((s, e) => s + (e.total || 0), 0);

  const filteredCases = vaults.filter(v => {
    const q = caseSearch.toLowerCase();
    const matchSearch = !q ||
      v.vault_id?.toLowerCase().includes(q) ||
      v.citizen_id?.name?.toLowerCase().includes(q) ||
      v.fine_id?.violation_name?.toLowerCase().includes(q);
    const matchStatus = caseStatusFilter === 'all' || v.status === caseStatusFilter;
    return matchSearch && matchStatus;
  });

  const tabLabel = NAV_GROUPS.flatMap(g => g.items).find(i => i.id === tab)?.label || 'Dashboard';

  /* Spinner */
  const Spinner = () => (
    <div className="flex justify-center py-16">
      <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  /* Empty state */
  const Empty = ({ icon, title, sub }: { icon: string; title: string; sub?: string }) => (
    <div className="text-center py-16">
      <Icon d={icon} className="w-12 h-12 text-gray-200 mx-auto mb-3" />
      <p className="text-gray-500 font-semibold">{title}</p>
      {sub && <p className="text-gray-400 text-sm mt-1">{sub}</p>}
    </div>
  );

  /* ═══ RENDER ════════════════════════════════════════════════════════════ */
  return (
    <div className="min-h-screen bg-gray-50 flex">

      {/* ──────────────────────── SIDEBAR ──────────────────────────────── */}
      <aside
        className={`fixed inset-y-0 left-0 w-64 bg-blue-950 flex flex-col z-50 transition-transform duration-300 ease-in-out
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}
      >
        {/* Brand */}
        <div className="px-5 py-5 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center gap-3">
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
          </div>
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

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-5 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-blue-800">
          {NAV_GROUPS.map(group => (
            <div key={group.label}>
              <p className="text-blue-300/70 text-[10px] font-bold uppercase tracking-widest px-2 mb-1.5 select-none">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map(item => {
                  const active = tab === item.id;
                  const badge =
                    item.id === 'notifications' ? unreadNotifs
                    : item.id === 'cases'        ? activeCases.length
                    : 0;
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
                      {badge > 0 && (
                        <span className={`text-[10px] font-bold min-w-[18px] h-[18px] flex items-center justify-center px-1 rounded-full
                          ${active ? 'bg-white/20 text-white' : 'bg-blue-600 text-white'}`}>
                          {badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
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

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* ──────────────────────── MAIN ─────────────────────────────────── */}
      <main className="flex-1 lg:ml-64 min-w-0 flex flex-col min-h-screen">

        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-gray-200 px-4 sm:px-6 py-3.5 flex items-center justify-between flex-shrink-0 shadow-sm">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-gray-100 transition-colors">
              <Icon d={P.menu} className="w-5 h-5 text-gray-600" />
            </button>
            <div>
              <h1 className="text-lg font-black text-gray-900">{tabLabel}</h1>
              <p className="text-xs text-gray-400 hidden sm:block">ATPMS · Lawyer Portal</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTab('notifications')}
              className="relative p-2 rounded-lg hover:bg-gray-100 transition-colors"
            >
              <Icon d={P.bell} className="w-5 h-5 text-gray-500" />
              {unreadNotifs > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 bg-red-500 text-white text-[9px] font-bold rounded-full flex items-center justify-center">
                  {unreadNotifs}
                </span>
              )}
            </button>
            {user?.rating && (
              <span className="hidden sm:flex items-center gap-1 px-3 py-1.5 bg-amber-50 border border-amber-200 rounded-full text-xs font-bold text-amber-700">
                <Icon d={P.star} className="w-3 h-3" />
                {user.rating.toFixed(1)}
              </span>
            )}
            <span className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 border border-green-200 rounded-full text-xs font-bold text-green-700">
              <span className="w-1.5 h-1.5 bg-green-500 rounded-full animate-pulse" />
              Active
            </span>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6">

          {/* ═══ OVERVIEW ═══════════════════════════════════════════════ */}
          {tab === 'overview' && (
            <div className="space-y-6">

              {/* KPI cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total Cases',   value: vaults.length,      sub: 'All time',        icon: P.brief },
                  { label: 'Active Cases',  value: activeCases.length, sub: 'In progress',     icon: P.check },
                  { label: 'Court Cases',   value: courtCases.length,  sub: 'Escalated',       icon: P.scale },
                  { label: 'Resolved',      value: closedCases.length, sub: 'Closed/Archived', icon: P.check },
                ].map((s, i) => (
                  <div key={i} className="bg-white rounded-xl border border-gray-200 shadow-sm border-l-4 border-l-blue-600 p-5">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-gray-500 text-xs font-semibold uppercase tracking-wider">{s.label}</p>
                        <p className="text-3xl font-black mt-1 text-gray-900">{vaultsLoading ? '—' : s.value}</p>
                        <p className="text-gray-400 text-xs mt-1">{s.sub}</p>
                      </div>
                      <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center flex-shrink-0">
                        <Icon d={s.icon} className="w-5 h-5 text-blue-600" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
                {/* Recent cases */}
                <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-200">
                  <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                    <h2 className="font-bold text-gray-900">Recent Cases</h2>
                    <button onClick={() => setTab('cases')} className="text-xs font-semibold text-blue-700 hover:text-blue-800">
                      View all →
                    </button>
                  </div>
                  {vaultsLoading ? <Spinner /> : vaults.length === 0 ? (
                    <Empty icon={P.brief} title="No cases assigned yet" sub="Clients can find you in the marketplace" />
                  ) : (
                    <div className="divide-y divide-gray-50">
                      {vaults.slice(0, 6).map((v: any) => (
                        <div key={v._id} className="px-5 py-3 flex items-center justify-between hover:bg-blue-50/50 transition-colors">
                          <div className="min-w-0">
                            <p className="font-mono text-sm font-bold text-gray-900">{v.vault_id}</p>
                            <p className="text-xs text-gray-500 truncate">
                              {v.citizen_id?.name || '—'} · {v.fine_id?.violation_name || '—'}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                            <VaultBadge status={v.status} />
                            <Link href={`/lawyer/chat/${v.vault_id}`}
                              className="text-xs px-2.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white rounded-lg font-semibold transition-colors">
                              Chat
                            </Link>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Right column */}
                <div className="space-y-4">
                  {/* Profile card */}
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                    <div className="flex items-center gap-3 mb-4">
                      <div className="w-12 h-12 bg-blue-700 rounded-xl flex items-center justify-center text-white font-black text-xl shadow">
                        {user?.name?.charAt(0)?.toUpperCase() || 'L'}
                      </div>
                      <div>
                        <p className="font-bold text-gray-900 text-sm">{user?.name}</p>
                        <p className="text-gray-500 text-xs">{user?.specialization || 'Attorney at Law'}</p>
                        {user?.rating && (
                          <p className="text-amber-500 text-xs font-bold mt-0.5">⭐ {user.rating.toFixed(1)} / 5.0</p>
                        )}
                      </div>
                    </div>
                    <div className="space-y-2 text-xs divide-y divide-gray-50">
                      {[
                        { k: 'Bar Council ID', v: user?.barCouncilId || '—' },
                        { k: 'Phone',           v: user?.phone || '—' },
                        { k: 'Cases Handled',   v: user?.casesHandled ?? vaults.length },
                      ].map(row => (
                        <div key={row.k} className="flex justify-between items-center pt-2 first:pt-0">
                          <span className="text-gray-400">{row.k}</span>
                          <span className="font-semibold text-gray-700 font-mono text-right">{row.v}</span>
                        </div>
                      ))}
                    </div>
                    <button onClick={() => setTab('profile')}
                      className="mt-4 w-full py-2 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-lg transition-colors">
                      Edit Profile
                    </button>
                  </div>

                  {/* Notifications preview */}
                  <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                    <div className="flex items-center justify-between mb-3">
                      <h3 className="font-bold text-gray-900 text-sm">Notifications</h3>
                      {unreadNotifs > 0 && (
                        <span className="text-xs font-bold px-2 py-0.5 bg-red-100 text-red-700 rounded-full">
                          {unreadNotifs} new
                        </span>
                      )}
                    </div>
                    {notifsLoading ? <p className="text-xs text-gray-400">Loading...</p>
                    : notifications.length === 0 ? <p className="text-xs text-gray-400">No notifications.</p>
                    : (
                      <div className="space-y-2">
                        {notifications.slice(0, 3).map(n => (
                          <div key={n._id}
                            className={`p-2.5 rounded-lg text-xs ${n.is_read ? 'bg-gray-50 text-gray-500' : 'bg-blue-50 text-gray-800 font-medium border border-blue-100'}`}>
                            {n.message || n.title || 'New notification'}
                          </div>
                        ))}
                        <button onClick={() => setTab('notifications')} className="text-xs text-blue-700 hover:underline font-semibold">
                          View all →
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Billing summary */}
              {billingEntries.length > 0 && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                  <div className="flex items-center justify-between mb-2">
                    <h2 className="font-bold text-gray-900">Billing Summary</h2>
                    <button onClick={() => setTab('billing')} className="text-xs font-semibold text-blue-700 hover:text-blue-800">
                      View all →
                    </button>
                  </div>
                  <div className="flex gap-6 text-sm">
                    <div>
                      <p className="text-gray-400 text-xs">Total Billed</p>
                      <p className="font-black text-lg text-green-600">LKR {totalBilled.toLocaleString()}</p>
                    </div>
                    <div>
                      <p className="text-gray-400 text-xs">Entries</p>
                      <p className="font-black text-lg text-gray-900">{billingEntries.length}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ═══ MY CASES ═══════════════════════════════════════════════ */}
          {tab === 'cases' && (
            <div className="space-y-4">
              {/* Filters */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4">
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Icon d={P.search} className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search by ID, client, violation..."
                      value={caseSearch}
                      onChange={e => setCaseSearch(e.target.value)}
                      className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-500/20"
                    />
                  </div>
                  <select
                    value={caseStatusFilter}
                    onChange={e => setCaseStatusFilter(e.target.value)}
                    className="px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-600 bg-white"
                  >
                    <option value="all">All Statuses</option>
                    <option value="open">Open</option>
                    <option value="under_review">Under Review</option>
                    <option value="escalated_to_court">Court</option>
                    <option value="closed">Closed</option>
                    <option value="archived">Archived</option>
                  </select>
                  <button onClick={fetchVaults}
                    className="flex items-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold rounded-lg transition-colors">
                    <Icon d={P.refresh} className="w-4 h-4" />
                    Refresh
                  </button>
                </div>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                  <h2 className="font-bold text-gray-900">
                    Cases ({filteredCases.length}{filteredCases.length !== vaults.length ? ` of ${vaults.length}` : ''})
                  </h2>
                  <div className="flex gap-2">
                    <span className="px-2.5 py-1 bg-green-50 text-green-700 text-xs font-bold rounded-full border border-green-200">
                      {activeCases.length} Active
                    </span>
                    <span className="px-2.5 py-1 bg-gray-50 text-gray-600 text-xs font-bold rounded-full border border-gray-200">
                      {closedCases.length} Closed
                    </span>
                  </div>
                </div>
                {vaultsLoading ? <Spinner />
                : filteredCases.length === 0 ? (
                  <Empty icon={P.brief} title="No cases found" sub="Try adjusting your search or filters" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-blue-50">
                        <tr>
                          {['Vault ID', 'Client', 'Violation', 'Fine Amount', 'Status', 'Opened', 'Actions'].map(h => (
                            <th key={h} className="text-left px-5 py-3 text-xs font-bold text-gray-600 uppercase tracking-wider whitespace-nowrap">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {filteredCases.map((v: any) => (
                          <tr key={v._id} className="hover:bg-blue-50/50 transition-colors">
                            <td className="px-5 py-3.5">
                              <span className="font-mono text-sm font-bold text-blue-700">{v.vault_id}</span>
                            </td>
                            <td className="px-5 py-3.5">
                              <p className="font-semibold text-sm text-gray-900">{v.citizen_id?.name || '—'}</p>
                              <p className="text-xs text-gray-400">{v.citizen_id?.nic || ''}</p>
                            </td>
                            <td className="px-5 py-3.5 text-sm text-gray-700">{v.fine_id?.violation_name || '—'}</td>
                            <td className="px-5 py-3.5">
                              <span className="font-bold text-sm text-red-600">
                                LKR {(v.fine_id?.fine_amount || 0).toLocaleString()}
                              </span>
                            </td>
                            <td className="px-5 py-3.5"><VaultBadge status={v.status} /></td>
                            <td className="px-5 py-3.5 text-xs text-gray-400 whitespace-nowrap">
                              {v.opened_at
                                ? new Date(v.opened_at).toLocaleDateString('en-LK', { year: 'numeric', month: 'short', day: 'numeric' })
                                : '—'}
                            </td>
                            <td className="px-5 py-3.5">
                              <div className="flex items-center gap-2">
                                <Link href={`/lawyer/chat/${v.vault_id}`}
                                  className="px-2.5 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded-lg transition-colors whitespace-nowrap">
                                  Chat
                                </Link>
                                <Link href={`/lawyer/documents/${v.vault_id}`}
                                  className="px-2.5 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-lg transition-colors whitespace-nowrap">
                                  Docs
                                </Link>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══ CLIENT CHAT ════════════════════════════════════════════ */}
          {tab === 'chat' && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100">
                  <h2 className="font-bold text-gray-900">Client Conversations</h2>
                  <p className="text-xs text-gray-500 mt-0.5">Secure end-to-end chat channel per case vault</p>
                </div>
                {vaultsLoading ? <Spinner />
                : vaults.length === 0 ? (
                  <Empty icon={P.chat} title="No active conversations"
                    sub="Conversations appear once you are assigned to a case" />
                ) : (
                  <div className="divide-y divide-gray-50">
                    {vaults.map((v: any) => (
                      <div key={v._id}
                        className="px-5 py-4 flex items-center justify-between hover:bg-blue-50/50 transition-colors">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-blue-700 font-bold text-sm flex-shrink-0">
                            {(v.citizen_id?.name || 'C').charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-gray-900 truncate">
                              {v.citizen_id?.name || 'Unknown Client'}
                            </p>
                            <p className="text-xs text-gray-500 truncate">
                              <span className="font-mono text-blue-700">{v.vault_id}</span>
                              {' · '}{v.fine_id?.violation_name || '—'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-3 flex-shrink-0 ml-3">
                          <VaultBadge status={v.status} />
                          <Link href={`/lawyer/chat/${v.vault_id}`}
                            className="flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold rounded-lg transition-colors">
                            <Icon d={P.chat} className="w-4 h-4" />
                            Open Chat
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══ DOCUMENTS ══════════════════════════════════════════════ */}
          {tab === 'documents' && (
            <div className="space-y-4">
              <div className="bg-blue-950 rounded-xl p-6 text-white">
                <h2 className="font-black text-xl flex items-center gap-2">
                  <Icon d={P.doc} className="w-6 h-6" />
                  Document Management
                </h2>
                <p className="text-blue-300 text-sm mt-1">
                  Upload, analyze with AI, and generate legal documents for each case vault
                </p>
              </div>
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100">
                  <h2 className="font-bold text-gray-900">Case Vaults</h2>
                  <p className="text-xs text-gray-500 mt-0.5">Select a vault to manage its documents and evidence</p>
                </div>
                {vaultsLoading ? <Spinner />
                : vaults.length === 0 ? (
                  <Empty icon={P.doc} title="No case documents yet" />
                ) : (
                  <div className="divide-y divide-gray-50">
                    {vaults.map((v: any) => (
                      <div key={v._id}
                        className="px-5 py-4 flex items-center justify-between hover:bg-blue-50/50 transition-colors">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                            <Icon d={P.doc} className="w-5 h-5 text-blue-600" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-bold text-sm text-gray-900">{v.vault_id}</p>
                            <p className="text-xs text-gray-500 truncate">
                              {v.citizen_id?.name || '—'} · {v.fine_id?.violation_name || '—'}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0 ml-3">
                          <VaultBadge status={v.status} />
                          <Link href={`/lawyer/documents/${v.vault_id}`}
                            className="flex items-center gap-1.5 px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold rounded-lg transition-colors">
                            <Icon d={P.doc} className="w-4 h-4" />
                            View & Manage
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══ COURT HEARINGS ═════════════════════════════════════════ */}
          {tab === 'hearings' && (
            <div className="space-y-4">
              <div className="bg-blue-950 rounded-xl p-6 text-white">
                <h2 className="font-black text-xl flex items-center gap-2">
                  <Icon d={P.cal} className="w-6 h-6" />
                  Court Hearings
                </h2>
                <p className="text-blue-300 text-sm mt-1">
                  Track cases escalated to court — {courtCases.length} active hearing{courtCases.length !== 1 ? 's' : ''}
                </p>
              </div>
              {vaultsLoading ? <Spinner />
              : courtCases.length === 0 ? (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
                  <Icon d={P.cal} className="w-14 h-14 text-gray-200 mx-auto mb-4" />
                  <p className="text-gray-600 font-semibold">No court hearings scheduled</p>
                  <p className="text-gray-400 text-sm mt-1">Cases appear here when escalated to court status</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {courtCases.map((v: any) => (
                    <div key={v._id} className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                      <div className="flex items-start justify-between mb-4">
                        <div>
                          <span className="font-mono text-xs text-blue-700 font-bold bg-blue-50 px-2 py-0.5 rounded-lg">
                            {v.vault_id}
                          </span>
                          <p className="font-bold text-gray-900 text-sm mt-2">
                            {v.citizen_id?.name || '—'}
                          </p>
                          <p className="text-xs text-gray-500 mt-0.5">{v.citizen_id?.nic || ''}</p>
                        </div>
                        <VaultBadge status={v.status} />
                      </div>
                      <div className="space-y-2 text-xs mb-4 bg-gray-50 rounded-lg p-3">
                        {[
                          { k: 'Violation',    v: v.fine_id?.violation_name || '—' },
                          { k: 'Fine Amount',  v: `LKR ${(v.fine_id?.fine_amount || 0).toLocaleString()}` },
                          { k: 'Vehicle',      v: v.fine_id?.vehicle_number || '—' },
                          { k: 'Officer',      v: v.officer_id?.name || '—' },
                        ].map(row => (
                          <div key={row.k} className="flex justify-between">
                            <span className="text-gray-400 font-medium">{row.k}</span>
                            <span className="font-semibold text-gray-700 text-right">{row.v}</span>
                          </div>
                        ))}
                      </div>
                      <div className="flex gap-2">
                        <Link href={`/lawyer/chat/${v.vault_id}`}
                          className="flex-1 text-center py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded-lg transition-colors">
                          Chat
                        </Link>
                        <Link href={`/lawyer/documents/${v.vault_id}`}
                          className="flex-1 text-center py-2.5 bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold rounded-lg transition-colors">
                          Documents
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ═══ NOTIFICATIONS ══════════════════════════════════════════ */}
          {tab === 'notifications' && (
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                  <div>
                    <h2 className="font-bold text-gray-900">Notifications</h2>
                    {unreadNotifs > 0 && (
                      <p className="text-xs text-gray-400 mt-0.5">{unreadNotifs} unread — click to mark as read</p>
                    )}
                  </div>
                  <button onClick={fetchNotifications}
                    className="flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:text-blue-800">
                    <Icon d={P.refresh} className="w-3.5 h-3.5" />
                    Refresh
                  </button>
                </div>
                {notifsLoading ? <Spinner />
                : notifications.length === 0 ? (
                  <Empty icon={P.bell} title="No notifications yet" />
                ) : (
                  <div className="divide-y divide-gray-50">
                    {notifications.map(n => (
                      <div key={n._id}
                        onClick={() => !n.is_read && markNotifRead(n._id)}
                        className={`px-5 py-4 flex items-start gap-3 transition-colors
                          ${!n.is_read ? 'bg-blue-50/40 cursor-pointer hover:bg-blue-50' : 'hover:bg-gray-50'}`}
                      >
                        <span className={`w-2 h-2 rounded-full mt-2 flex-shrink-0
                          ${n.is_read ? 'bg-gray-300' : 'bg-blue-600'}`} />
                        <div className="flex-1 min-w-0">
                          <p className={`text-sm ${n.is_read ? 'text-gray-500' : 'text-gray-900 font-semibold'}`}>
                            {n.message || n.title || 'New notification'}
                          </p>
                          {n.createdAt && (
                            <p className="text-xs text-gray-400 mt-0.5">
                              {new Date(n.createdAt).toLocaleDateString('en-LK', {
                                month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
                              })}
                            </p>
                          )}
                        </div>
                        {!n.is_read && (
                          <span className="text-[10px] bg-blue-100 text-blue-700 font-bold px-2 py-0.5 rounded-full flex-shrink-0">
                            New
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══ AI LEGAL ASSIST ════════════════════════════════════════ */}
          {tab === 'legal_assist' && (
            <div className="max-w-3xl mx-auto space-y-5">
              <div className="bg-blue-950 rounded-xl p-6 text-white">
                <h2 className="font-black text-xl flex items-center gap-2">
                  <Icon d={P.ai} className="w-6 h-6" />
                  AI Legal Assistant
                </h2>
                <p className="text-blue-300 text-sm mt-1">
                  Case-specific legal Q&A powered by Flan-T5 RAG (runs locally, no data leaves your system)
                </p>
              </div>
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                      Select Case
                    </label>
                    <select
                      value={assistVaultId}
                      onChange={e => setAssistVaultId(e.target.value)}
                      className="w-full px-4 py-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-500/20 bg-white"
                    >
                      <option value="">Choose a case...</option>
                      {vaults.map((v: any) => (
                        <option key={v.vault_id} value={v.vault_id}>
                          {v.vault_id} — {v.citizen_id?.name || 'Client'} ({v.fine_id?.violation_name || '—'})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                      Legal Question
                    </label>
                    <textarea
                      rows={4}
                      placeholder="e.g. What are the legal options for disputing a speeding fine? What defences apply to drunk driving charges?"
                      value={assistQuestion}
                      onChange={e => setAssistQuestion(e.target.value)}
                      className="w-full px-4 py-3 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-500/20 resize-none"
                    />
                  </div>
                  <button
                    onClick={submitLegalAssist}
                    disabled={assistLoading}
                    className="w-full py-3 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-bold rounded-lg transition-colors flex items-center justify-center gap-2"
                  >
                    {assistLoading ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                        AI is thinking...
                      </>
                    ) : (
                      <>
                        <Icon d={P.ai} className="w-4 h-4" />
                        Ask AI Assistant
                      </>
                    )}
                  </button>
                </div>
                {assistError && (
                  <div className="mt-4 px-4 py-3 bg-red-50 border border-red-200 text-red-700 text-sm rounded-lg">
                    {assistError}
                  </div>
                )}
              </div>
              {assistAnswer && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                      <Icon d={P.ai} className="w-4 h-4 text-blue-600" />
                    </div>
                    <h3 className="font-bold text-gray-900 text-sm">AI Response</h3>
                  </div>
                  <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap bg-gray-50 rounded-lg p-4">
                    {assistAnswer}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* ═══ MARKETPLACE ════════════════════════════════════════════ */}
          {tab === 'marketplace' && (
            <div className="space-y-4">
              <div className="bg-blue-950 rounded-xl p-6 text-white">
                <h2 className="font-black text-xl flex items-center gap-2">
                  <Icon d={P.store} className="w-6 h-6" />
                  Case Marketplace
                </h2>
                <p className="text-blue-300 text-sm mt-1">Browse cases available for legal representation</p>
              </div>
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                  <h2 className="font-bold text-gray-900">Available Cases ({allVaults.length})</h2>
                  <button onClick={fetchMarketplace}
                    className="flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:text-blue-800">
                    <Icon d={P.refresh} className="w-3.5 h-3.5" />
                    Refresh
                  </button>
                </div>
                {marketLoading ? <Spinner />
                : allVaults.length === 0 ? (
                  <Empty icon={P.store} title="No cases in marketplace" />
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-blue-50">
                        <tr>
                          {['Vault ID', 'Violation', 'Fine Amount', 'Status', 'Action'].map(h => (
                            <th key={h} className="text-left px-5 py-3 text-xs font-bold text-gray-600 uppercase tracking-wider">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {allVaults.map((v: any) => (
                          <tr key={v._id} className="hover:bg-blue-50/50 transition-colors">
                            <td className="px-5 py-3.5 font-mono text-sm font-bold text-blue-700">{v.vault_id}</td>
                            <td className="px-5 py-3.5 text-sm text-gray-700">{v.fine_id?.violation_name || '—'}</td>
                            <td className="px-5 py-3.5 font-bold text-sm text-red-600">
                              LKR {(v.fine_id?.fine_amount || 0).toLocaleString()}
                            </td>
                            <td className="px-5 py-3.5"><VaultBadge status={v.status} /></td>
                            <td className="px-5 py-3.5">
                              <Link href={`/lawyer/documents/${v.vault_id}`}
                                className="px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded-lg transition-colors">
                                View Case
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══ BILLING ════════════════════════════════════════════════ */}
          {tab === 'billing' && (
            <div className="space-y-5">
              {/* KPIs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { label: 'Total Billed',  value: `LKR ${totalBilled.toLocaleString()}` },
                  { label: 'Total Entries', value: billingEntries.length },
                  { label: 'Pending',       value: billingEntries.filter(e => e.status === 'pending').length },
                ].map((s, i) => (
                  <div key={i} className="bg-white rounded-xl border border-gray-200 shadow-sm border-l-4 border-l-blue-600 p-5">
                    <p className="text-gray-500 text-xs font-bold uppercase tracking-wider">{s.label}</p>
                    <p className="text-2xl font-black mt-1 text-gray-900">{s.value}</p>
                  </div>
                ))}
              </div>

              {/* Add entry form */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <h2 className="font-bold text-gray-900 mb-4">Add Billing Entry</h2>
                {billingMsg && (
                  <div className={`mb-4 px-4 py-3 rounded-lg text-sm font-semibold border
                    ${billingMsg.startsWith('error:')
                      ? 'bg-red-50 text-red-700 border-red-200'
                      : 'bg-green-50 text-green-700 border-green-200'}`}>
                    {billingMsg.replace(/^(error|success):/, '')}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    { label: 'Description', key: 'description', type: 'text', placeholder: 'e.g. Legal consultation, Court preparation' },
                    { label: 'Hours',       key: 'hours',       type: 'number', placeholder: '2.5' },
                    { label: 'Rate (LKR/hr)', key: 'rate',      type: 'number', placeholder: '5000' },
                  ].map(f => (
                    <div key={f.key} className={f.key === 'description' ? 'sm:col-span-2' : ''}>
                      <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                        {f.label}
                      </label>
                      <input
                        type={f.type}
                        placeholder={f.placeholder}
                        value={(billingForm as any)[f.key]}
                        onChange={e => setBillingForm(p => ({ ...p, [f.key]: e.target.value }))}
                        className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-500/20"
                      />
                    </div>
                  ))}
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                      Case
                    </label>
                    <select
                      value={billingForm.vaultId}
                      onChange={e => setBillingForm(p => ({ ...p, vaultId: e.target.value }))}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-600 bg-white"
                    >
                      <option value="">Select case...</option>
                      {vaults.map((v: any) => (
                        <option key={v.vault_id} value={v.vault_id}>
                          {v.vault_id} — {v.citizen_id?.name || 'Client'}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                {billingForm.hours && billingForm.rate && (
                  <p className="mt-3 text-sm text-gray-600 bg-gray-50 px-4 py-2 rounded-lg">
                    Total: <span className="font-black text-green-600">
                      LKR {(parseFloat(billingForm.hours || '0') * parseFloat(billingForm.rate || '0')).toLocaleString()}
                    </span>
                  </p>
                )}
                <button onClick={addBillingEntry}
                  className="mt-4 flex items-center gap-2 px-6 py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-lg text-sm transition-colors">
                  <Icon d={P.plus} className="w-4 h-4" />
                  Add Entry
                </button>
              </div>

              {/* Billing table */}
              {billingEntries.length > 0 && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                  <div className="px-5 py-4 border-b border-gray-100">
                    <h2 className="font-bold text-gray-900">Billing History</h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-blue-50">
                        <tr>
                          {['Date', 'Case', 'Description', 'Hours', 'Rate', 'Total', 'Status', ''].map(h => (
                            <th key={h} className="text-left px-5 py-3 text-xs font-bold text-gray-600 uppercase tracking-wider whitespace-nowrap">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {billingEntries.map((e: any) => (
                          <tr key={e.id} className="hover:bg-blue-50/50 transition-colors">
                            <td className="px-5 py-3.5 text-xs text-gray-500 whitespace-nowrap">{e.date}</td>
                            <td className="px-5 py-3.5 font-mono text-xs font-bold text-blue-700">{e.vaultId}</td>
                            <td className="px-5 py-3.5 text-sm text-gray-700">{e.description}</td>
                            <td className="px-5 py-3.5 text-sm text-gray-700">{e.hours}h</td>
                            <td className="px-5 py-3.5 text-sm text-gray-500">
                              LKR {parseFloat(e.rate).toLocaleString()}
                            </td>
                            <td className="px-5 py-3.5 font-black text-sm text-green-600">
                              LKR {e.total.toLocaleString()}
                            </td>
                            <td className="px-5 py-3.5">
                              <span className="text-xs px-2.5 py-1 bg-amber-100 text-amber-700 font-bold rounded-full">
                                {e.status}
                              </span>
                            </td>
                            <td className="px-5 py-3.5">
                              <button
                                onClick={() => removeBillingEntry(e.id)}
                                className="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors"
                                title="Remove entry"
                              >
                                <Icon d={P.trash} className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ═══ PROFILE ════════════════════════════════════════════════ */}
          {tab === 'profile' && (
            <div className="max-w-2xl mx-auto space-y-5">
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                {/* Avatar + name */}
                <div className="flex items-center gap-5 mb-6 pb-6 border-b border-gray-100">
                  <div className="w-16 h-16 bg-blue-700 rounded-xl flex items-center justify-center text-white font-black text-2xl shadow-lg shadow-blue-200">
                    {user?.name?.charAt(0)?.toUpperCase() || 'L'}
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-gray-900">{user?.name}</h2>
                    <p className="text-gray-500 text-sm">{user?.specialization || 'Attorney at Law'}</p>
                    {user?.rating && (
                      <p className="text-amber-500 text-sm font-bold mt-0.5">⭐ {user.rating.toFixed(1)} / 5.0</p>
                    )}
                  </div>
                </div>

                {profileMsg.text && (
                  <div className={`mb-5 px-4 py-3 rounded-lg text-sm font-semibold border
                    ${profileMsg.type === 'success'
                      ? 'bg-green-50 text-green-700 border-green-200'
                      : 'bg-red-50 text-red-700 border-red-200'}`}>
                    {profileMsg.text}
                  </div>
                )}

                <h3 className="font-bold text-gray-900 mb-4">Profile Details</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {/* Read-only: Full Name */}
                  {[
                    { key: 'name',         label: 'Full Name' },
                    { key: 'email',        label: 'Email Address' },
                    { key: 'barCouncilId', label: 'Bar Council ID' },
                  ].map(f => (
                    <div key={f.key}>
                      <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider flex items-center gap-1.5">
                        {f.label}
                        <span className="text-[10px] font-semibold bg-gray-100 text-gray-400 px-1.5 py-0.5 rounded-full normal-case tracking-normal">locked</span>
                      </label>
                      <div className="w-full px-3 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-600 select-none">
                        {(profileForm as any)[f.key] || <span className="text-gray-300 italic">—</span>}
                      </div>
                    </div>
                  ))}

                  {/* Editable: Phone & Specialization */}
                  {[
                    { key: 'phone',          label: 'Phone Number',  type: 'tel' },
                    { key: 'specialization', label: 'Specialization', type: 'text' },
                  ].map(f => (
                    <div key={f.key}>
                      <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">
                        {f.label}
                      </label>
                      <input
                        type={f.type}
                        value={(profileForm as any)[f.key]}
                        onChange={e => setProfileForm(prev => ({ ...prev, [f.key]: e.target.value }))}
                        className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-500/20"
                      />
                    </div>
                  ))}
                </div>

                <div className="mt-5 pt-5 border-t border-gray-100 flex items-center justify-between">
                  <div className="text-xs text-gray-500 space-y-1">
                    <p>Cases handled: <span className="font-bold text-gray-800">{user?.casesHandled ?? vaults.length}</span></p>
                  </div>
                  <button
                    onClick={submitProfile}
                    disabled={profileLoading}
                    className="flex items-center gap-2 px-6 py-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-60 text-white font-bold rounded-lg text-sm transition-colors"
                  >
                    {profileLoading && (
                      <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    )}
                    Save Changes
                  </button>
                </div>
              </div>
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
