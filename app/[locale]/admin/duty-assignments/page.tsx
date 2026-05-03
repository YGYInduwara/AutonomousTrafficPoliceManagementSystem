'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import AdminSidebar from '@/components/AdminSidebar';
import dynamic from 'next/dynamic';
import type { PatrolAssignment } from '@/components/PatrolMap';

const PatrolMap = dynamic(() => import('@/components/PatrolMap'), {
  ssr: false,
  loading: () => (
    <div className="h-[480px] bg-gray-100 rounded-xl animate-pulse flex items-center justify-center text-gray-500 text-sm">
      Loading patrol map…
    </div>
  ),
});

// ── Types ─────────────────────────────────────────────────────────────────────
interface AssignedSession {
  location: string;
  latitude: number;
  longitude: number;
  start_time: string;
  end_time: string;
  officer1: { id: string; name: string; phone: string };
  officer2: { id: string; name: string; phone: string };
  risk_score: number;
  fines_count: number;
  sos_count: number;
  high_risk: boolean;
}

interface AlgorithmSummary {
  fines_analysed: number;
  sos_analysed: number;
  total_incidents: number;
  clusters_found: number;
  sessions_generated: number;
  sessions_assigned: number;
  patrol_date: string;
  days_of_history: number;
  officers_available: number;
}

interface SmartAssignResult {
  success: boolean;
  assignments_created: number;
  sessions_created: number;
  sessions: AssignedSession[];
  algorithm_summary: AlgorithmSummary;
  sms_results: { officer: string; success: boolean }[];
  message?: string;
}

interface ExistingDuty {
  _id: string;
  officer_name: string;
  officer_phone: string;
  buddy_officer_name?: string;
  buddy_officer_phone?: string;
  duty_location: string;
  latitude?: string;
  longitude?: string;
  duty_start_time: string;
  duty_end_time: string;
  high_risk_area: boolean;
  fines_in_area: number;
  sos_in_area?: number;
  session_number?: number;
  sms_sent: boolean;
  createdAt: string;
}

interface UniqueSession {
  key: string;
  ids: string[];
  duty: ExistingDuty; // representative record (officer1 perspective)
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function formatTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}
function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
}
function initials(name?: string) {
  if (!name) return '?';
  return name.split(' ').map(n => n[0] || '').join('').slice(0, 2).toUpperCase() || '?';
}

