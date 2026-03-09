'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface Slot {
  _id: string;
  date: string;
  court_name: string;
  court_room: string;
  slot_start: string;
  slot_end: string;
  duration_hours: number;
  is_available: boolean;
}

interface Schedule {
  _id: string;
  case_number: string;
  hearing_date: string;
  hearing_time: string;
  duration_hours: number;
  court_name: string;
  court_room?: string;
  status: 'scheduled' | 'in_progress' | 'adjourned' | 'completed' | 'cancelled' | 'declined';
  decline_reason?: string;
  hearing_type: string;
  vault_id: { vault_id: string; status: string };
  fine_id: { violation_name: string; fine_amount: number };
}

interface Vault {
  _id: string;
  vault_id: string;
  status: string;
  fine_id: { violation_name: string; fine_amount: number };
}

interface Notification {
  _id: string;
  type: string;
  title: string;
  body: string;
  is_read: boolean;
  createdAt: string;
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  scheduled:   { label: 'Scheduled',   cls: 'bg-blue-100 text-blue-800' },
  in_progress: { label: 'In Progress', cls: 'bg-amber-100 text-amber-800' },
  adjourned:   { label: 'Adjourned',   cls: 'bg-orange-100 text-orange-800' },
  completed:   { label: 'Completed',   cls: 'bg-emerald-100 text-emerald-800' },
  cancelled:   { label: 'Cancelled',   cls: 'bg-gray-100 text-gray-600' },
  declined:    { label: 'Declined',    cls: 'bg-red-100 text-red-700' },
};

const NOTIF_ICON: Record<string, string> = {
  hearing_scheduled:   '✅',
  hearing_declined:    '❌',
  hearing_extended:    '⏱️',
  hearing_rescheduled: '🔄',
  reminder_week:       '⏰',
  reminder_day:        '🔔',
};

type Tab = 'hearing' | 'notifications';

