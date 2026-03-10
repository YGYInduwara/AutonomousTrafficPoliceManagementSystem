'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';

const OfficerDutyMap = dynamic(() => import('@/components/OfficerDutyMap'), {
  ssr: false,
  loading: () => (
    <div className="h-72 bg-gray-100 rounded-xl animate-pulse flex items-center justify-center text-gray-500 text-sm">
      Loading map…
    </div>
  ),
});

interface Duty {
  _id: string;
  duty_location: string;
  latitude?: string;
  longitude?: string;
  duty_start_time: string;
  duty_end_time: string;
  high_risk_area: boolean;
  fines_in_area: number;
  sos_in_area?: number;
  session_number?: number;
  buddy_officer_name?: string;
  buddy_officer_phone?: string;
}

function fmtTime(iso: string) {
  return new Date(iso).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
}
function fmtDate(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', {
    weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
  });
}
function fmtDateShort(iso: string) {
  return new Date(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

const AVATAR_COLORS = ['bg-indigo-600', 'bg-violet-700', 'bg-cyan-700', 'bg-teal-700', 'bg-blue-700'];
function avatarColor(name?: string) {
  if (!name) return 'bg-blue-950';
  const hash = [...name].reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}
function initials(name?: string) {
  if (!name) return '?';
  return name.split(' ').map(n => n[0] || '').join('').slice(0, 2).toUpperCase();
}

// ── Duty Card (shared between active + archived) ──────────────────────────────
function DutyCard({
  duty,
  idx,
  expandedMap,
  setExpandedMap,
  isArchived = false,
}: {
  duty: Duty;
  idx: number;
  expandedMap: string | null;
  setExpandedMap: (id: string | null) => void;
  isArchived?: boolean;
}) {
  const lat       = parseFloat(duty.latitude || '');
  const lng       = parseFloat(duty.longitude || '');
  const hasCoords = !isNaN(lat) && !isNaN(lng);
  const isMapOpen = expandedMap === duty._id;
  const sessionNum = duty.session_number || (idx + 1);

  return (
    <div className={`bg-white rounded-2xl shadow-sm border overflow-hidden transition-all ${
      isArchived
        ? 'border-gray-200 opacity-80'
        : duty.high_risk_area ? 'border-red-200' : 'border-gray-100'
    }`}>
      {/* Top strip */}
      <div className={`flex items-center justify-between px-5 py-3 border-b ${
        isArchived
          ? 'bg-gray-50 border-gray-100'
          : duty.high_risk_area
            ? 'bg-gradient-to-r from-red-50 to-orange-50 border-red-100'
            : 'bg-gradient-to-r from-blue-50 to-slate-50 border-blue-100'
      }`}>
        <div className="flex items-center gap-2.5">
          <span className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 shadow-sm ${
            isArchived ? 'bg-gray-400' : duty.high_risk_area ? 'bg-red-500' : 'bg-blue-950'
          }`}>
            {sessionNum}
          </span>
          <div>
            <p className="font-bold text-blue-950 text-sm leading-tight">{duty.duty_location}</p>
            <p className="text-xs text-gray-400 mt-0.5 flex items-center gap-1">
              {isArchived && (
                <svg className="w-3 h-3 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8l1 12a2 2 0 002 2h8a2 2 0 002-2L19 8m-9 4v4m4-4v4" />
                </svg>
              )}
              {fmtDateShort(duty.duty_start_time)}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {isArchived ? (
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-gray-100 text-gray-500 border border-gray-200">
              Completed
            </span>
          ) : (
            <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
              duty.high_risk_area
                ? 'bg-red-100 text-red-700 border-red-200'
                : 'bg-green-50 text-green-700 border-green-200'
            }`}>
              {duty.high_risk_area ? 'High Risk' : 'Normal Zone'}
            </span>
          )}
        </div>
      </div>

      <div className="p-5">
        {/* Stats grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
          <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
            <p className="text-xs text-gray-400 font-semibold uppercase mb-0.5">Date</p>
            <p className="text-blue-950 font-bold text-xs leading-snug">{fmtDate(duty.duty_start_time)}</p>
          </div>
          <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
            <p className="text-xs text-gray-400 font-semibold uppercase mb-0.5">Patrol Time</p>
            <p className="text-blue-950 font-bold text-sm">{fmtTime(duty.duty_start_time)}</p>
            <p className="text-gray-400 text-xs">to {fmtTime(duty.duty_end_time)}</p>
          </div>
          <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 text-center">
            <p className="text-xs text-gray-400 font-semibold uppercase mb-1">Fines in Zone</p>
            <p className="text-blue-950 font-bold text-xl leading-none">{duty.fines_in_area}</p>
          </div>
          <div className="bg-gray-50 rounded-xl p-3 border border-gray-100 text-center">
            <p className="text-xs text-gray-400 font-semibold uppercase mb-1">SOS Alerts</p>
            <p className={`font-bold text-xl leading-none ${(duty.sos_in_area ?? 0) > 0 ? 'text-red-600' : 'text-gray-300'}`}>
              {duty.sos_in_area ?? 0}
            </p>
          </div>
        </div>

        {/* Patrol partner */}
        <div className="flex items-center gap-2 mb-3">
          <div className="h-px flex-1 bg-gray-100" />
          <span className="text-xs font-bold text-gray-400 uppercase tracking-widest px-2">Patrol Partner</span>
          <div className="h-px flex-1 bg-gray-100" />
        </div>

        {duty.buddy_officer_name ? (
          <div className="flex items-center gap-3 bg-blue-50 rounded-xl p-4 border border-blue-100 mb-4">
            <div className={`w-12 h-12 ${avatarColor(duty.buddy_officer_name)} rounded-full flex items-center justify-center shrink-0 shadow-sm`}>
              <span className="text-white text-sm font-bold">{initials(duty.buddy_officer_name)}</span>
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs text-blue-400 font-semibold uppercase tracking-wide">Buddy Officer</p>
              <p className="text-blue-950 font-bold text-base leading-tight">{duty.buddy_officer_name}</p>
              {duty.buddy_officer_phone ? (
                <p className="text-gray-500 text-xs font-mono mt-0.5">{duty.buddy_officer_phone}</p>
              ) : (
                <p className="text-gray-400 text-xs mt-0.5 italic">No phone on record</p>
              )}
            </div>
            {duty.buddy_officer_phone && !isArchived && (
              <a
                href={`tel:${duty.buddy_officer_phone}`}
                className="shrink-0 flex items-center gap-1.5 px-3 py-2 bg-blue-950 text-white text-xs font-semibold rounded-xl hover:bg-blue-900 transition shadow-sm"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                    d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                </svg>
                Call
              </a>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-2 bg-amber-50 rounded-xl p-3 border border-amber-100 mb-4">
            <svg className="w-4 h-4 text-amber-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="text-xs text-amber-700 font-medium">
              No buddy partner assigned. Contact your supervisor if this is unexpected.
            </p>
          </div>
        )}

        {/* Map toggle */}
        {hasCoords ? (
          <>
            <button
              onClick={() => setExpandedMap(isMapOpen ? null : duty._id)}
              className="flex items-center gap-2 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 px-3 py-2 rounded-xl transition border border-blue-100 w-full justify-center"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              {isMapOpen ? 'Hide Patrol Zone Map' : 'Show Patrol Zone Map (500 m radius)'}
            </button>
            {isMapOpen && (
              <div className="mt-3">
                <OfficerDutyMap latitude={lat} longitude={lng} locationLabel={duty.duty_location} />
              </div>
            )}
          </>
        ) : (
          <div className="p-3 text-center text-xs text-gray-400 bg-gray-50 rounded-xl border border-gray-100">
            No GPS coordinates available for this assignment.
          </div>
        )}
      </div>
    </div>
  );
}

// ── Page ──────────────────────────────────────────────────────────────────────
export default function MyDutyPage() {
  const router = useRouter();
  const [duties, setDuties]       = useState<Duty[]>([]);
  const [archived, setArchived]   = useState<Duty[]>([]);
  const [loading, setLoading]     = useState(true);
  const [error, setError]         = useState('');
  const [expandedMap, setExpandedMap]     = useState<string | null>(null);
  const [showArchive, setShowArchive]     = useState(false);

  useEffect(() => {
    const token    = localStorage.getItem('token');
    const userData = localStorage.getItem('user');

    if (!token || !userData) { router.push('/login'); return; }
    try {
      const u = JSON.parse(userData);
      if (u.role !== 'police') { router.push('/login'); return; }
    } catch { router.push('/login'); return; }

    fetch('/api/police/my-duties', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then(r => r.json())
      .then(data => {
        if (data.success) {
          setDuties(data.duties   || []);
          setArchived(data.archived || []);
        } else {
          setError(data.error || 'Failed to load duties.');
        }
      })
      .catch(() => setError('Network error — could not reach the server.'))
      .finally(() => setLoading(false));
  }, [router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f4f6fb]">
        <div className="text-center">
          <div className="w-14 h-14 border-4 border-blue-950 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-blue-950 font-semibold text-sm">Loading your patrol duties…</p>
        </div>
      </div>
    );
  }

  const highRiskCount  = duties.filter(d => d.high_risk_area).length;
  const withBuddyCount = duties.filter(d => !!d.buddy_officer_name).length;
  const totalSOS       = duties.reduce((sum, d) => sum + (d.sos_in_area ?? 0), 0);

  return (
    <div className="min-h-screen bg-[#f4f6fb] p-4 md:p-8">
      <div className="max-w-4xl mx-auto">

        {/* Page Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-1">
            <div className="w-11 h-11 bg-blue-950 rounded-xl flex items-center justify-center shadow">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
              </svg>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-blue-950 leading-tight">My Patrol Duties</h1>
              <p className="text-gray-400 text-xs mt-0.5">AI-assigned patrol sessions · Buddy pair system</p>
            </div>
          </div>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm flex items-start gap-2">
            <svg className="w-4 h-4 shrink-0 mt-0.5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {error}
          </div>
        )}

        {/* Empty state */}
        {!error && duties.length === 0 && archived.length === 0 && (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-16 text-center">
            <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-5">
              <svg className="w-10 h-10 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                  d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
              </svg>
            </div>
            <p className="text-gray-600 text-lg font-semibold">No patrol duties assigned yet.</p>
            <p className="text-gray-400 text-sm mt-2 max-w-sm mx-auto">
              The AI system will assign duties based on incident hotspot analysis. Check back after the admin runs a duty assignment.
            </p>
          </div>
        )}

        {/* Stats Bar — active sessions */}
        {(duties.length > 0 || archived.length > 0) && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-7">
            {[
              { label: 'Active Sessions', value: duties.length, color: 'text-blue-950', bg: 'bg-blue-50 border-blue-100', icon: 'M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7' },
              { label: 'High Risk Zones', value: highRiskCount, color: 'text-red-600', bg: 'bg-red-50 border-red-100', icon: 'M12 9v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
              { label: 'With Buddy', value: withBuddyCount, color: 'text-emerald-700', bg: 'bg-emerald-50 border-emerald-100', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z' },
              { label: 'Completed (30d)', value: archived.length, color: 'text-gray-500', bg: 'bg-gray-50 border-gray-200', icon: 'M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8l1 12a2 2 0 002 2h8a2 2 0 002-2L19 8m-9 4v4m4-4v4' },
            ].map(stat => (
              <div key={stat.label} className={`${stat.bg} border rounded-2xl p-4 flex items-center gap-3`}>
                <svg className={`w-8 h-8 ${stat.color} opacity-60 shrink-0`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={stat.icon} />
                </svg>
                <div>
                  <p className={`text-2xl font-bold ${stat.color}`}>{stat.value}</p>
                  <p className="text-xs text-gray-500 font-medium leading-tight">{stat.label}</p>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ── Active Duty Cards ─────────────────────────────────────────────── */}
        {duties.length > 0 && (
          <div className="mb-8">
            <div className="flex items-center gap-2 mb-4">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <h2 className="font-bold text-blue-950">Upcoming &amp; Active Sessions</h2>
              <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 text-xs font-bold rounded-full border border-emerald-200">
                {duties.length}
              </span>
            </div>
            <div className="space-y-5">
              {duties.map((duty, idx) => (
                <DutyCard
                  key={duty._id}
                  duty={duty}
                  idx={idx}
                  expandedMap={expandedMap}
                  setExpandedMap={setExpandedMap}
                  isArchived={false}
                />
              ))}
            </div>
          </div>
        )}

        {/* ── Archived Duty Cards ───────────────────────────────────────────── */}
        {archived.length > 0 && (
          <div>
            <button
              onClick={() => setShowArchive(v => !v)}
              className="w-full flex items-center justify-between px-5 py-3.5 bg-white border border-gray-200 rounded-2xl shadow-sm hover:bg-gray-50 transition mb-4"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-gray-100 rounded-full flex items-center justify-center">
                  <svg className="w-4 h-4 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                      d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8l1 12a2 2 0 002 2h8a2 2 0 002-2L19 8m-9 4v4m4-4v4" />
                  </svg>
                </div>
                <div className="text-left">
                  <p className="font-bold text-gray-700 text-sm">Completed Sessions Archive</p>
                  <p className="text-xs text-gray-400">{archived.length} session{archived.length !== 1 ? 's' : ''} in the last 30 days</p>
                </div>
              </div>
              <svg
                className={`w-5 h-5 text-gray-400 transition-transform ${showArchive ? 'rotate-180' : ''}`}
                fill="none" stroke="currentColor" viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>

            {showArchive && (
              <div className="space-y-4">
                {archived.map((duty, idx) => (
                  <DutyCard
                    key={duty._id}
                    duty={duty}
                    idx={idx}
                    expandedMap={expandedMap}
                    setExpandedMap={setExpandedMap}
                    isArchived={true}
                  />
                ))}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
