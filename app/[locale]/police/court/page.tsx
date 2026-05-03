'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface DocketEntry {
  _id: string;
  case_number: string;
  hearing_date: string;
  hearing_time: string;
  duration_hours: number;
  court_name: string;
  court_room?: string;
  status: string;
  decline_reason?: string;
  adjournment_reason?: string;
  next_hearing_date?: string;
  _position?: 'current' | 'next' | 'upcoming' | 'past';
  citizen_id: { name: string; nic?: string; phone: string; email: string };
  fine_id: { violation_name: string; fine_amount: number; driver_name: string; vehicle_number: string };
  vault_id: { vault_id: string };
}

const STATUS_CFG: Record<string, { label: string; cls: string; dot: string }> = {
  scheduled:   { label: 'Scheduled',   cls: 'bg-blue-100 text-blue-800 border-blue-200',       dot: 'bg-blue-500' },
  in_progress: { label: 'In Session',  cls: 'bg-amber-100 text-amber-800 border-amber-200',   dot: 'bg-amber-500' },
  adjourned:   { label: 'Adjourned',   cls: 'bg-orange-100 text-orange-800 border-orange-200', dot: 'bg-orange-500' },
  completed:   { label: 'Completed',   cls: 'bg-emerald-100 text-emerald-800 border-emerald-200', dot: 'bg-emerald-500' },
  cancelled:   { label: 'Cancelled',   cls: 'bg-gray-100 text-gray-500 border-gray-200',       dot: 'bg-gray-400' },
  declined:    { label: 'Declined',    cls: 'bg-red-100 text-red-700 border-red-200',          dot: 'bg-red-500' },
};

