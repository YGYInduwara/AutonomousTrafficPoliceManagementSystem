'use client';

import { use } from 'react';
import { useState, useEffect, useCallback } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';

type Tab = 'overview' | 'fines' | 'court' | 'lawyer' | 'documents' | 'payments' | 'profile';

const PAYMENT_METHODS = ['card', 'bank_transfer', 'online', 'cash', 'wallet'] as const;

/* ─── Icon helper ───────────────────────────────────────────────────────── */
function Icon({ d, className = 'w-5 h-5' }: { d: string; className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} />
    </svg>
  );
}

const P = {
  home:     'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
  doc:      'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2',
  cal:      'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
  users:    'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z',
  folder:   'M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z',
  card:     'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z',
  user:     'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z',
  logout:   'M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1',
  menu:     'M4 6h16M4 12h16M4 18h16',
  search:   'M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z',
  refresh:  'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15',
  chat:     'M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z',
  ai:       'M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z',
  warn:     'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z',
  x:        'M6 18L18 6M6 6l12 12',
  shield:   'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z',
};

/* ─── Nav groups ────────────────────────────────────────────────────────── */
const NAV_GROUPS: { label: string; items: { id: Tab; label: string; icon: string }[] }[] = [
  {
    label: 'MY ACCOUNT',
    items: [
      { id: 'overview',  label: 'Overview',      icon: P.home },
      { id: 'fines',     label: 'My Fines',       icon: P.doc },
    ],
  },
  {
    label: 'LEGAL',
    items: [
      { id: 'court',  label: 'Court Hearing', icon: P.cal },
      { id: 'lawyer', label: 'My Lawyer',     icon: P.users },
    ],
  },
  {
    label: 'CASE FILES',
    items: [
      { id: 'documents', label: 'Documents', icon: P.folder },
      { id: 'payments',  label: 'Payments',  icon: P.card },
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
export default function CitizenDashboard({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get('tab') as Tab) ?? 'overview';
  const [tab, setTab]               = useState<Tab>(initialTab);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser]             = useState<any>(null);
  const [token, setToken]           = useState('');
  const [clock, setClock]           = useState('');

  /* Vaults & fines */
  const [vaults, setVaults]                 = useState<any[]>([]);
  const [vaultsLoading, setVaultsLoading]   = useState(false);

  /* Court */
  const [courtSlots, setCourtSlots]         = useState<any[]>([]);
  const [courtLoading, setCourtLoading]     = useState(false);
  const [mySchedules, setMySchedules]       = useState<any[]>([]);
  const [bookingVaultId, setBookingVaultId] = useState('');
  const [bookingSlotId, setBookingSlotId]   = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingMsg, setBookingMsg]         = useState({ type: '', text: '' });

  /* Lawyer */
  const [lawyers, setLawyers]                         = useState<any[]>([]);
  const [lawyersLoading, setLawyersLoading]           = useState(false);
  const [selectedLawyerId, setSelectedLawyerId]       = useState('');
  const [lawyerVaultId, setLawyerVaultId]             = useState('');
  const [lawyerBookingLoading, setLawyerBookingLoading] = useState(false);
  const [lawyerMsg, setLawyerMsg]                     = useState({ type: '', text: '' });
  const [aiBudget, setAiBudget]                       = useState('');
  const [aiVaultId, setAiVaultId]                     = useState('');
  const [aiLoading, setAiLoading]                     = useState(false);
  const [aiResults, setAiResults]                     = useState<any[]>([]);
  const [aiError, setAiError]                         = useState('');

  /* Per-vault inline panels */
  const [activePanel, setActivePanel]         = useState<{ vaultId: string; type: 'book' | 'ai' } | null>(null);
  const [panelLawyerId, setPanelLawyerId]     = useState('');
  const [panelBudget, setPanelBudget]         = useState('');
  const [panelBookingLoading, setPanelBookingLoading] = useState(false);
  const [panelBookingMsg, setPanelBookingMsg] = useState({ type: '', text: '' });
  const [panelAiLoading, setPanelAiLoading]   = useState(false);
  const [panelAiResults, setPanelAiResults]   = useState<any[]>([]);
  const [panelAiError, setPanelAiError]       = useState('');

  /* Payments */
  const [payVaultId, setPayVaultId]   = useState('');
  const [payMethod, setPayMethod]     = useState<typeof PAYMENT_METHODS[number]>('card');
  const [payLoading, setPayLoading]   = useState(false);
  const [payMsg, setPayMsg]           = useState({ type: '', text: '' });

  /* Profile */
  const [profileForm, setProfileForm]       = useState({ name: '', email: '', phone: '', nic: '' });

  /* Password reset (OTP flow) */
  type PwStep = 'idle' | 'form' | 'otp' | 'done';
  const [pwStep,          setPwStep]          = useState<PwStep>('idle');
  const [pwNewPass,       setPwNewPass]       = useState('');
  const [pwConfirmPass,   setPwConfirmPass]   = useState('');
  const [pwOtp,           setPwOtp]           = useState('');
  const [pwEmailHint,     setPwEmailHint]     = useState('');
  const [pwBusy,          setPwBusy]          = useState(false);
  const [pwMsg,           setPwMsg]           = useState('');
  const [pwErr,           setPwErr]           = useState('');

  const resetPwFlow = () => {
    setPwStep('idle'); setPwNewPass(''); setPwConfirmPass('');
    setPwOtp(''); setPwEmailHint(''); setPwMsg(''); setPwErr('');
  };

  const validatePw = (pw: string): string | null => {
    if (!pw) return 'Password is required.';
    if (pw.length < 8) return 'Password must be at least 8 characters.';
    if (pw.length > 128) return 'Password must not exceed 128 characters.';
    if (!/[A-Z]/.test(pw)) return 'Must contain at least one uppercase letter.';
    if (!/[a-z]/.test(pw)) return 'Must contain at least one lowercase letter.';
    if (!/[0-9]/.test(pw)) return 'Must contain at least one number.';
    if (!/[^A-Za-z0-9]/.test(pw)) return 'Must contain at least one special character (e.g. @, #, !).';
    return null;
  };

  const sendPwOtp = async () => {
    if (!pwNewPass || !pwConfirmPass) { setPwErr('Please enter and confirm your new password.'); return; }
    const pwCheck = validatePw(pwNewPass);
    if (pwCheck) { setPwErr(pwCheck); return; }
    if (pwNewPass !== pwConfirmPass)   { setPwErr('Passwords do not match.'); return; }
    setPwErr(''); setPwBusy(true);
    try {
      const res = await fetch('/api/auth/reset-password-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'send' }),
      });
      const d = await res.json();
      if (!d.success) { setPwErr(d.message || 'Failed to send OTP.'); return; }
      setPwEmailHint(d.email_hint || '');
      setPwMsg(d.message);
      setPwStep('otp');
    } catch { setPwErr('Network error. Please try again.'); }
    finally { setPwBusy(false); }
  };

  const verifyPwOtp = async () => {
    if (!/^\d{6}$/.test(pwOtp.trim())) { setPwErr('OTP must be exactly 6 digits.'); return; }
    setPwErr(''); setPwBusy(true);
    try {
      const res = await fetch('/api/auth/reset-password-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'verify', otp: pwOtp.trim(), newPassword: pwNewPass }),
      });
      const d = await res.json();
      if (!d.success) { setPwErr(d.message || 'Invalid OTP.'); return; }
      setPwMsg('Password updated successfully!');
      setPwStep('done');
    } catch { setPwErr('Network error. Please try again.'); }
    finally { setPwBusy(false); }
  };

  /* Search */
  const [vaultSearch, setVaultSearch]       = useState('');
  const [searchFocused, setSearchFocused]   = useState(false);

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
    const t = localStorage.getItem('citizen_token') || localStorage.getItem('token') || '';
    const userData = localStorage.getItem('user') || localStorage.getItem('citizen_user');
    if (!t || !userData) { router.push(`/${locale}/login`); return; }
    try {
      const u = JSON.parse(userData);
      if (u.role !== 'user') { router.push(`/${locale}/login`); return; }
      setUser(u);
      setToken(t);
      setProfileForm({ name: u.name || '', email: u.email || '', phone: u.phone || '', nic: u.nic || '' });
    } catch { router.push(`/${locale}/login`); }
  }, [router, locale]);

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

  const fetchCourtSlots = useCallback(async () => {
    if (!token) return;
    setCourtLoading(true);
    try {
      const [slotsRes, myRes] = await Promise.all([
        fetch('/api/court/availability?available_only=true', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/court/schedules/my', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      const slotsData = await slotsRes.json();
      const myData = await myRes.json();
      if (slotsData.success) setCourtSlots(slotsData.data || []);
      if (myData.success) setMySchedules(myData.data || myData.schedules || []);
    } catch { /* silent */ } finally { setCourtLoading(false); }
  }, [token]);

  const fetchLawyers = useCallback(async () => {
    if (!token) return;
    setLawyersLoading(true);
    try {
      const res = await fetch('/api/lawyers?limit=50', { headers: { Authorization: `Bearer ${token}` } });
      const d = await res.json();
      setLawyers(d.data || d.lawyers || []);
    } catch { /* silent */ } finally { setLawyersLoading(false); }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    if (['overview', 'fines', 'documents', 'payments'].includes(tab)) fetchVaults();
    if (tab === 'court') fetchCourtSlots();
    if (tab === 'lawyer') { fetchVaults(); fetchLawyers(); }
    if (tab === 'profile') {
      // Fetch fresh profile from DB so email + phone are always current
      fetch('/api/user/profile', { headers: { Authorization: `Bearer ${token}` } })
        .then(r => r.json())
        .then(d => {
          if (d.success && d.user) {
            setUser(d.user);
            setProfileForm({ name: d.user.name || '', email: d.user.email || '', phone: d.user.phone || '', nic: d.user.nic || '' });
            localStorage.setItem('user', JSON.stringify(d.user));
          }
        })
        .catch(() => {});
    }
  }, [tab, token, fetchVaults, fetchCourtSlots, fetchLawyers]);

  /* Actions */
  const handleLogout = () => {
    ['citizen_token', 'citizen_nic', 'current_vault_id', 'token', 'user', 'citizen_user'].forEach(k =>
      localStorage.removeItem(k));
    router.push(`/${locale}/login`);
  };

  const bookCourt = async () => {
    if (!bookingVaultId || !bookingSlotId) { setBookingMsg({ type: 'error', text: 'Select a case and a time slot.' }); return; }
    setBookingLoading(true);
    setBookingMsg({ type: '', text: '' });
    try {
      const res = await fetch('/api/court/schedules/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ vault_id: bookingVaultId, availability_id: bookingSlotId }),
      });
      const d = await res.json();
      if (d.success) {
        setBookingMsg({ type: 'success', text: 'Court hearing booked successfully!' });
        setBookingVaultId(''); setBookingSlotId('');
        fetchCourtSlots();
      } else { setBookingMsg({ type: 'error', text: d.message || 'Booking failed.' }); }
    } catch { setBookingMsg({ type: 'error', text: 'Network error.' }); }
    finally { setBookingLoading(false); }
  };

  const bookLawyer = async () => {
    if (!lawyerVaultId || !selectedLawyerId) { setLawyerMsg({ type: 'error', text: 'Select a case and a lawyer.' }); return; }
    setLawyerBookingLoading(true);
    setLawyerMsg({ type: '', text: '' });
    try {
      const res = await fetch(`/api/vaults/${lawyerVaultId}/lawyer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ lawyer_id: selectedLawyerId }),
      });
      const d = await res.json();
      if (d.success) {
        setLawyerMsg({ type: 'success', text: 'Lawyer booked! Redirecting to chat...' });
        setTimeout(() => router.push(`/${locale}/citizen/chat/${lawyerVaultId}`), 1500);
      } else { setLawyerMsg({ type: 'error', text: d.message || 'Failed to book lawyer.' }); }
    } catch { setLawyerMsg({ type: 'error', text: 'Network error.' }); }
    finally { setLawyerBookingLoading(false); }
  };

  const getAiRecommendations = async () => {
    const vault = vaults.find(v => v.vault_id === aiVaultId);
    if (!vault || !aiBudget) { setAiError('Select a case and enter a budget.'); return; }
    const budgetNum = Number(aiBudget);
    if (!budgetNum || budgetNum <= 0) { setAiError('Enter a valid budget.'); return; }
    setAiLoading(true); setAiError(''); setAiResults([]);
    try {
      const res = await fetch('/api/ai/recommend-lawyer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ violation_name: vault.fine_id?.violation_name, fine_amount: vault.fine_id?.fine_amount, budget: budgetNum }),
      });
      const d = await res.json();
      if (d.success) setAiResults(d.recommendations || []);
      else setAiError(d.message || 'No recommendations found.');
    } catch { setAiError('AI service unavailable.'); }
    finally { setAiLoading(false); }
  };

  const togglePanel = (vaultId: string, type: 'book' | 'ai') => {
    if (activePanel?.vaultId === vaultId && activePanel.type === type) {
      setActivePanel(null);
    } else {
      setActivePanel({ vaultId, type });
      setPanelLawyerId(''); setPanelBudget('');
      setPanelBookingMsg({ type: '', text: '' });
      setPanelAiResults([]); setPanelAiError('');
      if (type === 'book' && lawyers.length === 0) fetchLawyers();
    }
  };

  const bookLawyerInline = async (vault: any) => {
    if (!panelLawyerId) { setPanelBookingMsg({ type: 'error', text: 'Select a lawyer.' }); return; }
    setPanelBookingLoading(true);
    setPanelBookingMsg({ type: '', text: '' });
    try {
      const res = await fetch(`/api/vaults/${vault.vault_id}/lawyer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ lawyer_id: panelLawyerId }),
      });
      const d = await res.json();
      if (d.success) {
        setPanelBookingMsg({ type: 'success', text: 'Lawyer booked! Redirecting to chat...' });
        fetchVaults();
        setTimeout(() => router.push(`/${locale}/citizen/chat/${vault.vault_id}`), 1500);
      } else { setPanelBookingMsg({ type: 'error', text: d.message || 'Failed to book lawyer.' }); }
    } catch { setPanelBookingMsg({ type: 'error', text: 'Network error.' }); }
    finally { setPanelBookingLoading(false); }
  };

  const getAiInline = async (vault: any) => {
    const budgetNum = Number(panelBudget);
    if (!budgetNum || budgetNum <= 0) { setPanelAiError('Enter a valid budget (LKR/hr).'); return; }
    setPanelAiLoading(true); setPanelAiError(''); setPanelAiResults([]);
    try {
      const res = await fetch('/api/ai/recommend-lawyer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ violation_name: vault.fine_id?.violation_name, fine_amount: vault.fine_id?.fine_amount, budget: budgetNum }),
      });
      const d = await res.json();
      if (d.success) setPanelAiResults(d.recommendations || []);
      else setPanelAiError(d.message || 'No recommendations found.');
    } catch { setPanelAiError('AI service unavailable.'); }
    finally { setPanelAiLoading(false); }
  };

  const payFine = async () => {
    const vault = vaults.find(v => v.vault_id === payVaultId);
    if (!vault) { setPayMsg({ type: 'error', text: 'Select a case.' }); return; }
    setPayLoading(true); setPayMsg({ type: '', text: '' });
    try {
      const res = await fetch('/api/payments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          vault_id: vault.vault_id,
          fine_id: vault.fine_id?._id,
          amount: vault.fine_id?.fine_amount,
          payment_method: payMethod,
        }),
      });
      const d = await res.json();
      if (d.success) {
        setPayMsg({ type: 'success', text: 'Payment submitted successfully!' });
        setPayVaultId(''); fetchVaults();
      } else { setPayMsg({ type: 'error', text: d.message || 'Payment failed.' }); }
    } catch { setPayMsg({ type: 'error', text: 'Network error.' }); }
    finally { setPayLoading(false); }
  };


  /* Helpers */
  const vaultStatusCfg = (s: string) => {
    const m: Record<string, { cls: string; dot: string }> = {
      open:               { cls: 'bg-blue-100 text-blue-800',   dot: 'bg-blue-500' },
      under_review:       { cls: 'bg-amber-100 text-amber-800', dot: 'bg-amber-500' },
      escalated_to_court: { cls: 'bg-purple-100 text-purple-800', dot: 'bg-purple-500' },
      closed:             { cls: 'bg-gray-100 text-gray-500',   dot: 'bg-gray-400' },
      archived:           { cls: 'bg-gray-100 text-gray-400',   dot: 'bg-gray-300' },
    };
    return m[s] || { cls: 'bg-gray-100 text-gray-600', dot: 'bg-gray-400' };
  };

  function VaultBadge({ status }: { status: string }) {
    const { cls, dot } = vaultStatusCfg(status);
    return (
      <span className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${cls}`}>
        <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
        {status?.replace(/_/g, ' ') || '—'}
      </span>
    );
  }

  const fineStatusColor = (s: string) => {
    if (s === 'paid')                   return 'bg-green-100 text-green-700';
    if (s === 'pending' || s === 'issued') return 'bg-amber-100 text-amber-700';
    if (s === 'disputed')               return 'bg-red-100 text-red-700';
    return 'bg-gray-100 text-gray-600';
  };

  const hasLawyer     = (v: any) => (v.allowed_users?.length || 0) > 2;
  const unpaidVaults  = vaults.filter(v => v.fine_id?.status !== 'paid' && !['closed', 'archived'].includes(v.status));
  const filteredVaults = vaultSearch.trim()
    ? vaults.filter(v =>
        v.vault_id?.toLowerCase().includes(vaultSearch.toLowerCase()) ||
        v.fine_id?.violation_name?.toLowerCase().includes(vaultSearch.toLowerCase()))
    : vaults;

  const tabLabel = NAV_GROUPS.flatMap(g => g.items).find(i => i.id === tab)?.label || 'Dashboard';

  const Spinner = () => (
    <div className="flex justify-center py-14">
      <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  const Alert = ({ type, text }: { type: string; text: string }) => (
    <div className={`px-4 py-3 rounded-lg text-sm font-semibold border
      ${type === 'success' ? 'bg-green-50 text-green-700 border-green-200' : 'bg-red-50 text-red-700 border-red-200'}`}>
      {text}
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
              <img src="/logo.png" alt="ATPMS" className="w-7 h-7 object-contain"
                onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
            </div>
            <div>
              <p className="text-white font-black text-base leading-none tracking-tight">ATPMS</p>
              <p className="text-blue-300 text-[11px] mt-0.5 font-medium">Citizen Portal</p>
            </div>
          </div>
        </div>

        {/* User card */}
        <div className="px-4 py-4 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center gap-3 p-3 bg-blue-900 rounded-xl">
            <div className="w-10 h-10 bg-blue-700 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
              {user?.name?.charAt(0)?.toUpperCase() || 'C'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-white text-sm font-semibold truncate">{user?.name || 'Citizen'}</p>
              <p className="text-blue-300 text-[11px] truncate">{user?.nic || 'Citizen Account'}</p>
            </div>
            <span className="w-2.5 h-2.5 bg-green-400 rounded-full flex-shrink-0 ring-2 ring-blue-950" />
          </div>
          <p className="text-center text-blue-300/60 text-xs font-mono mt-2.5 tabular-nums">{clock}</p>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-5">
          {NAV_GROUPS.map(group => (
            <div key={group.label}>
              <p className="text-blue-300/70 text-[10px] font-bold uppercase tracking-widest px-2 mb-1.5 select-none">
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map(item => {
                  const active = tab === item.id;
                  const badge = item.id === 'fines' ? unpaidVaults.length : 0;
                  return (
                    <button
                      key={item.id}
                      onClick={() => { setTab(item.id); setSidebarOpen(false); }}
                      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-left transition-all duration-150
                        ${active
                          ? 'bg-blue-700 text-white shadow-sm'
                          : 'text-blue-200 hover:bg-blue-900 hover:text-white'}`}
                    >
                      <Icon d={item.icon} className="w-4 h-4 flex-shrink-0" />
                      <span className="font-medium flex-1">{item.label}</span>
                      {badge > 0 && (
                        <span className={`text-[10px] font-bold min-w-[18px] h-[18px] flex items-center justify-center px-1 rounded-full
                          ${active ? 'bg-white/20 text-white' : 'bg-red-500 text-white'}`}>
                          {badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}

          {/* Safety Hub — standalone link */}
          <div>
            <p className="text-blue-300/70 text-[10px] font-bold uppercase tracking-widest px-2 mb-1.5 select-none">
              SAFETY
            </p>
            <div className="space-y-0.5">
              <Link
                href={`/${locale}/citizen/safety`}
                onClick={() => setSidebarOpen(false)}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-left transition-all duration-150 text-blue-200 hover:bg-blue-900 hover:text-white"
              >
                <Icon d={P.shield} className="w-4 h-4 flex-shrink-0" />
                <span className="font-medium flex-1">Safety Hub</span>
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-500 text-white">SOS</span>
              </Link>
            </div>
          </div>
        </nav>

        {/* Footer */}
        <div className="px-3 pb-4 pt-3 border-t border-white/10 flex-shrink-0">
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
              <p className="text-xs text-gray-400 hidden sm:block">ATPMS · Citizen Portal</p>
            </div>
          </div>
          {unpaidVaults.length > 0 && (
            <span className="flex items-center gap-1.5 px-3 py-1.5 bg-red-50 border border-red-200 rounded-full text-xs font-bold text-red-700 cursor-pointer"
              onClick={() => setTab('fines')}>
              <span className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse" />
              {unpaidVaults.length} unpaid fine{unpaidVaults.length > 1 ? 's' : ''}
            </span>
          )}
        </header>

        <div className="flex-1 p-4 sm:p-6">

          {/* ═══ OVERVIEW ═══════════════════════════════════════════════ */}
          {tab === 'overview' && (
            <div className="space-y-6">
              {/* KPI cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  { label: 'Total Cases',  value: vaults.length,        sub: 'All time',        icon: P.doc },
                  { label: 'Unpaid Fines', value: unpaidVaults.length,  sub: 'Requires action', icon: P.warn },
                  { label: 'With Lawyer',  value: vaults.filter(hasLawyer).length, sub: 'Represented', icon: P.users },
                  { label: 'Total Fines',  value: `LKR ${vaults.reduce((s, v) => s + (v.fine_id?.fine_amount || 0), 0).toLocaleString()}`, sub: 'Cumulative', icon: P.card },
                ].map((s, i) => (
                  <div key={i} className="bg-white rounded-xl border border-gray-200 shadow-sm border-l-4 border-l-blue-600 p-5">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-gray-500 text-xs font-semibold uppercase tracking-wider">{s.label}</p>
                        <p className="text-2xl font-black mt-1 text-gray-900">{vaultsLoading ? '—' : s.value}</p>
                        <p className="text-gray-400 text-xs mt-1">{s.sub}</p>
                      </div>
                      <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center flex-shrink-0">
                        <Icon d={s.icon} className="w-5 h-5 text-blue-600" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Case search + cards */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-visible">
                <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                  <h2 className="font-bold text-gray-900">My Cases</h2>
                  <button onClick={() => setTab('fines')} className="text-xs font-semibold text-blue-700 hover:text-blue-800">View all →</button>
                </div>

                {/* Search */}
                <div className="px-5 py-3 border-b border-gray-50 relative">
                  <div className="relative">
                    <Icon d={P.search} className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                      type="text"
                      placeholder="Search by vault ID or violation..."
                      value={vaultSearch}
                      onChange={e => setVaultSearch(e.target.value)}
                      onFocus={() => setSearchFocused(true)}
                      onBlur={() => setTimeout(() => setSearchFocused(false), 150)}
                      className="w-full pl-9 pr-8 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-500/20 bg-gray-50"
                    />
                    {vaultSearch && (
                      <button onClick={() => setVaultSearch('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                        <Icon d={P.x} className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {searchFocused && vaultSearch && filteredVaults.length > 0 && (
                    <div className="absolute left-5 right-5 top-full mt-1 bg-white border border-gray-200 rounded-xl shadow-lg z-20 max-h-48 overflow-y-auto">
                      {filteredVaults.slice(0, 6).map((v: any) => (
                        <button key={v._id} onMouseDown={() => setVaultSearch(v.vault_id)}
                          className="w-full px-4 py-2.5 flex items-center justify-between hover:bg-blue-50 text-left border-b border-gray-50 last:border-0">
                          <span className="font-mono text-sm font-bold text-gray-900">{v.vault_id}</span>
                          <span className="text-xs text-gray-500 truncate ml-2">{v.fine_id?.violation_name || '—'}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Vault cards */}
                {vaultsLoading ? <Spinner />
                : filteredVaults.length === 0 ? (
                  <p className="text-center py-10 text-gray-400 text-sm">
                    {vaultSearch ? 'No cases match your search.' : 'No cases found.'}
                  </p>
                ) : (
                  <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {filteredVaults.slice(0, 6).map((v: any) => (
                      <div key={v._id}
                        className="border border-gray-100 rounded-xl p-4 hover:border-blue-200 hover:shadow-sm transition-all bg-gray-50/50">
                        <div className="flex items-start justify-between mb-2">
                          <span className="font-mono text-sm font-black text-gray-900">{v.vault_id}</span>
                          <VaultBadge status={v.status} />
                        </div>
                        <p className="text-sm font-semibold text-gray-800 mb-1">{v.fine_id?.violation_name || '—'}</p>
                        <div className="flex items-center justify-between mt-2">
                          <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${fineStatusColor(v.fine_id?.status)}`}>
                            {v.fine_id?.status || '—'}
                          </span>
                          <span className="text-sm font-black text-red-600">LKR {(v.fine_id?.fine_amount || 0).toLocaleString()}</span>
                        </div>
                        <div className="mt-3 flex gap-1.5 flex-wrap">
                          {hasLawyer(v) ? (
                            <Link href={`/${locale}/citizen/chat/${v.vault_id}`}
                              className="text-xs px-2.5 py-1 bg-blue-700 hover:bg-blue-800 text-white rounded-lg font-bold transition-colors">
                              Chat
                            </Link>
                          ) : (
                            <button onClick={() => setTab('fines')}
                              className="text-xs px-2.5 py-1 bg-blue-100 hover:bg-blue-200 text-blue-700 rounded-lg font-bold transition-colors">
                              Book Lawyer
                            </button>
                          )}
                          <Link href={`/${locale}/citizen/evidence/${v.vault_id}`}
                            className="text-xs px-2.5 py-1 bg-gray-200 hover:bg-gray-300 text-gray-600 rounded-lg font-bold transition-colors">
                            Evidence
                          </Link>
                          <Link href={`/${locale}/citizen/vault/${v.vault_id}`}
                            className="text-xs px-2.5 py-1 bg-gray-200 hover:bg-gray-300 text-gray-600 rounded-lg font-bold transition-colors">
                            Details
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                {filteredVaults.length > 6 && (
                  <div className="px-5 py-3 border-t border-gray-50 text-center">
                    <button onClick={() => setTab('fines')} className="text-sm font-semibold text-blue-700 hover:underline">
                      View all {filteredVaults.length} cases →
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══ MY FINES ═══════════════════════════════════════════════ */}
          {tab === 'fines' && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                  <h2 className="font-bold text-gray-900">My Fines & Cases ({vaults.length})</h2>
                  <button onClick={fetchVaults}
                    className="flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:text-blue-800">
                    <Icon d={P.refresh} className="w-3.5 h-3.5" />
                    Refresh
                  </button>
                </div>
                {vaultsLoading ? <Spinner />
                : vaults.length === 0 ? (
                  <p className="text-center py-12 text-gray-400 text-sm">No fines on record.</p>
                ) : (
                  <div className="p-4 space-y-4">
                    {vaults.map((v: any, idx: number) => {
                      const fineStatus  = v.fine_id?.status || '';
                      const isPaid      = fineStatus === 'paid';
                      const isIssued    = fineStatus === 'issued' || fineStatus === 'pending';
                      const isAppealed  = fineStatus === 'appealed';
                      const accentColor = isPaid ? 'border-l-green-400' : isAppealed ? 'border-l-blue-400' : 'border-l-red-400';
                      const headerBg    = isPaid ? 'bg-green-50' : isAppealed ? 'bg-blue-50' : 'bg-red-50';
                      return (
                      <div key={v._id}
                        className={`relative bg-white rounded-2xl shadow-sm border border-gray-200 border-l-4 ${accentColor} overflow-hidden transition-shadow hover:shadow-md`}>

                        {/* ── Card header ────────────────────────────────── */}
                        <div className={`${headerBg} px-5 py-3 flex items-center justify-between gap-3 flex-wrap`}>
                          <div className="flex items-center gap-3 min-w-0">
                            {/* Fine number badge */}
                            <span className="shrink-0 w-7 h-7 rounded-full bg-white border border-gray-200 text-gray-600 text-xs font-black flex items-center justify-center shadow-sm">
                              {idx + 1}
                            </span>
                            <div className="min-w-0">
                              <p className="font-mono text-sm font-black text-gray-900 truncate">{v.vault_id}</p>
                              <p className="text-xs text-gray-500 truncate">
                                {v.fine_id?.recorded_at
                                  ? new Date(v.fine_id.recorded_at).toLocaleDateString('en-LK', { year: 'numeric', month: 'short', day: 'numeric' })
                                  : 'Date unknown'}
                                {v.fine_id?.vehicle_number && ` · ${v.fine_id.vehicle_number}`}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <VaultBadge status={v.status} />
                            <span className={`text-xs px-2.5 py-1 rounded-full font-bold ${fineStatusColor(fineStatus)}`}>
                              {fineStatus || '—'}
                            </span>
                          </div>
                        </div>

                        {/* ── Card body ──────────────────────────────────── */}
                        <div className="px-5 py-4">
                          {/* Violation name + amount */}
                          <div className="flex items-start justify-between gap-4 mb-3">
                            <div className="min-w-0">
                              <p className="text-base font-bold text-gray-900 leading-snug">
                                {v.fine_id?.violation_name || 'Traffic Violation'}
                              </p>
                              {v.fine_id?.location_address && (
                                <p className="text-xs text-gray-400 mt-0.5 truncate">
                                  {v.fine_id.location_address}
                                </p>
                              )}
                            </div>
                            <div className="text-right shrink-0">
                              <p className={`text-xl font-black ${isPaid ? 'text-green-600' : 'text-red-600'}`}>
                                LKR {(v.fine_id?.fine_amount || 0).toLocaleString()}
                              </p>
                              {isPaid && v.fine_id?.paid_at && (
                                <p className="text-xs text-green-600 mt-0.5">
                                  Paid {new Date(v.fine_id.paid_at).toLocaleDateString('en-LK', { month: 'short', day: 'numeric', year: 'numeric' })}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Divider */}
                          <div className="border-t border-gray-100 mb-3" />

                          {/* Action buttons */}
                          <div className="flex items-center gap-2 flex-wrap">
                            {hasLawyer(v) ? (
                              <Link href={`/citizen/chat/${v.vault_id}`}
                                className="text-xs px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white rounded-lg font-bold transition-colors">
                                Chat
                              </Link>
                            ) : (
                              <button onClick={() => togglePanel(v.vault_id, 'book')}
                                className={`text-xs px-3 py-1.5 rounded-lg font-bold transition-colors
                                  ${activePanel?.vaultId === v.vault_id && activePanel.type === 'book'
                                    ? 'bg-blue-700 text-white'
                                    : 'bg-blue-100 text-blue-700 hover:bg-blue-200'}`}>
                                Book Lawyer
                              </button>
                            )}
                            <button onClick={() => togglePanel(v.vault_id, 'ai')}
                              className={`text-xs px-3 py-1.5 rounded-lg font-bold transition-colors
                                ${activePanel?.vaultId === v.vault_id && activePanel.type === 'ai'
                                  ? 'bg-blue-950 text-white'
                                  : 'bg-blue-50 text-blue-700 hover:bg-blue-100'}`}>
                              AI Match
                            </button>
                            <Link href={`/citizen/evidence/${v.vault_id}`}
                              className="text-xs px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-lg font-bold transition-colors">
                              Evidence
                            </Link>
                            <Link href={`/citizen/vault/${v.vault_id}`}
                              className="text-xs px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-600 rounded-lg font-bold transition-colors">
                              Details
                            </Link>
                          </div>
                        </div>

                        {/* Book Lawyer inline */}
                        {activePanel?.vaultId === v.vault_id && activePanel.type === 'book' && (
                          <div className="px-5 pb-4">
                          <div className="p-4 bg-blue-50 rounded-xl border border-blue-100">
                            <p className="text-xs font-bold text-gray-900 mb-2">Book a Lawyer — {v.vault_id}</p>
                            {panelBookingMsg.text && (
                              <div className={`mb-2 px-3 py-2 rounded-lg text-xs font-semibold
                                ${panelBookingMsg.type === 'success' ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                                {panelBookingMsg.text}
                              </div>
                            )}
                            <select value={panelLawyerId} onChange={e => setPanelLawyerId(e.target.value)}
                              className="w-full px-3 py-2 border border-blue-200 rounded-lg text-xs focus:outline-none focus:border-blue-600 bg-white mb-2">
                              <option value="">Choose a lawyer...</option>
                              {lawyersLoading ? <option disabled>Loading lawyers...</option>
                              : lawyers.map((l: any) => (
                                <option key={l._id} value={l._id}>
                                  {l.name} — {l.specialization || 'General'}
                                  {l.hourly_rate ? ` — LKR ${l.hourly_rate}/hr` : ''}
                                </option>
                              ))}
                            </select>
                            <div className="flex gap-2">
                              <button onClick={() => bookLawyerInline(v)} disabled={panelBookingLoading || !panelLawyerId}
                                className="px-4 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded-lg disabled:opacity-60 transition-colors">
                                {panelBookingLoading ? 'Booking...' : 'Confirm & Book'}
                              </button>
                              <button onClick={() => setActivePanel(null)}
                                className="px-3 py-1.5 bg-white text-gray-600 text-xs font-semibold rounded-lg border border-gray-200 hover:bg-gray-50">
                                Cancel
                              </button>
                            </div>
                          </div>
                          </div>
                        )}

                        {/* AI Match inline */}
                        {activePanel?.vaultId === v.vault_id && activePanel.type === 'ai' && (
                          <div className="px-5 pb-5">
                            <div className="rounded-2xl overflow-hidden border border-blue-100 shadow-sm">
                              {/* Panel header */}
                              <div className="bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <Icon d={P.ai} className="w-4 h-4 text-white" />
                                  <span className="text-xs font-extrabold text-white tracking-wide">AI LAWYER MATCH</span>
                                </div>
                                <button onClick={() => setActivePanel(null)} className="text-white/70 hover:text-white text-sm font-bold">✕</button>
                              </div>

                              <div className="bg-blue-50 px-4 pt-3 pb-4">
                                {panelAiError && (
                                  <p className="mb-2 text-xs text-red-600 bg-red-50 border border-red-200 px-2 py-1.5 rounded-lg">{panelAiError}</p>
                                )}
                                <div className="flex gap-2 mb-3">
                                  <input type="number" placeholder="Max budget (LKR/hr)" value={panelBudget}
                                    onChange={e => setPanelBudget(e.target.value)}
                                    className="flex-1 px-3 py-2 border border-blue-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-blue-400 bg-white" />
                                  <button onClick={() => getAiInline(v)} disabled={panelAiLoading}
                                    className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded-xl disabled:opacity-60 transition-colors flex items-center gap-1.5">
                                    {panelAiLoading
                                      ? <><div className="w-3 h-3 border border-white/40 border-t-white rounded-full animate-spin" /> Finding…</>
                                      : 'Find'}
                                  </button>
                                </div>

                                {panelAiResults.length > 0 && (
                                  <div className="space-y-2">
                                    {panelAiResults.map((r: any, i: number) => {
                                      const medals   = ['🥇', '🥈', '🥉'];
                                      const score    = Math.round(r.match_score);
                                      const barColor = score >= 75 ? 'bg-green-500' : score >= 50 ? 'bg-yellow-400' : 'bg-red-400';
                                      const initials = r.name?.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase();
                                      return (
                                        <div key={i} className="bg-white rounded-xl p-3 shadow-sm border border-blue-50">
                                          <div className="flex items-center gap-2">
                                            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-black text-xs shrink-0">
                                              {initials}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                              <div className="flex items-center gap-1.5 flex-wrap">
                                                <span>{medals[i] ?? `#${r.rank}`}</span>
                                                <span className="font-extrabold text-xs text-gray-900">{r.name}</span>
                                                <span className={`text-xs px-1.5 py-0.5 rounded-full font-bold ${r.within_budget ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
                                                  {r.within_budget ? '✓' : '↑'}
                                                </span>
                                              </div>
                                              <p className="text-xs text-gray-400 truncate">{r.specialization || 'General'}{r.hourlyRate ? ` · LKR ${r.hourlyRate.toLocaleString()}/hr` : ''}</p>
                                            </div>
                                            <span className={`text-xs font-extrabold shrink-0 ${score >= 75 ? 'text-green-600' : score >= 50 ? 'text-yellow-600' : 'text-red-500'}`}>
                                              {score}%
                                            </span>
                                          </div>
                                          {/* score bar */}
                                          <div className="mt-2 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                                            <div className={`h-full rounded-full ${barColor}`} style={{ width: `${score}%` }} />
                                          </div>
                                        </div>
                                      );
                                    })}
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══ COURT HEARING ══════════════════════════════════════════ */}
          {tab === 'court' && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <h2 className="font-bold text-gray-900 mb-4">Book a Court Hearing</h2>
                {bookingMsg.text && <div className="mb-4"><Alert type={bookingMsg.type} text={bookingMsg.text} /></div>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Select Case</label>
                    <select value={bookingVaultId} onChange={e => setBookingVaultId(e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-600 bg-white">
                      <option value="">Choose a case...</option>
                      {vaults.map((v: any) => (
                        <option key={v.vault_id} value={v.vault_id}>{v.vault_id} - {v.fine_id?.violation_name || 'Fine'}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Available Time Slot</label>
                    <select value={bookingSlotId} onChange={e => setBookingSlotId(e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-600 bg-white">
                      <option value="">Choose a slot...</option>
                      {courtSlots.map((s: any) => (
                        <option key={s._id} value={s._id}>
                          {new Date(s.date).toLocaleDateString('en-LK', { weekday: 'short', month: 'short', day: 'numeric' })} {s.slot_start}-{s.slot_end} · {s.court_name} ({s.court_room})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <button onClick={bookCourt} disabled={bookingLoading}
                  className="mt-4 px-6 py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-lg disabled:opacity-60 text-sm transition-colors">
                  {bookingLoading ? 'Booking...' : 'Book Hearing'}
                </button>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                  <h2 className="font-bold text-gray-900">Available Slots ({courtSlots.length})</h2>
                  <button onClick={fetchCourtSlots}
                    className="flex items-center gap-1.5 text-xs font-bold text-blue-700 hover:text-blue-800">
                    <Icon d={P.refresh} className="w-3.5 h-3.5" />
                    Refresh
                  </button>
                </div>
                {courtLoading ? <Spinner />
                : courtSlots.length === 0 ? (
                  <div className="text-center py-12">
                    <Icon d={P.cal} className="w-12 h-12 text-gray-200 mx-auto mb-3" />
                    <p className="text-gray-500 font-semibold">No available court slots at this time</p>
                    <p className="text-gray-400 text-sm mt-1">Court staff will publish new slots. Check back soon.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-gray-50">
                    {courtSlots.map((s: any) => (
                      <div key={s._id} className="px-5 py-3.5 flex items-center justify-between hover:bg-blue-50/50 transition-colors">
                        <div>
                          <p className="font-semibold text-sm text-gray-900">{s.court_name} - {s.court_room}</p>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {new Date(s.date).toLocaleDateString('en-LK', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
                          </p>
                        </div>
                        <span className="text-sm font-bold text-blue-700 bg-blue-50 px-3 py-1 rounded-lg">
                          {s.slot_start} - {s.slot_end}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {mySchedules.length > 0 && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                  <div className="px-5 py-4 border-b border-gray-100">
                    <h2 className="font-bold text-gray-900">My Scheduled Hearings</h2>
                  </div>
                  <div className="divide-y divide-gray-50">
                    {mySchedules.map((s: any) => (
                      <div key={s._id} className="px-5 py-3.5 flex items-center justify-between hover:bg-blue-50/50">
                        <div>
                          <p className="font-semibold text-sm text-gray-900">{s.court_name || 'Court Hearing'}</p>
                          <p className="text-xs text-gray-500 mt-0.5">
                            {s.scheduled_date
                              ? new Date(s.scheduled_date).toLocaleDateString('en-LK', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
                              : '—'}
                          </p>
                        </div>
                        <span className={`text-xs px-2.5 py-1 rounded-full font-bold capitalize
                          ${s.status === 'confirmed' ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                          {s.status || 'scheduled'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/*MY LAWYER */}
          {tab === 'lawyer' && (
            <div className="space-y-4">
              {vaults.filter(hasLawyer).length > 0 && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                  <div className="px-5 py-4 border-b border-gray-100">
                    <h2 className="font-bold text-gray-900">Active Lawyer Chats</h2>
                  </div>
                  <div className="divide-y divide-gray-50">
                    {vaults.filter(hasLawyer).map((v: any) => (
                      <div key={v._id} className="px-5 py-3.5 flex items-center justify-between hover:bg-blue-50/50 transition-colors">
                        <div>
                          <p className="font-mono text-sm font-bold text-gray-900">{v.vault_id}</p>
                          <p className="text-xs text-gray-500 mt-0.5">{v.fine_id?.violation_name || '—'}</p>
                        </div>
                        <Link href={`/citizen/chat/${v.vault_id}`}
                          className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded-lg transition-colors">
                          <Icon d={P.chat} className="w-3.5 h-3.5" />
                          Open Chat
                        </Link>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* AI Recommendation */}
              <div className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-2xl shadow-lg p-6">
                {/* Header */}
                <div className="flex items-center gap-3 mb-1">
                  <div className="w-10 h-10 rounded-xl bg-white/20 flex items-center justify-center">
                    <Icon d={P.ai} className="w-5 h-5 text-white" />
                  </div>
                  <div>
                    <h2 className="font-extrabold text-white text-lg leading-tight">AI Lawyer Match</h2>
                    <p className="text-blue-200 text-xs">Smart recommendations powered by AI</p>
                  </div>
                </div>

                <div className="mt-4 bg-white/10 rounded-xl p-4 space-y-3">
                  {aiError && (
                    <p className="text-xs text-red-200 bg-red-500/20 border border-red-400/30 px-3 py-2 rounded-lg">{aiError}</p>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-blue-100 mb-1.5 uppercase tracking-wider">Select Case</label>
                      <select value={aiVaultId} onChange={e => setAiVaultId(e.target.value)}
                        className="w-full px-3 py-2.5 bg-white/90 border border-white/20 rounded-xl text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-white/50">
                        <option value="">Choose a case…</option>
                        {vaults.map((v: any) => <option key={v.vault_id} value={v.vault_id}>{v.vault_id} — {v.fine_id?.violation_name || 'Fine'}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-blue-100 mb-1.5 uppercase tracking-wider">Max Budget (LKR/hr)</label>
                      <input type="number" placeholder="e.g. 5000" value={aiBudget} onChange={e => setAiBudget(e.target.value)}
                        className="w-full px-3 py-2.5 bg-white/90 border border-white/20 rounded-xl text-sm text-gray-800 focus:outline-none focus:ring-2 focus:ring-white/50" />
                    </div>
                  </div>
                  <button onClick={getAiRecommendations} disabled={aiLoading}
                    className="w-full flex items-center justify-center gap-2 py-2.5 bg-white text-blue-700 font-bold rounded-xl text-sm hover:bg-blue-50 disabled:opacity-60 transition-all shadow-sm">
                    {aiLoading
                      ? <><div className="w-4 h-4 border-2 border-blue-300 border-t-blue-700 rounded-full animate-spin" /> Analysing…</>
                      : <><Icon d={P.ai} className="w-4 h-4" /> Find Best Lawyers</>}
                  </button>
                </div>

                {/* Results */}
                {aiResults.length > 0 && (
                  <div className="mt-4 space-y-3">
                    {aiResults.map((r: any, i: number) => {
                      const medals = ['🥇', '🥈', '🥉'];
                      const score  = Math.round(r.match_score);
                      const barColor = score >= 75 ? 'bg-green-400' : score >= 50 ? 'bg-yellow-400' : 'bg-red-400';
                      const initials = r.name?.split(' ').map((n: string) => n[0]).join('').slice(0, 2).toUpperCase();
                      const stars = Math.round(r.rating ?? 0);
                      return (
                        <div key={i} className="bg-white rounded-2xl p-4 shadow-sm">
                          <div className="flex items-start gap-3">
                            {/* Avatar */}
                            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center text-white font-black text-sm shrink-0">
                              {initials}
                            </div>
                            {/* Info */}
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-base">{medals[i] ?? `#${r.rank}`}</span>
                                <span className="font-extrabold text-gray-900 text-sm">{r.name}</span>
                                <span className={`text-xs px-2 py-0.5 rounded-full font-bold ${r.within_budget ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
                                  {r.within_budget ? '✓ In budget' : '↑ Over budget'}
                                </span>
                              </div>
                              <div className="flex items-center gap-1 mt-0.5">
                                {[1,2,3,4,5].map(s => (
                                  <span key={s} className={`text-xs ${s <= stars ? 'text-amber-400' : 'text-gray-200'}`}>★</span>
                                ))}
                                <span className="text-xs text-gray-400 ml-1">{(r.rating ?? 0).toFixed(1)}</span>
                                {r.hourlyRate && <span className="text-xs text-gray-400 ml-2">· LKR {r.hourlyRate.toLocaleString()}/hr</span>}
                              </div>
                              <p className="text-xs text-gray-500 mt-1 leading-relaxed">{r.explanation}</p>
                            </div>
                          </div>
                          {/* Match score bar */}
                          <div className="mt-3">
                            <div className="flex items-center justify-between mb-1">
                              <span className="text-xs font-semibold text-gray-500">AI Match Score</span>
                              <span className={`text-xs font-extrabold ${score >= 75 ? 'text-green-600' : score >= 50 ? 'text-yellow-600' : 'text-red-500'}`}>{score}%</span>
                            </div>
                            <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
                              <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${score}%` }} />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Book a lawyer */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <h2 className="font-bold text-gray-900 mb-4">Book a Lawyer</h2>
                {lawyerMsg.text && <div className="mb-4"><Alert type={lawyerMsg.type} text={lawyerMsg.text} /></div>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Select Case</label>
                    <select value={lawyerVaultId} onChange={e => setLawyerVaultId(e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-600 bg-white">
                      <option value="">Choose a case...</option>
                      {vaults.filter(v => !hasLawyer(v)).map((v: any) => (
                        <option key={v.vault_id} value={v.vault_id}>{v.vault_id} — {v.fine_id?.violation_name || 'Fine'}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Select Lawyer</label>
                    <select value={selectedLawyerId} onChange={e => setSelectedLawyerId(e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-600 bg-white">
                      <option value="">Choose a lawyer...</option>
                      {lawyersLoading ? <option disabled>Loading...</option>
                      : lawyers.map((l: any) => <option key={l._id} value={l._id}>{l.name} — {l.specialization || 'General'}</option>)}
                    </select>
                  </div>
                </div>
                <button onClick={bookLawyer} disabled={lawyerBookingLoading}
                  className="px-5 py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-lg disabled:opacity-60 text-sm transition-colors">
                  {lawyerBookingLoading ? 'Booking...' : 'Book Lawyer'}
                </button>
              </div>
            </div>
          )}

          {/*  DOCUMENTS  */}
          {tab === 'documents' && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100">
                  <h2 className="font-bold text-gray-900">Case Documents</h2>
                  <p className="text-xs text-gray-500 mt-0.5">Select a case to view or upload documents</p>
                </div>
                {vaultsLoading ? <Spinner />
                : vaults.length === 0 ? (
                  <p className="text-center py-12 text-gray-400 text-sm">No cases found.</p>
                ) : (
                  <div className="divide-y divide-gray-50">
                    {vaults.map((v: any) => (
                      <div key={v._id} className="px-5 py-4 flex items-center justify-between hover:bg-blue-50/50 transition-colors">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                            <Icon d={P.folder} className="w-5 h-5 text-blue-600" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-mono text-sm font-bold text-gray-900">{v.vault_id}</p>
                            <p className="text-sm text-gray-600 truncate">{v.fine_id?.violation_name || '—'}</p>
                          </div>
                        </div>
                        <div className="flex gap-2 flex-shrink-0 ml-3">
                          <Link href={`/citizen/evidence/${v.vault_id}`}
                            className="text-xs px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white rounded-lg font-bold transition-colors">
                            Evidence
                          </Link>
                          <Link href={`/citizen/vault/${v.vault_id}`}
                            className="text-xs px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg font-bold transition-colors">
                            Accept/Dispute
                          </Link>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/*  PAYMENTS  */}
          {tab === 'payments' && (
            <div className="space-y-4">
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <h2 className="font-bold text-gray-900 mb-4">Pay a Fine</h2>
                {payMsg.text && <div className="mb-4"><Alert type={payMsg.type} text={payMsg.text} /></div>}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Select Case</label>
                    <select value={payVaultId} onChange={e => setPayVaultId(e.target.value)}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-600 bg-white">
                      <option value="">Choose a case...</option>
                      {unpaidVaults.map((v: any) => (
                        <option key={v.vault_id} value={v.vault_id}>
                          {v.vault_id} — LKR {(v.fine_id?.fine_amount || 0).toLocaleString()} ({v.fine_id?.violation_name || 'Fine'})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Payment Method</label>
                    <select value={payMethod} onChange={e => setPayMethod(e.target.value as typeof PAYMENT_METHODS[number])}
                      className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-600 bg-white">
                      {PAYMENT_METHODS.map(m => <option key={m} value={m} className="capitalize">{m.replace('_', ' ')}</option>)}
                    </select>
                  </div>
                </div>
                {payVaultId && (
                  <div className="mt-3 px-4 py-3 bg-gray-50 rounded-lg border border-gray-100">
                    <p className="text-sm text-gray-600">
                      Amount to Pay: <span className="font-black text-red-600">
                        LKR {(vaults.find(v => v.vault_id === payVaultId)?.fine_id?.fine_amount || 0).toLocaleString()}
                      </span>
                    </p>
                  </div>
                )}
                <button onClick={payFine} disabled={payLoading || !payVaultId}
                  className="mt-4 flex items-center gap-2 px-6 py-2.5 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-lg disabled:opacity-60 text-sm transition-colors">
                  {payLoading ? <div className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" /> : <Icon d={P.card} className="w-4 h-4" />}
                  {payLoading ? 'Processing...' : 'Submit Payment'}
                </button>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100">
                  <h2 className="font-bold text-gray-900">Payment History</h2>
                </div>
                {vaultsLoading ? <Spinner />
                : (
                  <div className="divide-y divide-gray-50">
                    {vaults.map((v: any) => (
                      <div key={v._id} className="px-5 py-3.5 flex items-center justify-between hover:bg-blue-50/50 transition-colors">
                        <div>
                          <p className="font-mono text-sm font-bold text-gray-900">{v.vault_id}</p>
                          <p className="text-xs text-gray-500 mt-0.5">{v.fine_id?.violation_name || '—'}</p>
                        </div>
                        <div className="text-right">
                          <p className="text-sm font-bold text-gray-900">LKR {(v.fine_id?.fine_amount || 0).toLocaleString()}</p>
                          <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${fineStatusColor(v.fine_id?.status)}`}>
                            {v.fine_id?.status || '—'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ═══ PROFILE ════════════════════════════════════════════════ */}
          {tab === 'profile' && (
            <div className="max-w-2xl mx-auto space-y-5">

              {/* ── Account Information (read-only) ─────────────────────── */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <div className="flex items-center gap-4 mb-6 pb-5 border-b border-gray-100">
                  <div className="w-14 h-14 bg-blue-700 rounded-xl flex items-center justify-center text-white font-black text-2xl shadow">
                    {user?.name?.charAt(0)?.toUpperCase() || 'C'}
                  </div>
                  <div>
                    <h2 className="text-xl font-black text-gray-900">{user?.name}</h2>
                    <p className="text-gray-500 text-sm">Citizen Account</p>
                    {user?.nic && <p className="text-gray-400 text-xs font-mono mt-0.5">NIC: {user.nic}</p>}
                  </div>
                </div>

                <p className="text-xs text-gray-400 mb-4">Account details are managed by the system and cannot be changed.</p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    { label: 'Full Name',  value: profileForm.name,  mono: false },
                    { label: 'NIC Number', value: profileForm.nic,   mono: true  },
                    { label: 'Email',      value: profileForm.email, mono: false },
                    { label: 'Phone',      value: profileForm.phone, mono: false },
                  ].map(f => (
                    <div key={f.label}>
                      <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wider">{f.label}</label>
                      <div className={`flex items-center justify-between px-3 py-2.5 bg-gray-100 rounded-lg text-sm ${f.mono ? 'font-mono text-gray-600' : 'text-gray-700 font-medium'}`}>
                        <span className="truncate">{f.value || <span className="text-gray-400 italic font-normal">Not set</span>}</span>
                        <span className="ml-2 flex-shrink-0 text-xs bg-gray-200 text-gray-400 px-1.5 py-0.5 rounded-full">locked</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* ── Change Password (OTP flow) ────────────────────────────── */}
              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
                <div className="flex items-center justify-between mb-1">
                  <h3 className="font-bold text-gray-900">Change Password</h3>
                  {pwStep !== 'idle' && pwStep !== 'done' && (
                    <button onClick={resetPwFlow} className="text-xs text-gray-400 hover:text-gray-600">Cancel</button>
                  )}
                </div>
                <p className="text-xs text-gray-400 mb-5">A one-time code will be sent to your registered email to confirm the change.</p>

                {/* idle */}
                {pwStep === 'idle' && (
                  <button onClick={() => { setPwStep('form'); setPwErr(''); }}
                    className="flex items-center gap-2 px-4 py-2.5 bg-blue-700 hover:bg-blue-800 text-white text-sm font-bold rounded-lg transition-colors">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                    </svg>
                    Change Password
                  </button>
                )}

                {/* step: enter new password */}
                {pwStep === 'form' && (
                  <div className="space-y-4">
                    {pwErr && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{pwErr}</p>}
                    <div>
                      <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">New Password</label>
                      <input type="password" value={pwNewPass} onChange={e => setPwNewPass(e.target.value)}
                        placeholder="Minimum 8 characters"
                        className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-500/20" />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">Confirm New Password</label>
                      <input type="password" value={pwConfirmPass} onChange={e => setPwConfirmPass(e.target.value)}
                        placeholder="Re-enter new password"
                        className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-500/20" />
                    </div>
                    <button onClick={sendPwOtp} disabled={pwBusy}
                      className="w-full py-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-bold rounded-lg transition-colors">
                      {pwBusy ? 'Sending OTP…' : 'Send OTP to Email'}
                    </button>
                  </div>
                )}

                {/* step: enter OTP */}
                {pwStep === 'otp' && (
                  <div className="space-y-4">
                    <div className="flex items-start gap-3 bg-blue-50 rounded-lg px-4 py-3">
                      <svg className="w-5 h-5 text-blue-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                      </svg>
                      <p className="text-sm text-blue-800">{pwMsg || `OTP sent to ${pwEmailHint}`}. Enter it below within 5 minutes.</p>
                    </div>
                    {pwErr && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{pwErr}</p>}
                    <div>
                      <label className="block text-xs font-bold text-gray-600 mb-1.5 uppercase tracking-wider">One-Time Password</label>
                      <input type="text" inputMode="numeric" maxLength={6}
                        value={pwOtp} onChange={e => setPwOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="6-digit OTP"
                        className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm font-mono tracking-widest focus:outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-500/20" />
                    </div>
                    <button onClick={verifyPwOtp} disabled={pwBusy || pwOtp.length < 6}
                      className="w-full py-2.5 bg-blue-700 hover:bg-blue-800 disabled:opacity-50 text-white text-sm font-bold rounded-lg transition-colors">
                      {pwBusy ? 'Verifying…' : 'Verify & Update Password'}
                    </button>
                    <p className="text-center text-xs text-gray-400">
                      Didn&apos;t receive it?{' '}
                      <button onClick={() => { setPwStep('form'); setPwOtp(''); setPwErr(''); }}
                        className="text-blue-600 font-semibold hover:underline">Resend OTP</button>
                    </p>
                  </div>
                )}

                {/* done */}
                {pwStep === 'done' && (
                  <div className="text-center py-4 space-y-3">
                    <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto">
                      <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                      </svg>
                    </div>
                    <p className="font-bold text-green-700">Password updated successfully!</p>
                    <p className="text-xs text-gray-400">Use your new password the next time you log in.</p>
                    <button onClick={resetPwFlow} className="text-sm text-blue-600 font-semibold hover:underline">Close</button>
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
