'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';

/* ─── Types ──────────────────────────────────────────────────────────────── */
interface Slot {
  _id: string; date: string; court_name: string; court_room: string;
  slot_start: string; slot_end: string; duration_hours: number;
  is_available: boolean; booked_schedule_id?: string;
}

interface Schedule {
  _id: string; case_number: string; hearing_date: string; hearing_time: string;
  duration_hours: number; court_name: string; court_room?: string;
  status: string; decline_reason?: string; adjournment_reason?: string;
  next_hearing_date?: string;
  citizen_id: { name: string; email: string; phone: string; nic?: string };
  fine_id: { violation_name: string; fine_amount: number; driver_name: string; vehicle_number: string };
  vault_id: { vault_id: string };
  _position?: 'current' | 'next' | 'upcoming' | 'past';
}

const STATUS_CFG: Record<string, { label: string; cls: string; dot: string }> = {
  scheduled:   { label: 'Scheduled',   cls: 'bg-blue-100 text-blue-800 border-blue-200',     dot: 'bg-blue-500' },
  in_progress: { label: 'In Session',  cls: 'bg-amber-100 text-amber-800 border-amber-200',  dot: 'bg-amber-500' },
  adjourned:   { label: 'Adjourned',   cls: 'bg-orange-100 text-orange-800 border-orange-200', dot: 'bg-orange-500' },
  completed:   { label: 'Completed',   cls: 'bg-emerald-100 text-emerald-800 border-emerald-200', dot: 'bg-emerald-500' },
  cancelled:   { label: 'Cancelled',   cls: 'bg-gray-100 text-gray-500 border-gray-200',     dot: 'bg-gray-400' },
  declined:    { label: 'Declined',    cls: 'bg-red-100 text-red-700 border-red-200',        dot: 'bg-red-500' },
};

type Tab = 'today' | 'calendar' | 'hearings' | 'availability';