function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CFG[status] || { label: status, cls: 'bg-gray-100 text-gray-600 border-gray-200', dot: 'bg-gray-400' };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold border px-2.5 py-0.5 rounded-full ${cfg.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot} ${status === 'in_progress' ? 'animate-pulse' : ''}`} />
      {cfg.label}
    </span>
  );
}

function fmtDate(d: string | Date) {
  return new Date(d).toLocaleDateString('en-LK', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}

type RangeTab = 'today' | 'week' | 'all';

export default function PoliceCourt() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [rangeTab, setRangeTab] = useState<RangeTab>('today');

  const [todayEntries, setTodayEntries] = useState<DocketEntry[]>([]);
  const [weekEntries, setWeekEntries]   = useState<DocketEntry[]>([]);
  const [allEntries, setAllEntries]     = useState<DocketEntry[]>([]);
  const [loadingData, setLoadingData]   = useState(false);
  const [todaySummary, setTodaySummary] = useState<any>(null);

  const token      = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
  const authHeader = { Authorization: `Bearer ${token}` };

  // Auth
  useEffect(() => {
    if (!token) { router.push('/login'); return; }
    try {
      const u = localStorage.getItem('user');
      if (u) {
        const parsed = JSON.parse(u);
        if (parsed.role !== 'police') { router.push('/login'); return; }
        setUser(parsed);
      }
    } catch { /* ignore */ }
    setLoading(false);
  }, [token, router]);

  const fetchToday = useCallback(async () => {
    const res = await fetch('/api/court/docket?range=day', { headers: authHeader });
    const data = await res.json();
    if (data.success) { setTodayEntries(data.data); setTodaySummary(data.summary); }
  }, []);

  const fetchWeek = useCallback(async () => {
    const res = await fetch('/api/court/docket?range=week', { headers: authHeader });
    const data = await res.json();
    if (data.success) setWeekEntries(data.data);
  }, []);

  const fetchAll = useCallback(async () => {
    // All hearings linked to officer — reuse schedules with a broad query
    const res = await fetch('/api/court/docket?range=week&date=2020-01-01', { headers: authHeader });
    const data = await res.json();
    if (data.success) setAllEntries(data.data);
  }, []);

  useEffect(() => {
    if (!token) return;
    setLoadingData(true);
    Promise.all([fetchToday(), fetchWeek()]).finally(() => setLoadingData(false));
  }, [token]);

  useEffect(() => {
    if (rangeTab === 'all' && allEntries.length === 0) { setLoadingData(true); fetchAll().finally(() => setLoadingData(false)); }
  }, [rangeTab]);

  const handleLogout = () => { localStorage.clear(); router.push('/login'); };

  if (loading) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-10 h-10 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  const currentHearing = todayEntries.find(e => e._position === 'current' || e.status === 'in_progress');
  const nextHearing    = todayEntries.find(e => e._position === 'next');
  const queueHearings  = todayEntries.filter(e => e._position === 'upcoming');
  const doneHearings   = todayEntries.filter(e => e._position === 'past');

  const activeEntries = (rangeTab === 'today' ? todayEntries : rangeTab === 'week' ? weekEntries : allEntries);

  // Group week/all entries by date
  const grouped = activeEntries.reduce<Record<string, DocketEntry[]>>((acc, e) => {
    const key = new Date(e.hearing_date).toLocaleDateString('en-LK', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    (acc[key] = acc[key] || []).push(e);
    return acc;
  }, {});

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
              <span className="text-blue-200/60 text-xs">Police Portal</span>
            </div>
          </div>
        </div>

        <div className="p-5 border-b border-white/10">
          <div className="flex items-center space-x-3">
            <div className="w-11 h-11 bg-blue-800 rounded-full flex items-center justify-center text-white font-bold text-lg">
              {user?.name?.charAt(0)?.toUpperCase() || 'P'}
            </div>
            <div>
              <div className="text-white font-semibold truncate max-w-[140px]">{user?.name || 'Officer'}</div>
              <div className="text-blue-200/60 text-xs">Police Officer</div>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          <Link href="/police/dashboard" className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm text-blue-200/70 hover:bg-white/10 hover:text-white transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
            <span>Dashboard</span>
          </Link>
          <Link href="/police/records" className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm text-blue-200/70 hover:bg-white/10 hover:text-white transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span>Records</span>
          </Link>
          <div className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm bg-white/15 text-white font-semibold">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
            </svg>
            <span>Court Docket</span>
            {todaySummary?.current > 0 && (
              <span className="ml-auto bg-amber-500 text-white text-xs font-bold w-5 h-5 rounded-full flex items-center justify-center">{todaySummary.current}</span>
            )}
          </div>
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
              <h1 className="text-xl font-black text-blue-950">Court Docket</h1>
              <p className="text-xs text-gray-500">Cases from your fines currently in court proceedings</p>
            </div>
          </div>
          <button onClick={() => { fetchToday(); fetchWeek(); }}
            className="flex items-center gap-1.5 text-xs text-gray-500 border border-gray-200 px-3 py-1.5 rounded-lg hover:bg-gray-50">
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Refresh
          </button>
        </header>

        <div className="p-6 space-y-5">
          {/* ── Today's live status ── */}
          {todaySummary && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'In Session', val: todaySummary.current, cls: 'border-amber-300 bg-amber-50', tcls: 'text-amber-700' },
                { label: 'Up Next',    val: todaySummary.next,    cls: 'border-blue-200 bg-blue-50',   tcls: 'text-blue-700' },
                { label: 'Upcoming',   val: todaySummary.upcoming, cls: 'border-gray-200 bg-white',    tcls: 'text-gray-700' },
                { label: 'Completed',  val: todaySummary.completed, cls: 'border-emerald-200 bg-emerald-50', tcls: 'text-emerald-700' },
              ].map(s => (
                <div key={s.label} className={`rounded-2xl border-2 p-4 text-center ${s.cls}`}>
                  <p className={`text-3xl font-black ${s.tcls}`}>{s.val}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{s.label}</p>
                </div>
              ))}
            </div>
          )}

          {/* ── Active hearing highlight ── */}
          {currentHearing && (
            <div className="bg-amber-500 rounded-2xl p-5 shadow-lg">
              <div className="flex items-center gap-2 mb-3">
                <span className="w-3 h-3 rounded-full bg-white animate-pulse" />
                <span className="text-white font-black text-sm tracking-wide uppercase">Now In Session</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-white">
                <div>
                  <p className="text-amber-200/70 text-xs mb-0.5">Case</p>
                  <p className="font-black text-lg">{currentHearing.case_number}</p>
                  <p className="text-amber-100 text-sm">{currentHearing.citizen_id?.name}</p>
                </div>
                <div>
                  <p className="text-amber-200/70 text-xs mb-0.5">Court</p>
                  <p className="font-bold">{currentHearing.court_name}</p>
                  {currentHearing.court_room && <p className="text-amber-100 text-sm">{currentHearing.court_room}</p>}
                </div>
                <div>
                  <p className="text-amber-200/70 text-xs mb-0.5">Time & Duration</p>
                  <p className="font-bold">{currentHearing.hearing_time}</p>
                  <p className="text-amber-100 text-sm">{currentHearing.duration_hours} hour(s)</p>
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-amber-400/50">
                <p className="text-amber-100 text-xs">{currentHearing.fine_id?.violation_name} · Vehicle: {currentHearing.fine_id?.vehicle_number} · LKR {currentHearing.fine_id?.fine_amount?.toLocaleString()}</p>
              </div>
            </div>
          )}

          {/* ── Next hearing ── */}
          {nextHearing && (
            <div className="bg-blue-950 rounded-2xl p-4 flex items-center justify-between">
              <div>
                <p className="text-blue-300 text-xs font-bold uppercase tracking-wide mb-1">Up Next</p>
                <p className="text-white font-bold">{nextHearing.case_number} — {nextHearing.citizen_id?.name}</p>
                <p className="text-blue-300 text-sm">{nextHearing.hearing_time} · {nextHearing.court_name}{nextHearing.court_room ? ', ' + nextHearing.court_room : ''}</p>
              </div>
              <StatusBadge status={nextHearing.status} />
            </div>
          )}

          {/* ── Range tabs ── */}
          <div className="flex gap-2">
            {(['today','week','all'] as RangeTab[]).map(r => (
              <button key={r} onClick={() => setRangeTab(r)}
                className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${rangeTab === r ? 'bg-blue-950 text-white border-blue-950' : 'bg-white text-gray-600 border-gray-200 hover:border-blue-300'}`}>
                {r === 'today' ? "Today" : r === 'week' ? 'Next 7 Days' : 'All Cases'}
              </button>
            ))}
          </div>

          {/* ── Docket list ── */}
          {loadingData ? (
            <div className="flex items-center justify-center py-12">
              <div className="w-8 h-8 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : activeEntries.length === 0 ? (
            <div className="bg-white rounded-2xl border border-gray-200 py-16 text-center">
              <svg className="w-14 h-14 text-gray-200 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
              </svg>
              <p className="text-gray-400 font-semibold">No court cases found</p>
              <p className="text-gray-300 text-sm mt-1">
                {rangeTab === 'today' ? 'None of your cases have hearings today' : 'No hearings in this period'}
              </p>
            </div>
          ) : rangeTab === 'today' ? (
            /* Today — show sections */
            <div className="space-y-4">
              {/* Queue */}
              {queueHearings.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">Today's Queue</p>
                  <div className="space-y-3">
                    {queueHearings.map(e => <DocketCard key={e._id} entry={e} />)}
                  </div>
                </div>
              )}
              {/* Done */}
              {doneHearings.length > 0 && (
                <details className="group">
                  <summary className="cursor-pointer text-xs font-bold text-gray-300 uppercase tracking-widest mb-2 list-none flex items-center gap-2">
                    <svg className="w-3.5 h-3.5 group-open:rotate-90 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                    Completed ({doneHearings.length})
                  </summary>
                  <div className="mt-2 space-y-3 opacity-60">
                    {doneHearings.map(e => <DocketCard key={e._id} entry={e} />)}
                  </div>
                </details>
              )}
              {todayEntries.length === 0 && (
                <div className="bg-white rounded-2xl border border-gray-200 py-12 text-center text-gray-400 text-sm">
                  No hearings today for your cases.
                </div>
              )}
            </div>
          ) : (
            /* Week / All — grouped by date */
            <div className="space-y-5">
              {Object.entries(grouped).map(([dateLabel, entries]) => (
                <div key={dateLabel}>
                  <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">{dateLabel}</p>
                  <div className="space-y-3">
                    {entries.sort((a,b) => a.hearing_time.localeCompare(b.hearing_time)).map(e => <DocketCard key={e._id} entry={e} />)}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

/* ─── DocketCard ─────────────────────────────────────────────────────────── */
function DocketCard({ entry }: { entry: DocketEntry }) {
  return (
    <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
      <div className="px-5 py-3.5 flex items-center justify-between border-b border-gray-100">
        <div className="flex items-center gap-3 flex-wrap">
          <span className="text-xs font-mono text-gray-400 bg-gray-100 px-2 py-0.5 rounded">{entry.case_number}</span>
          <StatusBadge status={entry.status} />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-gray-400 hidden sm:block">{entry.hearing_time} · {entry.duration_hours}h</span>
        </div>
      </div>
      <div className="px-5 py-4 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
        <div>
          <p className="text-xs text-gray-400 mb-0.5">Defendant</p>
          <p className="font-semibold text-gray-800">{entry.citizen_id?.name}</p>
          <p className="text-xs text-gray-500">{entry.citizen_id?.phone}</p>
        </div>
        <div>
          <p className="text-xs text-gray-400 mb-0.5">Date & Time</p>
          <p className="font-semibold text-gray-800">{fmtDate(entry.hearing_date)}</p>
          <p className="text-xs text-gray-500">{entry.hearing_time} · {entry.duration_hours}h</p>
        </div>
        <div>
          <p className="text-xs text-gray-400 mb-0.5">Court</p>
          <p className="font-semibold text-gray-800">{entry.court_name}</p>
          {entry.court_room && <p className="text-xs text-gray-500">{entry.court_room}</p>}
        </div>
        <div>
          <p className="text-xs text-gray-400 mb-0.5">Violation</p>
          <p className="font-semibold text-gray-800">{entry.fine_id?.violation_name}</p>
          <p className="text-xs text-gray-500">LKR {entry.fine_id?.fine_amount?.toLocaleString()}</p>
        </div>
      </div>
      {entry.vehicle_number && (
        <div className="px-5 pb-3 flex items-center gap-4 text-xs text-gray-400">
          <span>Vehicle: <span className="font-mono font-semibold text-gray-600">{entry.fine_id?.vehicle_number}</span></span>
        </div>
      )}
      {entry.decline_reason && (
        <div className="px-5 pb-3">
          <p className="text-xs text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
            <span className="font-semibold">Declined:</span> {entry.decline_reason}
          </p>
        </div>
      )}
      {entry.adjournment_reason && (
        <div className="px-5 pb-3">
          <p className="text-xs text-orange-600 bg-orange-50 border border-orange-100 rounded-lg px-3 py-2">
            <span className="font-semibold">Adjourned:</span> {entry.adjournment_reason}
            {entry.next_hearing_date && ` — Next: ${fmtDate(entry.next_hearing_date)}`}
          </p>
        </div>
      )}
    </div>
  );
}
