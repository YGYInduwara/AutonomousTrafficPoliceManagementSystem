'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';

const PatrolMap = dynamic(() => import('@/components/PatrolMap'), { ssr: false });

/* ────────────────────────── Types ────────────────────────── */

interface OfficerInfo {
  name: string;
  phone: string;
}

interface DutyRecord {
  _id?: string;
  officers: OfficerInfo[];
  centroidLat: number;
  centroidLng: number;
  locationName: string;
  patrolRadius: number;
  timeWindow: string;
  time?: string;
  assignedDate?: string;
  createdAt?: string;
}

/* ────────────────────────── Nav Items ────────────────────── */

const menuItems = [
  { name: 'Dashboard', href: '/admin/dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
  { name: 'Manage Officers', href: '/admin/policemans', icon: 'M12 4.354a4 4 0 110 5.292M15 21H3a6 6 0 010-12h12a6 6 0 010 12z' },
  { name: 'Manage Lawyers', href: '/admin/lawyers', icon: 'M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3' },
  { name: 'Manage Fines', href: '/admin/fines', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
  { name: 'All Fines', href: '/admin/all-fines', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
  { name: 'Violation Map', href: '/admin/locations', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z' },
  { name: 'Duty Assignments', href: '/admin/duty-assignments', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z', active: true },
  { name: 'Patrol History', href: '/admin/duty-history', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
];

/* ────────────────────────── Component ────────────────────── */

export default function DutyAssignmentsPage() {
  const router = useRouter();

  /* Auth */
  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);

  /* Data */
  const [duties, setDuties] = useState<DutyRecord[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  /* AI loading status cycling */
  const [aiStatusIdx, setAiStatusIdx] = useState(0);
  const aiStatusMessages = [
    'Analysing historical fine data…',
    'Detecting peak violation hours…',
    'Running K-Means clustering…',
    'Identifying spatial hotspots…',
    'Pairing officers (Buddy System)…',
    'Applying workload constraints…',
    'Creating duty assignments…',
  ];

  useEffect(() => {
    if (!generating) return;
    const interval = setInterval(() => {
      setAiStatusIdx((prev) => (prev + 1) % aiStatusMessages.length);
    }, 1800);
    return () => clearInterval(interval);
  }, [generating, aiStatusMessages.length]);

  /* UI */
  const [sidebarOpen, setSidebarOpen] = useState(false);

  /* ───── Auth check ───── */
  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');

    if (!token || !userData) {
      router.push('/login');
      return;
    }

    try {
      const parsed = JSON.parse(userData);
      if (parsed.role !== 'admin') {
        router.push('/login');
        return;
      }
      setUser(parsed);
    } catch {
      router.push('/login');
    } finally {
      setAuthLoading(false);
    }
  }, [router]);

  /* ───── Fetch existing duties (GET) ───── */
  const fetchDuties = useCallback(async () => {
    setDataLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/duty-assignments', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setDuties(data.assignments || []);
      }
    } catch {
      // silent – empty data is fine on initial load
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading) fetchDuties();
  }, [authLoading, fetchDuties]);

  /* ───── Run K-Means Smart Assignment (POST) ───── */
  const handleGenerate = async () => {
    setGenerating(true);
    setAiStatusIdx(0);
    setError('');
    setSuccessMsg('');

    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/duty-assignments/smart-assign', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        setError(data.error || 'Algorithm failed. Check server logs.');
        return;
      }

      const s = data.summary;
      const a = data.algorithm;
      const peakHrs = (a?.peakHoursIdentified || []).length;
      setSuccessMsg(
        `✅ Smart Duty Assignment Complete! — ${s?.dutiesCreated || 0} duties created across ${a?.hotspotClustersFound || 0} K-Means clusters · ${peakHrs} peak hour${peakHrs !== 1 ? 's' : ''} targeted · ${s?.activeOfficers || 0} officers · ${s?.hotspotsSkipped || 0} skipped`
      );

      // Re-fetch to update map + table
      await fetchDuties();
    } catch (err: any) {
      setError(err.message || 'Network error – server unreachable.');
    } finally {
      setGenerating(false);
    }
  };

  /* ───── Logout ───── */
  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/login');
  };

  const formatDate = (d?: string) =>
    d
      ? new Date(d).toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
      : '—';

  /**
   * Format time for display in AM/PM range.
   * Handles: AM/PM strings (pass-through), raw numbers (legacy), empty values.
   */
  const formatTime = (timeVal?: string | number): string => {
    if (!timeVal) return '-';
    // Already formatted AM/PM string (e.g. "02:00 PM - 03:00 PM")
    if (typeof timeVal === 'string' && (timeVal.includes('AM') || timeVal.includes('PM'))) {
      return timeVal;
    }
    // Raw hour number from older records (e.g. 14 or "14")
    const hour = parseInt(String(timeVal));
    if (isNaN(hour)) return String(timeVal);
    const startAmPm = hour >= 12 ? 'PM' : 'AM';
    const endHour = (hour + 1) % 24;
    const endAmPm = endHour >= 12 ? 'PM' : 'AM';
    const formattedStart = hour % 12 || 12;
    const formattedEnd = endHour % 12 || 12;
    return `${String(formattedStart).padStart(2, '0')}:00 ${startAmPm} - ${String(formattedEnd).padStart(2, '0')}:00 ${endAmPm}`;
  };

  /**
   * Convert a 24h time string like "01:00" to "01:00 AM".
   */
  const to12h = (t: string): string => {
    const hour = parseInt(t.split(':')[0]);
    if (isNaN(hour)) return t;
    const period = hour >= 12 ? 'PM' : 'AM';
    const h12 = hour % 12 || 12;
    return `${String(h12).padStart(2, '0')}:00 ${period}`;
  };

  /**
   * Format a 24h time window to 12h AM/PM.
   * "01:00 – 02:00" → "01:00 AM – 02:00 AM"
   * Already AM/PM? Pass through.
   */
  const formatTimeWindow = (tw?: string): string => {
    if (!tw) return '-';
    if (tw.includes('AM') || tw.includes('PM')) return tw;
    const parts = tw.split(/\s*[–-]\s*/);
    if (parts.length === 2) {
      return `${to12h(parts[0].trim())} – ${to12h(parts[1].trim())}`;
    }
    return to12h(tw);
  };

  /* ───── Auth loading ───── */
  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-950 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-blue-950 font-semibold">Loading...</p>
        </div>
      </div>
    );
  }

  /* ────────────────────── Render ─────────────────────── */
  return (
    <div className="flex h-screen bg-gray-50">
      {/* ========== Sidebar ========== */}
      <aside
        className={`${sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          } fixed left-0 top-0 h-screen w-64 bg-blue-950 text-white shadow-lg transition-transform duration-300 z-40 lg:translate-x-0 lg:relative`}
      >
        <div className="p-6 border-b border-blue-800">
          <h1 className="text-2xl font-bold">Admin Panel</h1>
          <p className="text-blue-200 text-sm">Traffic Management System</p>
        </div>
        <nav className="p-6 space-y-2">
          {menuItems.map((item, i) => (
            <Link
              key={i}
              href={item.href}
              className={`flex items-center space-x-3 px-4 py-3 rounded-lg transition ${item.active
                ? 'bg-blue-800 text-white'
                : 'text-blue-100 hover:bg-blue-800'
                }`}
            >
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
                <path d={item.icon} />
              </svg>
              <span className="font-medium">{item.name}</span>
            </Link>
          ))}
        </nav>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ========== Main ========== */}
      <main className="flex-1 overflow-auto">
        <div className="max-w-7xl mx-auto p-4 md:p-8">
          {/* ── Hero Header ── */}
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-900 p-8 md:p-10 mb-8 shadow-xl">
            <div className="absolute -top-10 -right-10 w-40 h-40 bg-white/5 rounded-full" />
            <div className="absolute -bottom-6 -left-6 w-28 h-28 bg-white/5 rounded-full" />

            <div className="relative flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <button
                  onClick={() => setSidebarOpen(!sidebarOpen)}
                  className="lg:hidden p-2 rounded-lg bg-white/10 hover:bg-white/20 transition"
                >
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                  </svg>
                </button>
                <div>
                  <h1 className="text-3xl md:text-4xl font-bold text-white tracking-tight">
                    Unified Command Center
                  </h1>
                  {/* <p className="text-blue-200 mt-2 text-sm md:text-base">
                    Weighted K-Means · EPDO Replication · Buddy System · Patrol Zones · SMS Alerts
                  </p> */}
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={handleGenerate}
                  disabled={generating}
                  className="group relative inline-flex items-center gap-2.5 px-7 py-3.5 bg-white text-blue-950 font-bold rounded-xl shadow-lg hover:shadow-xl hover:scale-[1.02] active:scale-[0.98] transition-all duration-200 disabled:opacity-70 disabled:cursor-not-allowed disabled:hover:scale-100 text-sm"
                >
                  {generating ? (
                    <>
                      <svg className="w-5 h-5 animate-spin" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                      </svg>
                      <span className="inline-block min-w-[200px] text-left transition-all duration-300">
                        {aiStatusMessages[aiStatusIdx]}
                      </span>
                    </>
                  ) : (
                    <>
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                      </svg>
                      Run K-Means Assignment
                    </>
                  )}
                </button>
                <button
                  onClick={handleLogout}
                  className="px-5 py-3.5 bg-white/10 backdrop-blur text-white border border-white/20 rounded-xl hover:bg-white/20 transition font-semibold text-sm whitespace-nowrap"
                >
                  Logout
                </button>
              </div>
            </div>
          </div>

          {/* ── Success Banner ── */}
          {successMsg && (
            <div className="mb-6 flex items-center gap-3 p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-800 shadow-sm">
              <svg className="w-5 h-5 text-emerald-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <p className="text-sm font-medium">{successMsg}</p>
              <button onClick={() => setSuccessMsg('')} className="ml-auto text-emerald-400 hover:text-emerald-600">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          )}

          {/* ── Error Banner ── */}
          {error && (
            <div className="mb-6 flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-red-800 shadow-sm">
              <svg className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <p className="font-semibold">Algorithm Error</p>
                <p className="text-sm mt-0.5">{error}</p>
              </div>
              <button onClick={() => setError('')} className="ml-auto text-red-400 hover:text-red-600">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          )}

          {/* ═══════════ TOP: Live Patrol Map ═══════════ */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden mb-8">
            <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-blue-950 flex items-center gap-2">
                  <span className="inline-block w-2.5 h-2.5 bg-emerald-400 rounded-full animate-pulse" />
                  Live Patrol Zone Map
                </h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  Road networks = actual streets within 500m · Click markers for zone details
                </p>
              </div>
              <div className="hidden sm:flex items-center gap-4 text-xs text-gray-500">
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-8 h-0.5 bg-red-500 rounded" />
                  Road Network
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-3 h-3 rounded-full border border-dashed border-red-300 bg-red-100/30" />
                  500m Boundary
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="inline-block w-3 h-3 rounded-full bg-blue-600" />
                  Centroid
                </span>
                <span className="px-2.5 py-1 bg-blue-50 text-blue-700 rounded-full font-semibold">
                  {duties.length} zone{duties.length !== 1 && 's'}
                </span>
              </div>
            </div>

            {dataLoading ? (
              <div className="h-[500px] flex items-center justify-center bg-gradient-to-br from-blue-50 to-indigo-50">
                <div className="text-center">
                  <div className="w-10 h-10 border-4 border-blue-950 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                  <p className="text-blue-950 font-semibold text-sm">Loading map data…</p>
                </div>
              </div>
            ) : duties.length === 0 ? (
              <div className="h-[500px] flex items-center justify-center bg-gradient-to-br from-gray-50 to-blue-50/30">
                <div className="text-center max-w-sm">
                  <div className="mx-auto w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center mb-4">
                    <svg className="w-8 h-8 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l5.447 2.724A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                    </svg>
                  </div>
                  <h3 className="text-lg font-bold text-gray-800 mb-1">No Patrol Zones</h3>
                  <p className="text-sm text-gray-500">
                    Click <span className="font-semibold text-blue-950">Diutes Assignment</span> to generate patrol zones and visualize them here.
                  </p>
                </div>
              </div>
            ) : (
              <div style={{ height: '500px' }}>
                <PatrolMap assignments={duties} />
              </div>
            )}
          </div>

          {/* ═══════════ BOTTOM: Duty Log Table ═══════════ */}
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-blue-950">Duty Log</h2>
                <p className="text-xs text-gray-500 mt-0.5">
                  All patrol zone assignments most recent first
                </p>
              </div>
              <Link
                href="/admin/duty-history"
                className="text-xs text-blue-700 hover:text-blue-900 font-semibold transition whitespace-nowrap"
              >
                Full History →
              </Link>
            </div>

            {dataLoading ? (
              /* Loading skeleton */
              <div className="p-6 space-y-4">
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="flex items-center gap-4 animate-pulse">
                    <div className="w-20 h-4 bg-gray-200 rounded" />
                    <div className="w-40 h-4 bg-gray-200 rounded" />
                    <div className="w-32 h-4 bg-gray-200 rounded" />
                    <div className="w-24 h-4 bg-gray-200 rounded" />
                  </div>
                ))}
              </div>
            ) : duties.length === 0 ? (
              <div className="p-12 text-center text-gray-400">
                <p className="text-sm">No patrol records to display.</p>
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-blue-950 text-white">
                        <th className="px-6 py-3.5 text-left font-semibold tracking-wide text-xs uppercase">
                          Date
                        </th>
                        <th className="px-6 py-3.5 text-left font-semibold tracking-wide text-xs uppercase">
                          Location
                        </th>
                        <th className="px-6 py-3.5 text-left font-semibold tracking-wide text-xs uppercase">
                          Assigned Buddies
                        </th>
                        <th className="px-6 py-3.5 text-left font-semibold tracking-wide text-xs uppercase">
                          Time Window
                        </th>
                        <th className="px-6 py-3.5 text-left font-semibold tracking-wide text-xs uppercase">
                          Zone
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {duties.map((d, idx) => (
                        <tr key={d._id || idx} className="hover:bg-blue-50/40 transition-colors duration-150">
                          {/* Date */}
                          <td className="px-6 py-4 whitespace-nowrap">
                            <p className="font-medium text-gray-900 text-xs">
                              {d.assignedDate || formatDate(d.createdAt)}
                            </p>
                          </td>

                          {/* Location */}
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-2">
                              <svg className="w-4 h-4 text-red-500 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 110-5 2.5 2.5 0 010 5z" />
                              </svg>
                              <div>
                                <p className="font-medium text-gray-900 text-sm truncate max-w-[200px]">
                                  {d.locationName || 'Unknown Location'}
                                </p>
                                <p className="font-mono text-xs text-gray-400">
                                  {d.centroidLat?.toFixed(4)}, {d.centroidLng?.toFixed(4)}
                                </p>
                              </div>
                            </div>
                          </td>

                          {/* Buddies */}
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-1">
                              {(d.officers || []).map((o, oi) => (
                                <div key={oi} className="flex items-center gap-1.5 mr-3">
                                  <div className={`w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-white text-xs font-bold ${oi === 0 ? 'bg-gradient-to-br from-blue-600 to-indigo-700' : 'bg-gradient-to-br from-emerald-600 to-teal-700'}`}>
                                    {o.name?.charAt(0).toUpperCase()}
                                  </div>
                                  <span className="text-xs font-medium text-gray-700 truncate max-w-[80px]">{o.name}</span>
                                </div>
                              ))}
                            </div>
                          </td>

                          {/* Time Window */}
                          <td className="px-6 py-4">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                              {formatTime(d.time) !== '-' ? formatTime(d.time) : formatTimeWindow(d.timeWindow)}
                            </span>
                          </td>

                          {/* Zone */}
                          <td className="px-6 py-4">
                            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                              {d.patrolRadius}m
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Footer */}
                <div className="px-6 py-3 bg-gray-50/50 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                  <p>
                    <span className="font-semibold text-gray-700">{duties.length}</span> patrol zone{duties.length !== 1 && 's'}
                  </p>
                  <p className="flex items-center gap-1">
                    <span className="inline-block w-2 h-2 rounded-full bg-emerald-400" />
                    Buddy System (2 officers per zone)
                  </p>
                </div>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