// Avatar colour from name hash
const AVATAR_COLORS = ['bg-blue-950', 'bg-indigo-700', 'bg-violet-700', 'bg-cyan-700', 'bg-teal-700'];
function avatarColor(name?: string) {
  if (!name) return AVATAR_COLORS[0];
  const hash = [...name].reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

export default function DutyAssignmentsPage() {
  const router = useRouter();
  const [token, setToken]     = useState('');
  const [user, setUser]       = useState<any>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Smart-assign state
  const [k, setK]                               = useState(5);
  const [days, setDays]                         = useState(90);
  const [sessionDurationH, setSessionDurationH] = useState(2);
  const [assigning, setAssigning]               = useState(false);
  const [result, setResult]                     = useState<SmartAssignResult | null>(null);
  const [assignError, setAssignError]           = useState('');
  const [showConfig, setShowConfig]             = useState(false);

  // Existing duties state
  const [existingDuties, setExistingDuties] = useState<ExistingDuty[]>([]);
  const [dutiesLoading, setDutiesLoading]   = useState(false);
  const [dutiesError, setDutiesError]       = useState('');
  const [activeTab, setActiveTab]           = useState<'assign' | 'schedule'>('assign');
  const [showMap, setShowMap]               = useState(false);
  const [deleting, setDeleting]             = useState('');

  useEffect(() => {
    const t        = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    if (!t || !userData) { router.push('/login'); return; }
    try {
      const u = JSON.parse(userData);
      if (u.role !== 'admin') { router.push('/login'); return; }
      setUser(u);
    } catch { router.push('/login'); return; }
    setToken(t);
    fetchExistingDuties(t);
  }, [router]);

  const fetchExistingDuties = async (tok: string) => {
    setDutiesLoading(true);
    setDutiesError('');
    try {
      const res = await fetch('/api/admin/duty-assignments', {
        headers: { Authorization: `Bearer ${tok}` },
      });
      const d = await res.json();
      if (d.success) setExistingDuties(d.assignments || []);
      else setDutiesError(d.error || 'Failed to load assignments.');
    } catch { setDutiesError('Network error.'); }
    finally { setDutiesLoading(false); }
  };

  const handleSmartAssign = async () => {
    setAssigning(true);
    setResult(null);
    setAssignError('');
    try {
      const res = await fetch('/api/admin/duty-assignments/smart-assign', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ k, days, session_duration_h: sessionDurationH }),
      });
      const d = await res.json();
      if (d.success) {
        setResult(d);
        fetchExistingDuties(token);
      } else {
        setAssignError(d.message || d.error || 'Assignment failed.');
      }
    } catch { setAssignError('Network error — could not reach the server.'); }
    finally { setAssigning(false); }
  };

  // Delete ALL records for a session (both officer records with the same location+time)
  const handleDeleteSession = async (sessionKey: string, primaryId: string) => {
    if (!confirm('Delete this patrol session for both assigned officers?')) return;
    const idsToDelete = existingDuties
      .filter(d => `${d.duty_location}|${d.duty_start_time}|${d.duty_end_time}` === sessionKey)
      .map(d => d._id);
    setDeleting(primaryId);
    try {
      await Promise.all(
        idsToDelete.map(id =>
          fetch(`/api/admin/duty-assignments/${id}`, {
            method: 'DELETE',
            headers: { Authorization: `Bearer ${token}` },
          })
        )
      );
      setExistingDuties(prev =>
        prev.filter(d => `${d.duty_location}|${d.duty_start_time}|${d.duty_end_time}` !== sessionKey)
      );
    } catch { /* silent */ }
    finally { setDeleting(''); }
  };

  // Deduplicate duties into unique sessions.
  // Each session creates 2 DB records (one per officer). We merge them so one card
  // always shows BOTH officers — even if buddy_officer_name wasn't saved on old records.
  const uniqueSessions = useMemo<UniqueSession[]>(() => {
    const map = new Map<string, UniqueSession>();
    for (const duty of existingDuties) {
      const key = `${duty.duty_location}|${duty.duty_start_time}|${duty.duty_end_time}`;
      if (!map.has(key)) {
        map.set(key, { key, ids: [duty._id], duty: { ...duty } });
      } else {
        const existing = map.get(key)!;
        existing.ids.push(duty._id);
        // Case 1: primary already has buddy data — nothing to do.
        // Case 2: primary has NO buddy data → infer from the paired record.
        //   The paired record's officer_name IS the buddy of the primary.
        if (!existing.duty.buddy_officer_name) {
          if (duty.buddy_officer_name) {
            // Paired record has buddy saved — use it directly
            existing.duty.buddy_officer_name  = duty.buddy_officer_name;
            existing.duty.buddy_officer_phone = duty.buddy_officer_phone;
          } else if (duty.officer_name && duty.officer_name !== existing.duty.officer_name) {
            // Neither record has buddy saved — infer from the other record's officer_name
            existing.duty.buddy_officer_name  = duty.officer_name;
            existing.duty.buddy_officer_phone = duty.officer_phone;
          }
        }
      }
    }
    return Array.from(map.values());
  }, [existingDuties]);

  // Group unique sessions by date for the schedule view
  const sessionsByDate = useMemo(() => {
    const groups = new Map<string, UniqueSession[]>();
    for (const s of uniqueSessions) {
      const dateKey = new Date(s.duty.duty_start_time).toDateString();
      if (!groups.has(dateKey)) groups.set(dateKey, []);
      groups.get(dateKey)!.push(s);
    }
    return Array.from(groups.entries()).sort(
      ([a], [b]) => new Date(a).getTime() - new Date(b).getTime()
    );
  }, [uniqueSessions]);

  // PatrolMap data from smart-assign result
  const patrolAssignments: PatrolAssignment[] = result?.sessions.map((s, i) => ({
    _id:            `session-${i}`,
    duty_location:  s.location,
    latitude:       String(s.latitude),
    longitude:      String(s.longitude),
    officer_name:   `${s.officer1.name} & ${s.officer2.name}`,
    high_risk_area: s.high_risk,
  })) ?? [];

  return (
    <div className="min-h-screen bg-[#f4f6fb] flex">
      <AdminSidebar
        user={user}
        sidebarOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onLogout={() => { localStorage.removeItem('token'); localStorage.removeItem('user'); router.push('/login'); }}
      />

      {/* Mobile sidebar toggle */}
      <button
        onClick={() => setSidebarOpen(true)}
        className="md:hidden fixed top-4 left-4 z-50 p-2 bg-blue-950 text-white rounded-xl shadow-lg"
      >
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      <main className="flex-1 md:ml-64 p-4 md:p-8">
        <div className="max-w-5xl mx-auto">

          {/* ── Page Header ──────────────────────────────────────────────── */}
          <div className="mb-8">
            <div className="flex items-center gap-3 mb-1">
              <div className="w-11 h-11 bg-blue-950 rounded-xl flex items-center justify-center shadow">
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                </svg>
              </div>
              <div>
                <h1 className="text-2xl font-bold text-blue-950 leading-tight">Patrol Duty Management</h1>
                <p className="text-gray-400 text-xs mt-0.5">
                  AI-powered assignment · K-Means clustering · Buddy pair allocation
                </p>
              </div>
            </div>
          </div>

          {/* ── Tab Bar ──────────────────────────────────────────────────── */}
          <div className="flex gap-1 mb-6 bg-white border border-gray-200 rounded-xl p-1 w-fit shadow-sm">
            {(['assign', 'schedule'] as const).map(tab => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`px-5 py-2 rounded-lg text-sm font-semibold transition-all ${
                  activeTab === tab
                    ? 'bg-blue-950 text-white shadow'
                    : 'text-gray-500 hover:text-blue-950 hover:bg-gray-50'
                }`}
              >
                {tab === 'assign' ? (
                  <span className="flex items-center gap-1.5">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                    Smart Assign
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                    Patrol Schedule
                    {uniqueSessions.length > 0 && (
                      <span className="ml-1 px-1.5 py-0.5 rounded-full text-xs font-bold bg-blue-100 text-blue-700">
                        {uniqueSessions.length}
                      </span>
                    )}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* ══════════════════════════════════════════════════════════════ */}
          {/* TAB: Smart Duty Assign                                         */}
          {/* ══════════════════════════════════════════════════════════════ */}
          {activeTab === 'assign' && (
            <div className="space-y-6">

              {/* Main assign card */}
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                {/* Gradient header */}
                <div className="bg-gradient-to-r from-blue-950 via-blue-900 to-blue-800 p-6">
                  <div className="flex items-center justify-between gap-4 flex-wrap">
                    <div>
                      <h2 className="text-white font-bold text-lg">AI Patrol Duty Assigner</h2>
                      <p className="text-blue-300 text-sm mt-0.5">
                        Analyses violation map + SOS alerts · K-Means clusters · Buddy pair assignment · SMS delivery
                      </p>
                    </div>
                    <button
                      onClick={() => setShowConfig(v => !v)}
                      className="flex items-center gap-1.5 px-3 py-2 bg-white/10 hover:bg-white/20 text-white text-sm font-medium rounded-xl border border-white/20 transition"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                          d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      Configure
                    </button>
                  </div>
                </div>

                {/* Config panel */}
                {showConfig && (
                  <div className="px-6 pt-5 pb-4 bg-slate-50 border-b border-slate-200">
                    <p className="text-xs font-bold text-blue-950 uppercase tracking-widest mb-4">Algorithm Parameters</p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                      {[
                        { label: 'Patrol Zones (K)', value: k, min: 2, max: 12, step: 1, display: String(k), setter: (v: number) => setK(v) },
                        { label: 'History (days)', value: days, min: 7, max: 365, step: 7, display: `${days}d`, setter: (v: number) => setDays(v) },
                        { label: 'Session Duration', value: sessionDurationH, min: 1, max: 4, step: 1, display: `${sessionDurationH}h`, setter: (v: number) => setSessionDurationH(v) },
                      ].map(item => (
                        <div key={item.label}>
                          <div className="flex items-center justify-between mb-2">
                            <label className="text-xs font-semibold text-gray-600">{item.label}</label>
                            <span className="text-sm font-bold text-blue-950 bg-blue-50 px-2 py-0.5 rounded-lg">{item.display}</span>
                          </div>
                          <input
                            type="range" min={item.min} max={item.max} step={item.step} value={item.value}
                            onChange={e => item.setter(Number(e.target.value))}
                            className="w-full accent-blue-950 h-1.5"
                          />
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 p-4 bg-blue-50 rounded-xl border border-blue-100 text-xs text-blue-800 space-y-1">
                      <p className="font-bold text-blue-900 mb-2">Algorithm pipeline:</p>
                      {[
                        `Collect fine records + SOS alerts from last ${days} days with GPS coordinates`,
                        `Apply K-Means++ clustering → ${k} incident hotspot zones`,
                        'Analyse timestamps per cluster → top-3 peak patrol hours',
                        'Generate patrol sessions for tomorrow at each peak hour',
                        `Assign buddy pairs (2 officers each) · max 3 sessions/officer · no time overlaps`,
                        'Send in-app notifications + SMS to each assigned officer',
                      ].map((step, i) => (
                        <p key={i}><span className="font-bold text-blue-600 mr-1">{i + 1}.</span>{step}</p>
                      ))}
                    </div>
                  </div>
                )}

                {/* Action button */}
                <div className="p-6">
                  <button
                    onClick={handleSmartAssign}
                    disabled={assigning}
                    className="w-full flex items-center justify-center gap-2.5 py-4 bg-blue-950 text-white font-bold text-base rounded-2xl hover:bg-blue-900 active:scale-[0.99] transition-all disabled:opacity-60 shadow-lg shadow-blue-950/25"
                  >
                    {assigning ? (
                      <>
                        <span className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Running AI Duty Assignment…
                      </>
                    ) : (
                      <>
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                        </svg>
                        Run Smart Duty Assignment
                      </>
                    )}
                  </button>

                  {assignError && (
                    <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 flex items-start gap-2">
                      <svg className="w-4 h-4 shrink-0 mt-0.5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      {assignError}
                    </div>
                  )}
                </div>
              </div>

              {/* ── Results ─────────────────────────────────────────────── */}
              {result && (
                <>
                  {/* Summary stats */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                    {[
                      { label: 'Patrol Sessions', value: result.sessions_created, icon: 'M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7', color: 'text-blue-950', bg: 'bg-blue-50', border: 'border-blue-100' },
                      { label: 'Officers Notified', value: result.assignments_created, icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z', color: 'text-emerald-700', bg: 'bg-emerald-50', border: 'border-emerald-100' },
                      { label: 'Hotspot Zones', value: result.algorithm_summary.clusters_found, icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z', color: 'text-violet-700', bg: 'bg-violet-50', border: 'border-violet-100' },
                      { label: 'Incidents Analysed', value: result.algorithm_summary.total_incidents, icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z', color: 'text-orange-700', bg: 'bg-orange-50', border: 'border-orange-100' },
                    ].map(s => (
                      <div key={s.label} className={`${s.bg} border ${s.border} rounded-2xl p-4 flex items-center gap-3`}>
                        <svg className={`w-8 h-8 ${s.color} opacity-60 shrink-0`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={s.icon} />
                        </svg>
                        <div>
                          <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                          <p className="text-xs text-gray-500 font-medium leading-tight">{s.label}</p>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Analysis info + SMS */}
                  <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-5">
                    <h3 className="font-bold text-blue-950 mb-4 flex items-center gap-2 text-sm uppercase tracking-wide">
                      <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                      </svg>
                      Algorithm Summary
                    </h3>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                      {[
                        { label: 'Fines analysed', value: result.algorithm_summary.fines_analysed },
                        { label: 'SOS alerts', value: result.algorithm_summary.sos_analysed },
                        { label: 'Officers available', value: result.algorithm_summary.officers_available },
                        { label: 'History period', value: `${result.algorithm_summary.days_of_history} days` },
                        { label: 'Sessions generated', value: result.algorithm_summary.sessions_generated },
                        { label: 'Patrol date', value: result.algorithm_summary.patrol_date },
                      ].map(item => (
                        <div key={item.label} className="bg-gray-50 rounded-xl px-3 py-3 border border-gray-100">
                          <p className="text-xs text-gray-400 font-semibold uppercase tracking-wide mb-0.5">{item.label}</p>
                          <p className="text-blue-950 font-bold">{item.value}</p>
                        </div>
                      ))}
                    </div>

                    {result.sms_results.length > 0 && (
                      <div className="mt-5 pt-5 border-t border-gray-100">
                        <p className="text-xs font-bold text-gray-400 uppercase tracking-wide mb-3">SMS Delivery Status</p>
                        <div className="flex flex-wrap gap-2">
                          {result.sms_results.map((s, i) => (
                            <span key={i} className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                              s.success
                                ? 'bg-green-50 text-green-700 border-green-200'
                                : 'bg-red-50 text-red-600 border-red-200'
                            }`}>
                              {s.success
                                ? <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
                                : <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" /></svg>
                              }
                              {s.officer}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Session cards */}
                  <div>
                    <h3 className="font-bold text-blue-950 mb-4 flex items-center gap-2">
                      <span className="w-5 h-5 bg-blue-950 text-white text-xs font-bold rounded flex items-center justify-center">
                        {result.sessions.length}
                      </span>
                      Generated Patrol Sessions — Buddy Pairs
                    </h3>
                    <div className="space-y-4">
                      {result.sessions.map((session, i) => (
                        <div key={i}
                          className={`bg-white rounded-2xl shadow-sm border overflow-hidden ${
                            session.high_risk ? 'border-red-200' : 'border-gray-100'
                          }`}>
                          {/* Session header strip */}
                          <div className={`px-5 py-3 flex items-center justify-between border-b ${
                            session.high_risk ? 'bg-red-50 border-red-100' : 'bg-blue-50 border-blue-100'
                          }`}>
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded-full bg-blue-950 text-white text-xs font-bold flex items-center justify-center">
                                {i + 1}
                              </span>
                              <p className="font-bold text-blue-950 text-sm">{session.location}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              {session.high_risk && (
                                <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs font-bold rounded-full border border-red-200">
                                  High Risk
                                </span>
                              )}
                              <span className="px-2 py-0.5 bg-white text-gray-500 text-xs font-medium rounded-full border border-gray-200">
                                {formatDate(session.start_time)}
                              </span>
                            </div>
                          </div>

                          <div className="p-5">
                            {/* Stats row */}
                            <div className="grid grid-cols-4 gap-3 mb-5">
                              {[
                                { label: 'Start', value: formatTime(session.start_time) },
                                { label: 'End', value: formatTime(session.end_time) },
                                { label: 'Fines', value: String(session.fines_count) },
                                { label: 'SOS', value: String(session.sos_count), alert: session.sos_count > 0 },
                              ].map(stat => (
                                <div key={stat.label} className="text-center bg-gray-50 rounded-xl py-2.5 border border-gray-100">
                                  <p className="text-xs text-gray-400 font-semibold uppercase mb-0.5">{stat.label}</p>
                                  <p className={`font-bold text-sm ${stat.alert ? 'text-red-600' : 'text-blue-950'}`}>
                                    {stat.value}
                                  </p>
                                </div>
                              ))}
                            </div>

                            {/* Buddy pair */}
                            <div className="flex items-center gap-2 mb-3">
                              <div className="h-px flex-1 bg-gray-100" />
                              <span className="text-xs font-bold text-gray-400 uppercase tracking-widest px-2">Buddy Pair</span>
                              <div className="h-px flex-1 bg-gray-100" />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              {[
                                { label: 'Officer 1', officer: session.officer1, role: 'Lead Officer' },
                                { label: 'Officer 2', officer: session.officer2, role: 'Buddy Partner' },
                              ].map(({ label, officer, role }) => (
                                <div key={label} className="flex items-center gap-3 bg-slate-50 rounded-xl p-3 border border-slate-100">
                                  <div className={`w-10 h-10 ${avatarColor(officer.name)} rounded-full flex items-center justify-center shrink-0 shadow-sm`}>
                                    <span className="text-white text-xs font-bold">{initials(officer.name)}</span>
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-xs text-gray-400 font-semibold">{role}</p>
                                    <p className="text-blue-950 font-bold text-sm truncate">{officer.name}</p>
                                    <p className="text-gray-400 text-xs font-mono">{officer.phone || 'No phone'}</p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Patrol Map */}
                  {patrolAssignments.length > 0 && (
                    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                      <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
                        <h3 className="font-bold text-blue-950 flex items-center gap-2 text-sm">
                          <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                              d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                          Patrol Zone Map
                        </h3>
                        <button
                          onClick={() => setShowMap(v => !v)}
                          className="text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 px-3 py-1.5 rounded-lg transition"
                        >
                          {showMap ? 'Hide Map' : 'Show Map'}
                        </button>
                      </div>
                      {showMap && (
                        <div className="p-4">
                          <PatrolMap assignments={patrolAssignments} />
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {/* ══════════════════════════════════════════════════════════════ */}
          {/* TAB: Patrol Schedule                                           */}
          {/* ══════════════════════════════════════════════════════════════ */}
          {activeTab === 'schedule' && (
            <div>
              {/* Schedule header bar */}
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="font-bold text-blue-950 text-lg">Patrol Schedule</h2>
                  {uniqueSessions.length > 0 && (
                    <p className="text-xs text-gray-400 mt-0.5">
                      {uniqueSessions.length} session{uniqueSessions.length !== 1 ? 's' : ''} · {uniqueSessions.filter(s => s.duty.high_risk_area).length} high-risk
                    </p>
                  )}
                </div>
                <button
                  onClick={() => fetchExistingDuties(token)}
                  disabled={dutiesLoading}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-blue-700 bg-white border border-blue-100 rounded-xl hover:bg-blue-50 transition disabled:opacity-50 shadow-sm"
                >
                  <svg className={`w-3.5 h-3.5 ${dutiesLoading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Refresh
                </button>
              </div>

              {/* Stats overview */}
              {uniqueSessions.length > 0 && (
                <div className="grid grid-cols-3 gap-4 mb-6">
                  {[
                    { label: 'Total Sessions', value: uniqueSessions.length, color: 'text-blue-950', bg: 'bg-blue-50 border-blue-100' },
                    { label: 'High Risk', value: uniqueSessions.filter(s => s.duty.high_risk_area).length, color: 'text-red-600', bg: 'bg-red-50 border-red-100' },
                    { label: 'Normal Zones', value: uniqueSessions.filter(s => !s.duty.high_risk_area).length, color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-100' },
                  ].map(stat => (
                    <div key={stat.label} className={`${stat.bg} border rounded-2xl p-4 text-center`}>
                      <p className={`text-2xl font-bold ${stat.color}`}>{stat.value}</p>
                      <p className="text-xs text-gray-500 font-medium mt-0.5">{stat.label}</p>
                    </div>
                  ))}
                </div>
              )}

              {dutiesError && (
                <div className="p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm mb-4">
                  {dutiesError}
                </div>
              )}

              {dutiesLoading ? (
                <div className="space-y-4">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="bg-white rounded-2xl h-32 animate-pulse border border-gray-100" />
                  ))}
                </div>
              ) : uniqueSessions.length === 0 ? (
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-14 text-center">
                  <div className="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-4">
                    <svg className="w-8 h-8 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                        d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                    </svg>
                  </div>
                  <p className="text-gray-600 font-semibold">No assignments yet.</p>
                  <p className="text-gray-400 text-sm mt-1">Run Smart Duty Assign to generate patrol duties.</p>
                </div>
              ) : (
                /* Group by date */
                <div className="space-y-8">
                  {sessionsByDate.map(([dateStr, sessions]) => (
                    <div key={dateStr}>
                      {/* Date group header */}
                      <div className="flex items-center gap-3 mb-3">
                        <div className="flex items-center gap-2 bg-blue-950 text-white text-xs font-bold px-3 py-1.5 rounded-full shadow-sm">
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                          {new Date(dateStr).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                        </div>
                        <span className="text-xs text-gray-400 font-medium">
                          {sessions.length} session{sessions.length !== 1 ? 's' : ''}
                        </span>
                      </div>

                      <div className="space-y-3">
                        {sessions.map((session, idx) => {
                          const duty = session.duty;
                          const sessionNum = duty.session_number || (idx + 1);
                          const isDeleting = deleting === session.ids[0];

                          return (
                            <div key={session.key}
                              className={`bg-white rounded-2xl shadow-sm border overflow-hidden transition-all ${
                                duty.high_risk_area ? 'border-red-200' : 'border-gray-100'
                              }`}>

                              {/* Top strip */}
                              <div className={`flex items-center justify-between px-5 py-3 border-b ${
                                duty.high_risk_area
                                  ? 'bg-gradient-to-r from-red-50 to-orange-50 border-red-100'
                                  : 'bg-gradient-to-r from-blue-50 to-slate-50 border-blue-100'
                              }`}>
                                <div className="flex items-center gap-2.5">
                                  <span className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 ${
                                    duty.high_risk_area ? 'bg-red-500' : 'bg-blue-950'
                                  }`}>
                                    {sessionNum}
                                  </span>
                                  <div>
                                    <p className="font-bold text-blue-950 text-sm leading-tight">{duty.duty_location}</p>
                                    <p className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
                                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                      </svg>
                                      {formatTime(duty.duty_start_time)} — {formatTime(duty.duty_end_time)}
                                    </p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                  {duty.high_risk_area && (
                                    <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs font-bold rounded-full border border-red-200">
                                      High Risk
                                    </span>
                                  )}
                                  {duty.sms_sent && (
                                    <span className="px-2 py-0.5 bg-green-50 text-green-700 text-xs font-semibold rounded-full border border-green-200 flex items-center gap-1">
                                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" /></svg>
                                      SMS Sent
                                    </span>
                                  )}
                                  <button
                                    onClick={() => handleDeleteSession(session.key, session.ids[0])}
                                    disabled={isDeleting}
                                    className="p-1.5 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-lg transition disabled:opacity-40"
                                    title="Delete session"
                                  >
                                    {isDeleting ? (
                                      <span className="w-4 h-4 border-2 border-red-400 border-t-transparent rounded-full animate-spin block" />
                                    ) : (
                                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                          d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                      </svg>
                                    )}
                                  </button>
                                </div>
                              </div>

                              <div className="p-4">
                                {/* Stats mini row */}
                                <div className="flex items-center gap-4 mb-4 text-xs text-gray-500">
                                  <span className="flex items-center gap-1">
                                    <svg className="w-3.5 h-3.5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                                    </svg>
                                    {duty.fines_in_area} fines in zone
                                  </span>
                                  {(duty.sos_in_area ?? 0) > 0 && (
                                    <span className="flex items-center gap-1 text-red-500 font-semibold">
                                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                      </svg>
                                      {duty.sos_in_area} SOS alert{(duty.sos_in_area ?? 0) > 1 ? 's' : ''}
                                    </span>
                                  )}
                                </div>

                                {/* Buddy pair — always shown */}
                                <div className="flex items-center gap-2 mb-3">
                                  <div className="h-px flex-1 bg-gray-100" />
                                  <span className="text-xs font-bold text-gray-400 uppercase tracking-widest px-2">Buddy Pair</span>
                                  <div className="h-px flex-1 bg-gray-100" />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                  {/* Officer 1 — main record */}
                                  <div className="flex items-center gap-3 bg-slate-50 rounded-xl p-3 border border-slate-100">
                                    <div className={`w-10 h-10 ${avatarColor(duty.officer_name)} rounded-full flex items-center justify-center shrink-0 shadow-sm`}>
                                      <span className="text-white text-xs font-bold">{initials(duty.officer_name)}</span>
                                    </div>
                                    <div className="min-w-0 flex-1">
                                      <p className="text-xs text-gray-400 font-semibold">Officer 1</p>
                                      <p className="text-blue-950 font-bold text-sm truncate">{duty.officer_name || '—'}</p>
                                      <p className="text-gray-400 text-xs font-mono">{duty.officer_phone || 'No phone'}</p>
                                    </div>
                                  </div>

                                  {/* Officer 2 — buddy */}
                                  <div className={`flex items-center gap-3 rounded-xl p-3 border ${
                                    duty.buddy_officer_name
                                      ? 'bg-blue-50 border-blue-100'
                                      : 'bg-gray-50 border-gray-100 opacity-60'
                                  }`}>
                                    {duty.buddy_officer_name ? (
                                      <>
                                        <div className={`w-10 h-10 ${avatarColor(duty.buddy_officer_name)} rounded-full flex items-center justify-center shrink-0 shadow-sm`}>
                                          <span className="text-white text-xs font-bold">{initials(duty.buddy_officer_name)}</span>
                                        </div>
                                        <div className="min-w-0 flex-1">
                                          <p className="text-xs text-blue-400 font-semibold">Officer 2 (Buddy)</p>
                                          <p className="text-blue-950 font-bold text-sm truncate">{duty.buddy_officer_name}</p>
                                          <p className="text-gray-400 text-xs font-mono">{duty.buddy_officer_phone || 'No phone'}</p>
                                        </div>
                                      </>
                                    ) : (
                                      <>
                                        <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center shrink-0">
                                          <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                                              d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                          </svg>
                                        </div>
                                        <p className="text-xs text-gray-400">No buddy assigned</p>
                                      </>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

        </div>
      </main>
    </div>
  );
}