export default function CitizenCourtPage() {
  const router = useRouter();
  const [user, setUser]         = useState<any>(null);
  const [tab, setTab]           = useState<Tab>('hearing');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');

  // Vaults escalated to court
  const [vaults, setVaults]     = useState<Vault[]>([]);
  const [selectedVault, setSelectedVault] = useState<Vault | null>(null);

  // Current hearing for selected vault
  const [schedule, setSchedule] = useState<Schedule | null>(null);

  // Available slots
  const [slots, setSlots]       = useState<Slot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<string>('');

  // Booking / rescheduling
  const [booking, setBooking]   = useState(false);

  // Notifications
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [unreadCount, setUnreadCount]     = useState(0);

  const token       = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  const authHeader  = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  // ── Auth ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!token) { router.push('/login'); return; }
    try {
      const u = localStorage.getItem('user');
      if (u) setUser(JSON.parse(u));
    } catch { /* ignore */ }
  }, [token, router]);

  // ── Fetch escalated vaults ────────────────────────────────────────────
  const fetchVaults = useCallback(async () => {
    const res  = await fetch('/api/vaults?status=escalated_to_court&limit=50', { headers: authHeader });
    const data = await res.json();
    if (data.success && data.vaults) {
      setVaults(data.vaults);
      if (data.vaults.length > 0 && !selectedVault) setSelectedVault(data.vaults[0]);
    }
  }, []);

  // ── Fetch hearing for selected vault ─────────────────────────────────
  const fetchSchedule = useCallback(async (vaultId: string) => {
    const res  = await fetch(`/api/court/schedules/my?vault_id=${vaultId}`, { headers: authHeader });
    const data = await res.json();
    if (data.success && data.data.length > 0) {
      // Get most recent relevant hearing
      const active = data.data.find((s: Schedule) =>
        ['scheduled', 'in_progress', 'declined'].includes(s.status)
      ) || data.data[0];
      setSchedule(active);
    } else {
      setSchedule(null);
    }
  }, []);

  // ── Fetch available slots ─────────────────────────────────────────────
  const fetchSlots = useCallback(async () => {
    setSlotsLoading(true);
    const res  = await fetch('/api/court/availability?available_only=true', { headers: authHeader });
    const data = await res.json();
    if (data.success) setSlots(data.data);
    setSlotsLoading(false);
  }, []);

  // ── Fetch notifications ────────────────────────────────────────────────
  const fetchNotifications = useCallback(async () => {
    const res  = await fetch('/api/notifications?limit=30', { headers: authHeader });
    const data = await res.json();
    if (data.success) {
      setNotifications(data.data);
      setUnreadCount(data.unread_count);
    }
  }, []);

  // ── Initial load ──────────────────────────────────────────────────────
  useEffect(() => {
    if (!token) return;
    setLoading(true);
    Promise.all([fetchVaults(), fetchSlots(), fetchNotifications()])
      .catch(() => setError('Failed to load data'))
      .finally(() => setLoading(false));
  }, [token]);

  // ── Fetch schedule when vault changes ─────────────────────────────────
  useEffect(() => {
    if (selectedVault) fetchSchedule(selectedVault.vault_id);
  }, [selectedVault]);

  // ── Book a slot ───────────────────────────────────────────────────────
  async function handleBook() {
    if (!selectedVault || !selectedSlot) return;
    setBooking(true); setError('');
    const res  = await fetch('/api/court/schedules/book', {
      method: 'POST', headers: authHeader,
      body: JSON.stringify({ vault_id: selectedVault.vault_id, availability_id: selectedSlot }),
    });
    const data = await res.json();
    if (data.success) {
      setSelectedSlot('');
      await fetchSchedule(selectedVault.vault_id);
      await fetchSlots();
      await fetchNotifications();
    } else setError(data.message || 'Booking failed');
    setBooking(false);
  }

  // ── Reschedule a declined hearing ─────────────────────────────────────
  async function handleReschedule() {
    if (!schedule || !selectedSlot) return;
    setBooking(true); setError('');
    const res  = await fetch(`/api/court/schedules/${schedule._id}/reschedule`, {
      method: 'POST', headers: authHeader,
      body: JSON.stringify({ availability_id: selectedSlot }),
    });
    const data = await res.json();
    if (data.success) {
      setSelectedSlot('');
      await fetchSchedule(selectedVault!.vault_id);
      await fetchSlots();
      await fetchNotifications();
    } else setError(data.message || 'Reschedule failed');
    setBooking(false);
  }

  // ── Mark notification as read ─────────────────────────────────────────
  async function markRead(notifId: string) {
    await fetch(`/api/notifications/${notifId}/read`, { method: 'PATCH', headers: authHeader });
    setNotifications(prev => prev.map(n => n._id === notifId ? { ...n, is_read: true } : n));
    setUnreadCount(prev => Math.max(0, prev - 1));
  }

  async function markAllRead() {
    await fetch('/api/notifications/all/read', { method: 'PATCH', headers: authHeader });
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
    setUnreadCount(0);
  }

  const handleLogout = () => {
    localStorage.clear();
    router.push('/login');
  };

  // ── Helpers ───────────────────────────────────────────────────────────
  const daysUntil = (dateStr: string) => {
    const diff = new Date(dateStr).getTime() - Date.now();
    return Math.ceil(diff / (1000 * 60 * 60 * 24));
  };

  const groupedSlots = slots.reduce<Record<string, Slot[]>>((acc, s) => {
    const key = new Date(s.date).toLocaleDateString('en-LK', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
    (acc[key] = acc[key] || []).push(s);
    return acc;
  }, {});

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="flex flex-col items-center gap-3">
        <div className="w-10 h-10 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" />
        <span className="text-gray-500 text-sm">Loading court portal…</span>
      </div>
    </div>
  );

  const needsBooking = !schedule || schedule.status === 'declined';

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* ── Sidebar ──────────────────────────────────────────────────────── */}
      <aside className={`fixed inset-y-0 left-0 w-72 bg-blue-950 flex flex-col z-50 transform ${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
      } lg:translate-x-0 transition-transform duration-300`}>
        <div className="p-6 border-b border-white/10">
          <Link href="/citizen/dashboard" className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center overflow-hidden">
              <img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" />
            </div>
            <div>
              <span className="text-white font-bold text-xl block">ATPMS</span>
              <span className="text-blue-200/60 text-xs">Court Portal</span>
            </div>
          </Link>
        </div>

        <div className="p-6 border-b border-white/10">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 bg-blue-800 rounded-full flex items-center justify-center text-white font-bold text-lg">
              {user?.name?.charAt(0)?.toUpperCase() || 'C'}
            </div>
            <div>
              <div className="text-white font-semibold truncate max-w-[140px]">{user?.name || 'Citizen'}</div>
              <div className="text-blue-200/60 text-xs">Citizen</div>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          <Link href="/citizen/dashboard" className="flex items-center space-x-3 px-4 py-3 rounded-xl text-blue-200/70 hover:bg-white/10 transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
            <span>Dashboard</span>
          </Link>
          <button onClick={() => setTab('hearing')} className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm transition-colors text-left ${tab === 'hearing' ? 'bg-white/15 text-white font-semibold' : 'text-blue-200/70 hover:bg-white/10'}`}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span>My Hearing</span>
          </button>
          <button onClick={() => { setTab('notifications'); fetchNotifications(); }} className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm transition-colors text-left ${tab === 'notifications' ? 'bg-white/15 text-white font-semibold' : 'text-blue-200/70 hover:bg-white/10'}`}>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
            <span>Notifications</span>
            {unreadCount > 0 && (
              <span className="ml-auto bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center font-bold">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
        </nav>

        <div className="p-4 border-t border-white/10">
          <button onClick={handleLogout} className="w-full flex items-center space-x-2 px-4 py-3 bg-red-600/20 hover:bg-red-600/40 text-red-200 rounded-xl transition-colors font-medium">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {sidebarOpen && <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* ── Main ─────────────────────────────────────────────────────────── */}
      <main className="flex-1 lg:ml-72 min-w-0">
        <header className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-blue-50">
              <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div>
              <h1 className="text-xl font-black text-blue-950">Court Scheduling</h1>
              <p className="text-xs text-gray-500">Book and manage your court hearings</p>
            </div>
          </div>
          {unreadCount > 0 && (
            <button onClick={() => setTab('notifications')} className="flex items-center gap-2 px-3 py-1.5 bg-red-50 border border-red-200 text-red-700 text-xs font-semibold rounded-lg">
              <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
              {unreadCount} unread
            </button>
          )}
        </header>

        <div className="p-6 space-y-5">
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex justify-between items-start">
              <span>{error}</span>
              <button onClick={() => setError('')} className="ml-3 text-red-400 font-bold">✕</button>
            </div>
          )}

          {/* Vault selector */}
          {vaults.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center">
              <svg className="w-12 h-12 mx-auto mb-3 text-gray-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
              </svg>
              <p className="text-gray-500 font-semibold">No cases escalated to court</p>
              <p className="text-gray-400 text-sm mt-1">Cases appear here once they are referred to the court by the officer.</p>
              <Link href="/citizen/dashboard" className="mt-4 inline-flex items-center gap-1 text-sm text-blue-950 font-semibold hover:underline">← Back to Dashboard</Link>
            </div>
          ) : (
            <>
              {/* Case picker */}
              {vaults.length > 1 && (
                <div className="bg-white rounded-2xl border border-gray-200 px-5 py-4">
                  <label className="text-xs font-semibold text-gray-500 mb-2 block uppercase tracking-widest">Select Case</label>
                  <select
                    value={selectedVault?.vault_id || ''}
                    onChange={e => setSelectedVault(vaults.find(v => v.vault_id === e.target.value) || null)}
                    className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
                  >
                    {vaults.map(v => (
                      <option key={v.vault_id} value={v.vault_id}>
                        {v.vault_id} — {v.fine_id?.violation_name || 'Traffic Violation'}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* ── HEARING TAB ─────────────────────────────────────────── */}
              {tab === 'hearing' && (
                <div className="space-y-5">
                  {/* Current hearing card */}
                  {schedule && schedule.status !== 'declined' ? (
                    <div className={`bg-white rounded-2xl border-2 overflow-hidden ${
                      schedule.status === 'scheduled' ? 'border-blue-200' : 'border-gray-200'
                    }`}>
                      <div className={`px-6 py-4 flex items-center gap-3 ${
                        schedule.status === 'scheduled' ? 'bg-blue-950' : 'bg-gray-700'
                      }`}>
                        <svg className="w-5 h-5 text-white flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                        <div className="flex-1">
                          <p className="text-white font-bold text-sm">Your Court Hearing</p>
                          <p className="text-blue-200/70 text-xs">{schedule.case_number}</p>
                        </div>
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${STATUS_BADGE[schedule.status]?.cls}`}>
                          {STATUS_BADGE[schedule.status]?.label}
                        </span>
                      </div>
                      <div className="p-6 grid grid-cols-2 sm:grid-cols-4 gap-4">
                        <div className="bg-blue-50 rounded-xl p-3">
                          <p className="text-xs text-gray-500 mb-1">Date</p>
                          <p className="font-bold text-blue-950 text-sm">
                            {new Date(schedule.hearing_date).toLocaleDateString('en-LK', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' })}
                          </p>
                          {daysUntil(schedule.hearing_date) > 0 && (
                            <p className="text-xs text-blue-600 mt-0.5 font-semibold">{daysUntil(schedule.hearing_date)} days away</p>
                          )}
                        </div>
                        <div className="bg-emerald-50 rounded-xl p-3">
                          <p className="text-xs text-gray-500 mb-1">Time</p>
                          <p className="font-bold text-emerald-800 text-sm">{schedule.hearing_time}</p>
                          <p className="text-xs text-gray-400">{schedule.duration_hours}h duration</p>
                        </div>
                        <div className="bg-purple-50 rounded-xl p-3">
                          <p className="text-xs text-gray-500 mb-1">Court</p>
                          <p className="font-bold text-purple-800 text-sm">{schedule.court_name}</p>
                          {schedule.court_room && <p className="text-xs text-gray-400">{schedule.court_room}</p>}
                        </div>
                        <div className="bg-orange-50 rounded-xl p-3">
                          <p className="text-xs text-gray-500 mb-1">Violation</p>
                          <p className="font-bold text-orange-800 text-sm">{schedule.fine_id?.violation_name}</p>
                          <p className="text-xs text-gray-400">LKR {schedule.fine_id?.fine_amount?.toLocaleString()}</p>
                        </div>
                      </div>
                      {schedule.status === 'scheduled' && (
                        <div className="px-6 pb-4">
                          <div className="bg-blue-50 rounded-xl p-3 flex items-start gap-2 text-xs text-blue-700">
                            <svg className="w-4 h-4 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            You will receive reminders 7 days and 1 day before the hearing. Please attend on time.
                          </div>
                        </div>
                      )}
                    </div>
                  ) : schedule?.status === 'declined' ? (
                    <div className="bg-white rounded-2xl border-2 border-red-200 overflow-hidden">
                      <div className="px-6 py-4 bg-red-600 flex items-center gap-3">
                        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                        <div>
                          <p className="text-white font-bold text-sm">Hearing Declined</p>
                          <p className="text-red-100/80 text-xs">Please select a new date below</p>
                        </div>
                      </div>
                      <div className="px-6 py-4">
                        <p className="text-xs text-gray-500 font-semibold uppercase tracking-widest mb-1">Reason given by court</p>
                        <p className="text-sm text-gray-700 bg-red-50 border border-red-100 rounded-xl px-4 py-3">
                          {schedule.decline_reason}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-white rounded-2xl border border-gray-200 p-6 text-center">
                      <svg className="w-10 h-10 mx-auto mb-2 text-gray-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <p className="text-gray-500 text-sm font-semibold">No hearing booked yet</p>
                      <p className="text-gray-400 text-xs mt-1">Select an available slot below to schedule your hearing.</p>
                    </div>
                  )}

                  {/* Slot picker — shown when booking or rescheduling needed */}
                  {needsBooking && (
                    <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                      <div className="px-5 py-4 bg-emerald-700 flex items-center gap-3">
                        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                        </svg>
                        <p className="text-white font-bold text-sm">
                          {schedule?.status === 'declined' ? 'Reschedule — Pick a New Slot' : 'Book a Court Slot'}
                        </p>
                      </div>

                      {slotsLoading ? (
                        <div className="flex items-center justify-center py-12">
                          <div className="w-8 h-8 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                        </div>
                      ) : slots.length === 0 ? (
                        <div className="text-center py-10 px-6">
                          <div className="w-14 h-14 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
                            <svg className="w-7 h-7 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                          </div>
                          <p className="text-gray-600 font-semibold text-sm mb-1">No slots available yet</p>
                          <p className="text-gray-400 text-xs max-w-xs mx-auto leading-relaxed">
                            The court staff has not opened any hearing slots yet. Your case is registered and in the queue — please check back later.
                          </p>
                          <div className="mt-4 bg-blue-50 border border-blue-100 rounded-xl p-4 text-left max-w-sm mx-auto">
                            <p className="text-xs font-bold text-blue-800 mb-2">What happens next?</p>
                            <ol className="text-xs text-blue-700 space-y-1.5 list-decimal list-inside">
                              <li>Court staff will open available hearing slots</li>
                              <li>Return here to pick your preferred date &amp; time</li>
                              <li>You will receive a confirmation notification</li>
                              <li>Reminders will be sent 7 days and 1 day before</li>
                            </ol>
                          </div>
                          <button
                            onClick={fetchSlots}
                            className="mt-4 text-xs text-blue-600 border border-blue-200 px-4 py-2 rounded-lg hover:bg-blue-50 font-semibold transition-colors"
                          >
                            Check Again
                          </button>
                        </div>
                      ) : (
                        <div className="p-5 space-y-4">
                          {Object.entries(groupedSlots).map(([dateLabel, daySlots]) => (
                            <div key={dateLabel}>
                              <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-2">{dateLabel}</p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {daySlots.map(slot => (
                                  <button
                                    key={slot._id}
                                    onClick={() => setSelectedSlot(selectedSlot === slot._id ? '' : slot._id)}
                                    className={`text-left border rounded-xl px-4 py-3 transition-all text-sm ${
                                      selectedSlot === slot._id
                                        ? 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-300'
                                        : 'border-gray-200 hover:border-emerald-400 hover:bg-emerald-50/50'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between">
                                      <span className="font-bold text-gray-800">{slot.slot_start} – {slot.slot_end}</span>
                                      <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">{slot.duration_hours}h</span>
                                    </div>
                                    <p className="text-xs text-gray-500 mt-0.5">{slot.court_name} · {slot.court_room}</p>
                                  </button>
                                ))}
                              </div>
                            </div>
                          ))}

                          <button
                            onClick={schedule?.status === 'declined' ? handleReschedule : handleBook}
                            disabled={!selectedSlot || booking}
                            className="w-full mt-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition-colors"
                          >
                            {booking
                              ? 'Processing…'
                              : schedule?.status === 'declined'
                                ? 'Confirm Reschedule'
                                : 'Confirm Booking'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ── NOTIFICATIONS TAB ───────────────────────────────────── */}
              {tab === 'notifications' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-bold text-blue-950">Notifications</h2>
                    {unreadCount > 0 && (
                      <button onClick={markAllRead} className="text-xs text-blue-600 hover:underline font-semibold">
                        Mark all as read
                      </button>
                    )}
                  </div>

                  {notifications.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-gray-200 py-12 text-center">
                      <p className="text-gray-400 text-sm">No notifications yet.</p>
                    </div>
                  ) : (
                    notifications.map(n => (
                      <div key={n._id}
                        onClick={() => !n.is_read && markRead(n._id)}
                        className={`bg-white rounded-2xl border px-5 py-4 cursor-pointer transition-colors ${
                          n.is_read ? 'border-gray-100 opacity-70' : 'border-blue-200 shadow-sm hover:bg-blue-50/30'
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <span className="text-xl flex-shrink-0">{NOTIF_ICON[n.type] || '📋'}</span>
                          <div className="flex-1 min-w-0">
                            <div className="flex justify-between items-center mb-0.5">
                              <p className={`text-sm font-bold ${n.is_read ? 'text-gray-600' : 'text-blue-950'}`}>{n.title}</p>
                              {!n.is_read && <span className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0" />}
                            </div>
                            <p className="text-xs text-gray-600 leading-relaxed">{n.body}</p>
                            <p className="text-xs text-gray-400 mt-1.5">
                              {new Date(n.createdAt).toLocaleString('en-LK')}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
}