/* ─── Helpers ─────────────────────────────────────────────────────────────── */
function fmtDate(d: string | Date, opts?: Intl.DateTimeFormatOptions) {
  return new Date(d).toLocaleDateString('en-LK', opts || { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}
function fmtTime(t: string) { return t; }

/* ─── StatusBadge ─────────────────────────────────────────────────────────── */
function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CFG[status] || { label: status, cls: 'bg-gray-100 text-gray-600 border-gray-200', dot: 'bg-gray-400' };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold border px-2 py-0.5 rounded-full ${cfg.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

/* ─── HearingCard ─────────────────────────────────────────────────────────── */
function HearingCard({
  h, highlight, onAction,
}: {
  h: Schedule;
  highlight?: 'current' | 'next' | null;
  onAction: (action: 'start' | 'complete' | 'adjourn' | 'cancel' | 'extend' | 'decline', h: Schedule) => void;
}) {
  const isActive = ['scheduled', 'in_progress', 'adjourned'].includes(h.status);
  const borderCls =
    highlight === 'current' ? 'border-amber-400 shadow-amber-100' :
    highlight === 'next'    ? 'border-blue-300 shadow-blue-50' :
    'border-gray-200';

  return (
    <div className={`bg-white rounded-2xl border-2 shadow-sm overflow-hidden ${borderCls}`}>
      {highlight === 'current' && (
        <div className="bg-amber-500 px-4 py-1.5 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
          <span className="text-white text-xs font-bold tracking-wide">NOW IN SESSION</span>
        </div>
      )}
      {highlight === 'next' && (
        <div className="bg-blue-600 px-4 py-1.5">
          <span className="text-white text-xs font-bold tracking-wide">UP NEXT</span>
        </div>
      )}

      <div className="px-5 py-3.5 flex items-center justify-between border-b border-gray-100">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-xs font-mono text-gray-400 bg-gray-100 px-2 py-0.5 rounded">{h.case_number}</span>
          <StatusBadge status={h.status} />
        </div>
        {isActive && (
          <div className="flex gap-2 flex-wrap justify-end">
            {h.status === 'scheduled' && (
              <button onClick={() => onAction('start', h)}
                className="text-xs bg-amber-500 text-white font-bold px-3 py-1 rounded-lg hover:bg-amber-600">
                Start Session
              </button>
            )}
            {h.status === 'in_progress' && (
              <button onClick={() => onAction('complete', h)}
                className="text-xs bg-emerald-600 text-white font-bold px-3 py-1 rounded-lg hover:bg-emerald-700">
                Complete
              </button>
            )}
            {['scheduled', 'in_progress'].includes(h.status) && (
              <button onClick={() => onAction('adjourn', h)}
                className="text-xs border border-orange-300 text-orange-700 font-semibold px-3 py-1 rounded-lg hover:bg-orange-50">
                Adjourn
              </button>
            )}
            {['scheduled', 'in_progress'].includes(h.status) && (
              <button onClick={() => onAction('extend', h)}
                className="text-xs border border-blue-200 text-blue-700 font-semibold px-3 py-1 rounded-lg hover:bg-blue-50">
                Extend
              </button>
            )}
            {['scheduled', 'in_progress'].includes(h.status) && (
              <button onClick={() => onAction('decline', h)}
                className="text-xs border border-red-200 text-red-700 font-semibold px-3 py-1 rounded-lg hover:bg-red-50">
                Decline
              </button>
            )}
          </div>
        )}
      </div>

      <div className="px-5 py-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
        <div>
          <p className="text-xs text-gray-400 mb-0.5">Citizen</p>
          <p className="font-semibold text-gray-800">{h.citizen_id?.name}</p>
          <p className="text-xs text-gray-500">{h.citizen_id?.phone}</p>
        </div>
        <div>
          <p className="text-xs text-gray-400 mb-0.5">Date & Time</p>
          <p className="font-semibold text-gray-800">{fmtDate(h.hearing_date)}</p>
          <p className="text-xs text-gray-500">{fmtTime(h.hearing_time)} · {h.duration_hours}h</p>
        </div>
        <div>
          <p className="text-xs text-gray-400 mb-0.5">Court</p>
          <p className="font-semibold text-gray-800">{h.court_name}</p>
          {h.court_room && <p className="text-xs text-gray-500">{h.court_room}</p>}
        </div>
        <div>
          <p className="text-xs text-gray-400 mb-0.5">Violation</p>
          <p className="font-semibold text-gray-800">{h.fine_id?.violation_name}</p>
          <p className="text-xs text-gray-500">LKR {h.fine_id?.fine_amount?.toLocaleString()}</p>
        </div>
      </div>
      {h.decline_reason && (
        <div className="px-5 pb-3">
          <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
            <span className="font-semibold">Declined:</span> {h.decline_reason}
          </p>
        </div>
      )}
      {h.adjournment_reason && (
        <div className="px-5 pb-3">
          <p className="text-xs text-orange-600 bg-orange-50 border border-orange-100 rounded-lg px-3 py-2">
            <span className="font-semibold">Adjourned:</span> {h.adjournment_reason}
            {h.next_hearing_date && ` — Next: ${fmtDate(h.next_hearing_date)}`}
          </p>
        </div>
      )}
    </div>
  );
}

/* ─── Main Page ───────────────────────────────────────────────────────────── */
export default function CourtStaffSchedulingPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [tab, setTab] = useState<Tab>('today');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [now, setNow] = useState(new Date());

  // Today docket
  const [docket, setDocket] = useState<Schedule[]>([]);
  const [docketLoading, setDocketLoading] = useState(false);

  // Calendar
  const [calYear, setCalYear] = useState(new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(new Date().getMonth());
  const [calSchedules, setCalSchedules] = useState<Schedule[]>([]);
  const [calLoading, setCalLoading] = useState(false);
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  // All hearings
  const [hearings, setHearings] = useState<Schedule[]>([]);
  const [hearingsLoading, setHearingsLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState('scheduled');

  // Availability
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [newSlot, setNewSlot] = useState({ date: '', court_name: '', court_room: '', slot_start: '09:00', duration_hours: 2 });
  const [creatingSlot, setCreatingSlot] = useState(false);

  // Modals
  const [extendTarget, setExtendTarget] = useState<Schedule | null>(null);
  const [extendHours, setExtendHours] = useState(3);
  const [extending, setExtending] = useState(false);

  const [declineTarget, setDeclineTarget] = useState<Schedule | null>(null);
  const [declineReason, setDeclineReason] = useState('');
  const [declining, setDeclining] = useState(false);

  const [adjournTarget, setAdjournTarget] = useState<Schedule | null>(null);
  const [adjournReason, setAdjournReason] = useState('');
  const [adjournNextDate, setAdjournNextDate] = useState('');
  const [adjourning, setAdjourning] = useState(false);

  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  const authHeader = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };

  // Live clock
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);

  // Auth
  useEffect(() => {
    if (!token) { router.push('/login'); return; }
    try {
      const u = localStorage.getItem('user');
      if (u) {
        const parsed = JSON.parse(u);
        if (!['court_staff', 'admin'].includes(parsed.role)) { router.push('/login'); return; }
        setUser(parsed);
      }
    } catch { /* ignore */ }
    setLoading(false);
  }, [token, router]);

  /* ── Fetch docket ── */
  const fetchDocket = useCallback(async (date?: string) => {
    setDocketLoading(true);
    const qs = date ? `?date=${date}` : '';
    const res = await fetch(`/api/court/docket${qs}`, { headers: authHeader });
    const data = await res.json();
    if (data.success) setDocket(data.data);
    setDocketLoading(false);
  }, []);

  /* ── Fetch calendar schedules for month ── */
  const fetchCalendar = useCallback(async (year: number, month: number) => {
    setCalLoading(true);
    const start = new Date(year, month, 1).toISOString().split('T')[0];
    const end   = new Date(year, month + 1, 0).toISOString().split('T')[0];
    const res = await fetch(`/api/court/schedules?limit=200&offset=0`, { headers: authHeader });
    const data = await res.json();
    if (data.success) {
      setCalSchedules(data.data.filter((s: Schedule) => {
        const d = new Date(s.hearing_date);
        return d >= new Date(start) && d <= new Date(end + 'T23:59:59');
      }));
    }
    setCalLoading(false);
  }, []);

  /* ── Fetch hearings ── */
  const fetchHearings = useCallback(async (status: string) => {
    setHearingsLoading(true);
    const qs = status ? `?status=${status}&limit=100` : '?limit=100';
    const res = await fetch(`/api/court/schedules${qs}`, { headers: authHeader });
    const data = await res.json();
    if (data.success) setHearings(data.data);
    setHearingsLoading(false);
  }, []);

  /* ── Fetch slots ── */
  const fetchSlots = useCallback(async () => {
    setSlotsLoading(true);
    const res = await fetch('/api/court/availability?available_only=false', { headers: authHeader });
    const data = await res.json();
    if (data.success) setSlots(data.data);
    setSlotsLoading(false);
  }, []);

  useEffect(() => {
    if (!token) return;
    fetchDocket();
    fetchSlots();
    setLoading(false);
  }, [token]);

  useEffect(() => { if (tab === 'calendar') fetchCalendar(calYear, calMonth); }, [tab, calYear, calMonth]);
  useEffect(() => { if (tab === 'hearings') fetchHearings(statusFilter); }, [tab, statusFilter]);
  useEffect(() => { if (tab === 'availability') fetchSlots(); }, [tab]);

  /* ── Status update ── */
  async function updateStatus(id: string, status: string, extra?: object) {
    const res = await fetch(`/api/court/schedules/${id}/status`, {
      method: 'POST', headers: authHeader,
      body: JSON.stringify({ status, ...extra }),
    });
    const data = await res.json();
    return data;
  }

  /* ── Action dispatcher ── */
  function handleAction(action: 'start' | 'complete' | 'adjourn' | 'cancel' | 'extend' | 'decline', h: Schedule) {
    setError(''); setSuccess('');
    if (action === 'extend') { setExtendTarget(h); setExtendHours(h.duration_hours + 1); return; }
    if (action === 'decline') { setDeclineTarget(h); setDeclineReason(''); return; }
    if (action === 'adjourn') { setAdjournTarget(h); setAdjournReason(''); setAdjournNextDate(''); return; }
    // Immediate actions
    (async () => {
      const statusMap: Record<string, string> = { start: 'in_progress', complete: 'completed', cancel: 'cancelled' };
      const data = await updateStatus(h._id, statusMap[action]);
      if (data.success) { setSuccess(`Hearing marked as ${statusMap[action]}.`); fetchDocket(); fetchHearings(statusFilter); }
      else setError(data.message || 'Action failed');
    })();
  }

  /* ── Extend ── */
  async function handleExtend() {
    if (!extendTarget) return;
    setExtending(true); setError(''); setSuccess('');
    const res = await fetch(`/api/court/schedules/${extendTarget._id}/extend`, {
      method: 'POST', headers: authHeader,
      body: JSON.stringify({ duration_hours: extendHours }),
    });
    const data = await res.json();
    if (data.success) { setSuccess(`Extended to ${extendHours}h. Citizen notified.`); setExtendTarget(null); fetchDocket(); fetchHearings(statusFilter); }
    else setError(data.message || 'Extend failed');
    setExtending(false);
  }

  /* ── Decline ── */
  async function handleDecline() {
    if (!declineTarget || !declineReason.trim()) return;
    setDeclining(true); setError(''); setSuccess('');
    const res = await fetch(`/api/court/schedules/${declineTarget._id}/decline`, {
      method: 'POST', headers: authHeader,
      body: JSON.stringify({ decline_reason: declineReason }),
    });
    const data = await res.json();
    if (data.success) { setSuccess('Hearing declined. Citizen notified and slot freed.'); setDeclineTarget(null); setDeclineReason(''); fetchDocket(); fetchHearings(statusFilter); fetchSlots(); }
    else setError(data.message || 'Decline failed');
    setDeclining(false);
  }

  /* ── Adjourn ── */
  async function handleAdjourn() {
    if (!adjournTarget || !adjournReason.trim()) return;
    setAdjourning(true); setError(''); setSuccess('');
    const data = await updateStatus(adjournTarget._id, 'adjourned', {
      adjournment_reason: adjournReason,
      ...(adjournNextDate ? { next_hearing_date: adjournNextDate } : {}),
    });
    if (data.success) { setSuccess('Hearing adjourned. Citizen notified.'); setAdjournTarget(null); fetchDocket(); fetchHearings(statusFilter); }
    else setError(data.message || 'Adjourn failed');
    setAdjourning(false);
  }

  /* ── Create slot ── */
  async function handleCreateSlot() {
    if (!newSlot.date || !newSlot.court_name || !newSlot.court_room || !newSlot.slot_start) return;
    setCreatingSlot(true); setError(''); setSuccess('');
    const res = await fetch('/api/court/availability', {
      method: 'POST', headers: authHeader,
      body: JSON.stringify(newSlot),
    });
    const data = await res.json();
    if (data.success) { setSuccess('Slot created.'); setNewSlot({ ...newSlot, date: '' }); fetchSlots(); }
    else setError(data.message || 'Failed to create slot');
    setCreatingSlot(false);
  }

  async function handleDeleteSlot(slotId: string) {
    setError(''); setSuccess('');
    const res = await fetch(`/api/court/availability/${slotId}`, { method: 'DELETE', headers: authHeader });
    const data = await res.json();
    if (data.success) { setSuccess('Slot removed.'); fetchSlots(); }
    else setError(data.message || 'Failed to delete slot');
  }

  const handleLogout = () => { localStorage.clear(); router.push('/login'); };

  /* ─── Calendar helpers ─────────────────────────────────────────────────── */
  const calDays = () => {
    const first = new Date(calYear, calMonth, 1).getDay();
    const total = new Date(calYear, calMonth + 1, 0).getDate();
    return { first, total };
  };

  const hearingsByDay = (day: number) =>
    calSchedules.filter(s => new Date(s.hearing_date).getDate() === day);

  const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];

  /* ─── Today's summary stats ─────────────────────────────────────────────── */
  const todayCurrent  = docket.filter(s => s._position === 'current');
  const todayNext     = docket.filter(s => s._position === 'next');
  const todayUpcoming = docket.filter(s => !['current','next','past'].includes(s._position || ''));
  const todayDone     = docket.filter(s => s._position === 'past');
  const groupedSlots  = slots.reduce<Record<string, Slot[]>>((acc, s) => {
    const k = new Date(s.date).toLocaleDateString('en-LK', { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
    (acc[k] = acc[k] || []).push(s);
    return acc;
  }, {});

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-10 h-10 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  const NAV = [
    { key: 'today',        label: "Today's Docket", icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' },
    { key: 'calendar',     label: 'Calendar',       icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z' },
    { key: 'hearings',     label: 'All Hearings',   icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
    { key: 'availability', label: 'Manage Slots',   icon: 'M12 4v16m8-8H4' },
  ] as const;

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* ── Sidebar ──────────────────────────────────────────────────────────── */}
      <aside className={`fixed inset-y-0 left-0 w-72 bg-blue-950 flex flex-col z-50 transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 transition-transform duration-300`}>
        <div className="p-6 border-b border-white/10">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center overflow-hidden">
              <img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" />
            </div>
            <div>
              <span className="text-white font-bold text-xl block">ATPMS</span>
              <span className="text-blue-200/60 text-xs">Court Portal</span>
            </div>
          </div>
        </div>

        <div className="p-5 border-b border-white/10">
          <div className="flex items-center space-x-3">
            <div className="w-11 h-11 bg-blue-800 rounded-full flex items-center justify-center text-white font-bold text-lg">
              {user?.name?.charAt(0)?.toUpperCase() || 'S'}
            </div>
            <div>
              <div className="text-white font-semibold truncate max-w-[140px]">{user?.name || 'Staff'}</div>
              <div className="text-blue-200/60 text-xs capitalize">{user?.role?.replace('_', ' ')}</div>
            </div>
          </div>
        </div>

        {/* Live clock */}
        <div className="px-5 py-3 border-b border-white/10">
          <p className="text-blue-200/50 text-xs mb-0.5">
            {now.toLocaleDateString('en-LK', { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <p className="text-white font-mono text-2xl font-bold">
            {now.toLocaleTimeString('en-LK', { hour: '2-digit', minute: '2-digit' })}
          </p>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {NAV.map(n => (
            <button key={n.key} onClick={() => { setTab(n.key); setSidebarOpen(false); }}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm transition-colors text-left ${tab === n.key ? 'bg-white/15 text-white font-semibold' : 'text-blue-200/70 hover:bg-white/10'}`}>
              <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={n.icon} />
              </svg>
              <span>{n.label}</span>
              {n.key === 'today' && todayCurrent.length > 0 && (
                <span className="ml-auto bg-amber-500 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">{todayCurrent.length}</span>
              )}
            </button>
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
      </aside>

      {sidebarOpen && <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* ── Main ─────────────────────────────────────────────────────────────── */}
      <main className="flex-1 lg:ml-72 min-w-0">
        <header className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-blue-50">
              <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div>
              <h1 className="text-xl font-black text-blue-950">
                {tab === 'today' ? "Today's Court Docket" : tab === 'calendar' ? 'Hearing Calendar' : tab === 'hearings' ? 'All Hearings' : 'Manage Availability'}
              </h1>
              <p className="text-xs text-gray-500">
                {tab === 'today' ? now.toLocaleDateString('en-LK', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) :
                 tab === 'calendar' ? 'Click a date to view hearings' :
                 tab === 'hearings' ? 'Filter and manage all court hearings' : 'Add and manage available time slots'}
              </p>
            </div>
          </div>
          <button onClick={() => { fetchDocket(); fetchHearings(statusFilter); }}
            className="flex items-center gap-1.5 text-xs text-gray-500 border border-gray-200 px-3 py-1.5 rounded-lg hover:bg-gray-50">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
        </header>

        <div className="p-6 space-y-5">
          {error && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex justify-between">
              <span>{error}</span>
              <button onClick={() => setError('')} className="ml-3 text-red-400 font-bold">✕</button>
            </div>
          )}
          {success && (
            <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-700 text-sm flex justify-between">
              <span>{success}</span>
              <button onClick={() => setSuccess('')} className="ml-3 text-emerald-400 font-bold">✕</button>
            </div>
          )}

          {/* ══════════════ TODAY'S DOCKET ══════════════ */}
          {tab === 'today' && (
            <div className="space-y-5">
              {/* Summary stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: 'In Session', val: todayCurrent.length, cls: 'border-amber-300 bg-amber-50', tcls: 'text-amber-700' },
                  { label: 'Up Next',    val: todayNext.length,    cls: 'border-blue-200 bg-blue-50',   tcls: 'text-blue-700' },
                  { label: 'Upcoming',   val: todayUpcoming.length, cls: 'border-gray-200 bg-white',    tcls: 'text-gray-700' },
                  { label: 'Completed',  val: todayDone.length,    cls: 'border-emerald-200 bg-emerald-50', tcls: 'text-emerald-700' },
                ].map(s => (
                  <div key={s.label} className={`rounded-2xl border-2 p-4 text-center ${s.cls}`}>
                    <p className={`text-3xl font-black ${s.tcls}`}>{s.val}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
                  </div>
                ))}
              </div>

              {docketLoading ? (
                <div className="flex items-center justify-center py-16">
                  <div className="w-8 h-8 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : docket.length === 0 ? (
                <div className="bg-white rounded-2xl border border-gray-200 py-16 text-center">
                  <svg className="w-12 h-12 text-gray-300 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <p className="text-gray-400 font-semibold">No hearings scheduled for today</p>
                  <p className="text-gray-300 text-sm mt-1">Add availability slots so citizens can book hearings</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* In Session */}
                  {todayCurrent.length > 0 && (
                    <div>
                      <p className="text-xs font-bold text-amber-600 uppercase tracking-widest mb-2 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" /> Now In Session
                      </p>
                      <div className="space-y-3">
                        {todayCurrent.map(h => <HearingCard key={h._id} h={h} highlight="current" onAction={handleAction} />)}
                      </div>
                    </div>
                  )}

                  {/* Up Next */}
                  {todayNext.length > 0 && (
                    <div>
                      <p className="text-xs font-bold text-blue-600 uppercase tracking-widest mb-2">Up Next</p>
                      <div className="space-y-3">
                        {todayNext.map(h => <HearingCard key={h._id} h={h} highlight="next" onAction={handleAction} />)}
                      </div>
                    </div>
                  )}

                  {/* Upcoming queue */}
                  {todayUpcoming.length > 0 && (
                    <div>
                      <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Upcoming Today</p>
                      <div className="space-y-3">
                        {todayUpcoming.map(h => <HearingCard key={h._id} h={h} onAction={handleAction} />)}
                      </div>
                    </div>
                  )}

                  {/* Completed */}
                  {todayDone.length > 0 && (
                    <details className="group">
                      <summary className="cursor-pointer text-xs font-bold text-gray-300 uppercase tracking-widest mb-2 list-none flex items-center gap-2">
                        <svg className="w-3.5 h-3.5 group-open:rotate-90 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                        </svg>
                        Completed Today ({todayDone.length})
                      </summary>
                      <div className="mt-2 space-y-3 opacity-60">
                        {todayDone.map(h => <HearingCard key={h._id} h={h} onAction={handleAction} />)}
                      </div>
                    </details>
                  )}
                </div>
              )}
            </div>
          )}

          {/* ══════════════ CALENDAR ══════════════ */}
          {tab === 'calendar' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              {/* Calendar grid */}
              <div className="lg:col-span-2 bg-white rounded-2xl border border-gray-200 overflow-hidden">
                {/* Month nav */}
                <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                  <button onClick={() => { if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1); } else setCalMonth(m => m - 1); setSelectedDay(null); }}
                    className="p-2 rounded-lg hover:bg-gray-100 text-gray-600">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                    </svg>
                  </button>
                  <span className="font-black text-blue-950 text-lg">{MONTHS[calMonth]} {calYear}</span>
                  <button onClick={() => { if (calMonth === 11) { setCalMonth(0); setCalYear(y => y + 1); } else setCalMonth(m => m + 1); setSelectedDay(null); }}
                    className="p-2 rounded-lg hover:bg-gray-100 text-gray-600">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </button>
                </div>

                {calLoading ? (
                  <div className="flex items-center justify-center py-20">
                    <div className="w-8 h-8 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : (
                  <div className="p-4">
                    {/* Day headers */}
                    <div className="grid grid-cols-7 mb-2">
                      {['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map(d => (
                        <div key={d} className="text-center text-xs font-bold text-gray-400 py-1">{d}</div>
                      ))}
                    </div>
                    {/* Day cells */}
                    <div className="grid grid-cols-7 gap-1">
                      {Array.from({ length: calDays().first }).map((_, i) => <div key={`empty-${i}`} />)}
                      {Array.from({ length: calDays().total }).map((_, i) => {
                        const day = i + 1;
                        const dayHearings = hearingsByDay(day);
                        const isToday = new Date().getDate() === day && new Date().getMonth() === calMonth && new Date().getFullYear() === calYear;
                        const isSelected = selectedDay === day;
                        const hasActive = dayHearings.some(h => ['scheduled','in_progress'].includes(h.status));
                        return (
                          <button key={day} onClick={() => setSelectedDay(isSelected ? null : day)}
                            className={`relative aspect-square rounded-xl flex flex-col items-center justify-center text-sm transition-colors
                              ${isSelected ? 'bg-blue-950 text-white' :
                                isToday ? 'bg-blue-100 text-blue-900 font-bold' :
                                dayHearings.length > 0 ? 'bg-blue-50 hover:bg-blue-100 text-blue-900' :
                                'hover:bg-gray-100 text-gray-700'}`}>
                            <span className={`font-semibold ${isSelected ? 'text-white' : ''}`}>{day}</span>
                            {dayHearings.length > 0 && (
                              <div className="flex gap-0.5 mt-0.5">
                                {dayHearings.slice(0, 3).map((h, idx) => (
                                  <span key={idx} className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-white/70' : STATUS_CFG[h.status]?.dot || 'bg-gray-400'}`} />
                                ))}
                                {dayHearings.length > 3 && <span className={`text-xs ${isSelected ? 'text-white/70' : 'text-gray-400'}`}>+</span>}
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Legend */}
                <div className="px-5 pb-4 flex flex-wrap gap-4 text-xs text-gray-500 border-t border-gray-100 pt-3">
                  {Object.entries(STATUS_CFG).slice(0, 4).map(([k, v]) => (
                    <span key={k} className="flex items-center gap-1.5">
                      <span className={`w-2 h-2 rounded-full ${v.dot}`} />
                      {v.label}
                    </span>
                  ))}
                </div>
              </div>

              {/* Day detail panel */}
              <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100">
                  <h3 className="font-bold text-blue-950 text-sm">
                    {selectedDay
                      ? `${MONTHS[calMonth]} ${selectedDay}, ${calYear}`
                      : 'Select a day'}
                  </h3>
                  {selectedDay && (
                    <p className="text-xs text-gray-400">{hearingsByDay(selectedDay).length} hearing(s)</p>
                  )}
                </div>
                <div className="p-4 space-y-3 overflow-y-auto max-h-[520px]">
                  {!selectedDay ? (
                    <p className="text-gray-300 text-sm text-center py-8">Click a day on the calendar to view hearings</p>
                  ) : hearingsByDay(selectedDay).length === 0 ? (
                    <p className="text-gray-300 text-sm text-center py-8">No hearings on this day</p>
                  ) : (
                    hearingsByDay(selectedDay).sort((a, b) => a.hearing_time.localeCompare(b.hearing_time)).map(h => (
                      <div key={h._id} className="border border-gray-100 rounded-xl p-3 space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-mono text-gray-400">{h.case_number}</span>
                          <StatusBadge status={h.status} />
                        </div>
                        <p className="font-semibold text-gray-800 text-sm">{h.citizen_id?.name}</p>
                        <p className="text-xs text-gray-500">{h.hearing_time} · {h.duration_hours}h · {h.court_name}</p>
                        <p className="text-xs text-gray-400">{h.fine_id?.violation_name}</p>
                        {['scheduled','in_progress'].includes(h.status) && (
                          <div className="flex gap-1.5 pt-1 flex-wrap">
                            {h.status === 'scheduled' && (
                              <button onClick={() => handleAction('start', h)}
                                className="text-xs bg-amber-500 text-white font-bold px-2 py-0.5 rounded-lg">Start</button>
                            )}
                            {h.status === 'in_progress' && (
                              <button onClick={() => handleAction('complete', h)}
                                className="text-xs bg-emerald-600 text-white font-bold px-2 py-0.5 rounded-lg">Complete</button>
                            )}
                            <button onClick={() => handleAction('adjourn', h)}
                              className="text-xs border border-orange-300 text-orange-700 px-2 py-0.5 rounded-lg">Adjourn</button>
                            <button onClick={() => handleAction('extend', h)}
                              className="text-xs border border-blue-200 text-blue-700 px-2 py-0.5 rounded-lg">Extend</button>
                          </div>
                        )}
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ══════════════ ALL HEARINGS ══════════════ */}
          {tab === 'hearings' && (
            <div className="space-y-4">
              <div className="flex gap-2 flex-wrap">
                {['scheduled','in_progress','adjourned','completed','declined',''].map(s => (
                  <button key={s || 'all'} onClick={() => setStatusFilter(s)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      statusFilter === s ? 'bg-blue-950 text-white border-blue-950' : 'bg-white text-gray-600 border-gray-200 hover:border-blue-300'
                    }`}>
                    {s ? STATUS_CFG[s]?.label : 'All'}
                  </button>
                ))}
              </div>

              {hearingsLoading ? (
                <div className="flex items-center justify-center py-12">
                  <div className="w-8 h-8 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : hearings.length === 0 ? (
                <div className="bg-white rounded-2xl border border-gray-200 py-12 text-center">
                  <p className="text-gray-400 text-sm">No hearings found.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {hearings.map(h => <HearingCard key={h._id} h={h} onAction={handleAction} />)}
                </div>
              )}
            </div>
          )}

          {/* ══════════════ AVAILABILITY ══════════════ */}
          {tab === 'availability' && (
            <div className="space-y-5">
              <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                <div className="px-5 py-4 bg-blue-950 flex items-center gap-3">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  <p className="text-white font-bold text-sm">Add Availability Slot</p>
                </div>
                <div className="p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 mb-1.5">Date</label>
                    <input type="date" value={newSlot.date} min={new Date().toISOString().split('T')[0]}
                      onChange={e => setNewSlot({ ...newSlot, date: e.target.value })}
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 mb-1.5">Court Name</label>
                    <input type="text" value={newSlot.court_name} placeholder="e.g. Colombo Magistrate Court"
                      onChange={e => setNewSlot({ ...newSlot, court_name: e.target.value })}
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 mb-1.5">Court Room</label>
                    <input type="text" value={newSlot.court_room} placeholder="e.g. Room A"
                      onChange={e => setNewSlot({ ...newSlot, court_room: e.target.value })}
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 mb-1.5">Start Time</label>
                    <input type="time" value={newSlot.slot_start}
                      onChange={e => setNewSlot({ ...newSlot, slot_start: e.target.value })}
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 mb-1.5">Duration</label>
                    <select value={newSlot.duration_hours}
                      onChange={e => setNewSlot({ ...newSlot, duration_hours: Number(e.target.value) })}
                      className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300">
                      {[1, 2, 3, 4, 5, 6].map(h => <option key={h} value={h}>{h}h {h === 2 ? '(default)' : ''}</option>)}
                    </select>
                  </div>
                  <div className="flex items-end">
                    <button onClick={handleCreateSlot} disabled={creatingSlot || !newSlot.date || !newSlot.court_name || !newSlot.court_room}
                      className="w-full bg-blue-950 text-white font-bold py-2.5 rounded-xl hover:bg-blue-900 disabled:opacity-50 transition-colors text-sm">
                      {creatingSlot ? 'Creating…' : 'Add Slot'}
                    </button>
                  </div>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
                <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                  <h2 className="font-bold text-blue-950 text-sm">All Slots</h2>
                  <span className="text-xs text-gray-400">{slots.length} total · {slots.filter(s => s.is_available).length} available</span>
                </div>
                {slotsLoading ? (
                  <div className="flex items-center justify-center py-12">
                    <div className="w-8 h-8 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" />
                  </div>
                ) : slots.length === 0 ? (
                  <div className="text-center py-12 text-gray-400 text-sm">No slots yet. Add one above.</div>
                ) : (
                  <div className="divide-y divide-gray-100">
                    {Object.entries(groupedSlots).map(([dateLabel, daySlots]) => (
                      <div key={dateLabel}>
                        <div className="px-5 py-2 bg-gray-50">
                          <p className="text-xs font-bold text-gray-500 uppercase tracking-widest">{dateLabel}</p>
                        </div>
                        {daySlots.map(slot => (
                          <div key={slot._id} className={`px-5 py-3.5 flex items-center justify-between ${!slot.is_available ? 'bg-orange-50/40' : ''}`}>
                            <div className="flex items-center gap-4">
                              <div>
                                <p className="font-bold text-gray-800 text-sm">{slot.slot_start} – {slot.slot_end}</p>
                                <p className="text-xs text-gray-500">{slot.court_name} · {slot.court_room}</p>
                              </div>
                              <span className={`text-xs font-semibold border px-2 py-0.5 rounded-full ${slot.is_available ? 'bg-emerald-100 text-emerald-700 border-emerald-200' : 'bg-orange-100 text-orange-700 border-orange-200'}`}>
                                {slot.is_available ? 'Available' : 'Booked'}
                              </span>
                              <span className="text-xs text-gray-400 bg-gray-100 px-2 py-0.5 rounded-full">{slot.duration_hours}h</span>
                            </div>
                            {slot.is_available && (
                              <button onClick={() => handleDeleteSlot(slot._id)}
                                className="text-xs text-red-600 border border-red-200 px-3 py-1 rounded-lg hover:bg-red-50 font-semibold">
                                Remove
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ── Extend Modal ────────────────────────────────────────────────────── */}
      {extendTarget && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
            <h3 className="font-black text-blue-950 text-lg mb-1">Extend Hearing Duration</h3>
            <p className="text-sm text-gray-500 mb-5">Case: <span className="font-mono font-semibold">{extendTarget.case_number}</span> · Currently {extendTarget.duration_hours}h</p>
            <label className="block text-xs font-semibold text-gray-500 mb-2">New Duration (hours)</label>
            <select value={extendHours} onChange={e => setExtendHours(Number(e.target.value))}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm mb-5 focus:outline-none focus:ring-2 focus:ring-blue-300">
              {[2,3,4,5,6,7,8].filter(h => h > extendTarget.duration_hours).map(h => (
                <option key={h} value={h}>{h} hours</option>
              ))}
            </select>
            <div className="bg-blue-50 rounded-xl p-3 text-xs text-blue-700 mb-5">Citizen will be notified of the extended duration.</div>
            <div className="flex gap-3">
              <button onClick={() => setExtendTarget(null)} className="flex-1 border border-gray-200 text-gray-700 font-semibold py-2.5 rounded-xl hover:bg-gray-50">Cancel</button>
              <button onClick={handleExtend} disabled={extending}
                className="flex-1 bg-blue-950 text-white font-bold py-2.5 rounded-xl hover:bg-blue-900 disabled:opacity-50">
                {extending ? 'Extending…' : 'Confirm Extension'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Adjourn Modal ───────────────────────────────────────────────────── */}
      {adjournTarget && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
            <h3 className="font-black text-orange-700 text-lg mb-1">Adjourn Hearing</h3>
            <p className="text-sm text-gray-500 mb-4">Case: <span className="font-mono font-semibold">{adjournTarget.case_number}</span></p>
            <label className="block text-xs font-semibold text-gray-500 mb-1.5">Reason <span className="text-red-500">*</span></label>
            <textarea value={adjournReason} onChange={e => setAdjournReason(e.target.value)}
              placeholder="e.g. Judge unavailable, additional evidence required…"
              rows={3}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm mb-4 focus:outline-none focus:ring-2 focus:ring-orange-300" />
            <label className="block text-xs font-semibold text-gray-500 mb-1.5">Next Hearing Date (optional)</label>
            <input type="date" value={adjournNextDate} min={new Date().toISOString().split('T')[0]}
              onChange={e => setAdjournNextDate(e.target.value)}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm mb-5 focus:outline-none focus:ring-2 focus:ring-orange-300" />
            <div className="flex gap-3">
              <button onClick={() => setAdjournTarget(null)} className="flex-1 border border-gray-200 text-gray-700 font-semibold py-2.5 rounded-xl hover:bg-gray-50">Cancel</button>
              <button onClick={handleAdjourn} disabled={adjourning || !adjournReason.trim()}
                className="flex-1 bg-orange-600 text-white font-bold py-2.5 rounded-xl hover:bg-orange-700 disabled:opacity-50">
                {adjourning ? 'Adjourning…' : 'Confirm Adjourn'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Decline Modal ───────────────────────────────────────────────────── */}
      {declineTarget && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
            <h3 className="font-black text-red-700 text-lg mb-1">Decline Hearing</h3>
            <p className="text-sm text-gray-500 mb-4">Case: <span className="font-mono font-semibold">{declineTarget.case_number}</span></p>
            <div className="bg-red-50 border border-red-100 rounded-xl p-3 text-xs text-red-700 mb-4">
              The citizen will be notified. The slot will be freed for rebooking.
            </div>
            <label className="block text-xs font-semibold text-gray-500 mb-1.5">Reason <span className="text-red-500">*</span></label>
            <textarea value={declineReason} onChange={e => setDeclineReason(e.target.value)}
              placeholder="e.g. Court schedule conflict, judge unavailable…"
              rows={3}
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm mb-5 focus:outline-none focus:ring-2 focus:ring-red-300" />
            <div className="flex gap-3">
              <button onClick={() => { setDeclineTarget(null); setDeclineReason(''); }} className="flex-1 border border-gray-200 text-gray-700 font-semibold py-2.5 rounded-xl hover:bg-gray-50">Cancel</button>
              <button onClick={handleDecline} disabled={declining || !declineReason.trim()}
                className="flex-1 bg-red-600 text-white font-bold py-2.5 rounded-xl hover:bg-red-700 disabled:opacity-50">
                {declining ? 'Declining…' : 'Confirm Decline'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
