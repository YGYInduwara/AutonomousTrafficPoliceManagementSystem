'use client';

import { use } from 'react';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { MAGISTRATES_COURTS, CIVIL_APPELLATE_HIGH_COURTS } from '@/lib/courts';

/* ─── Types ─────────────────────────────────────────────────────────────── */
type Tab = 'overview' | 'docket' | 'hearings' | 'scheduling' | 'verdicts' | 'vaults';

interface Schedule {
  _id: string; case_number: string; hearing_date: string; hearing_time: string;
  duration_hours: number; court_name: string; court_room?: string;
  status: string; decline_reason?: string; adjournment_reason?: string;
  hearing_type: string;
  citizen_id?: { _id: string; name: string; email: string; phone: string; nic?: string };
  fine_id?: { _id?: string; driver_name: string; vehicle_number: string; violation_name: string; fine_amount: number };
  judge_id?: { name: string };
  vault_id?: { vault_id: string };
  _position?: 'current' | 'next' | 'upcoming' | 'past';
}

interface Verdict {
  _id: string; verdict_type: string; explanation?: string;
  final_fine_amount: number; penalty_points?: number;
  license_suspension_days?: number; community_service_hours?: number;
  is_appealable: boolean; appeal_deadline?: string; issued_at: string;
  court_schedule_id?: { case_number: string; hearing_date: string; court_name: string };
  fine_id?: { driver_name: string; vehicle_number: string; violation_name: string; fine_amount: number };
  citizen_id?: { name: string; nic: string };
  judge_id?: { name: string };
}

interface Slot {
  _id: string; date: string; court_name: string; court_room: string;
  slot_start: string; slot_end: string; duration_hours: number;
  is_available: boolean; booked_schedule_id?: string;
}

interface VaultItem {
  _id: string; vault_id: string; status: string; access_level: string;
  createdAt: string; citizen_decision?: string;
  citizen_id?: { name: string; email: string; phone: string; nic?: string };
  officer_id?: { name: string; officerId?: string; department?: string };
  fine_id?: { violation_name: string; fine_amount: number; vehicle_number: string; driver_name: string };
}

interface Evidence {
  _id: string; original_name: string; file_name: string; file_url: string;
  file_type: string; file_size: number; description?: string; uploaded_at: string;
  uploaded_by?: { name: string; role: string }; hash?: string;
}

/* ─── Constants ─────────────────────────────────────────────────────────── */
const STATUS_CFG: Record<string, { label: string; cls: string; dot: string }> = {
  scheduled:   { label: 'Scheduled',   cls: 'bg-blue-100 text-blue-800',   dot: 'bg-blue-500' },
  in_progress: { label: 'In Session',  cls: 'bg-amber-100 text-amber-800', dot: 'bg-amber-500' },
  adjourned:   { label: 'Adjourned',   cls: 'bg-orange-100 text-orange-800', dot: 'bg-orange-500' },
  completed:   { label: 'Completed',   cls: 'bg-emerald-100 text-emerald-800', dot: 'bg-emerald-500' },
  cancelled:   { label: 'Cancelled',   cls: 'bg-gray-100 text-gray-500',   dot: 'bg-gray-400' },
  declined:    { label: 'Declined',    cls: 'bg-red-100 text-red-700',     dot: 'bg-red-500' },
};

const VERDICT_CLR: Record<string, string> = {
  guilty:       'bg-red-100 text-red-700',
  not_guilty:   'bg-emerald-100 text-emerald-700',
  dismissed:    'bg-gray-100 text-gray-600',
  settled:      'bg-blue-100 text-blue-700',
  reduced_fine: 'bg-yellow-100 text-yellow-700',
};

const VAULT_STATUS_CFG: Record<string, { label: string; cls: string }> = {
  open:               { label: 'Open',               cls: 'bg-blue-100 text-blue-800' },
  under_review:       { label: 'Under Review',        cls: 'bg-yellow-100 text-yellow-800' },
  escalated_to_court: { label: 'Escalated to Court',  cls: 'bg-purple-100 text-purple-800' },
  closed:             { label: 'Closed',              cls: 'bg-gray-100 text-gray-600' },
  archived:           { label: 'Archived',            cls: 'bg-gray-100 text-gray-500' },
};

/* ─── Small helpers ─────────────────────────────────────────────────────── */
function StatusBadge({ status }: { status: string }) {
  const cfg = STATUS_CFG[status] || { label: status, cls: 'bg-gray-100 text-gray-600', dot: 'bg-gray-400' };
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold px-2 py-0.5 rounded-full ${cfg.cls}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString('en-LK', { year: 'numeric', month: 'short', day: 'numeric' });
}
function fmtDateTime(d: string) {
  return new Date(d).toLocaleString('en-LK', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
}
function fmtSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 ** 2) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
}
function fileIcon(type: string) {
  return { image: '🖼️', video: '🎬', audio: '🎵', document: '📄' }[type] ?? '📎';
}

/* ─── Sidebar nav items ─────────────────────────────────────────────────── */
const NAV_ITEMS: { id: Tab; label: string; icon: string }[] = [
  { id: 'overview',   label: 'Overview',        icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
  { id: 'docket',     label: "Today's Docket",  icon: 'M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z M21 12a9 9 0 11-18 0 9 9 0 0118 0z' },
  { id: 'hearings',   label: 'Hearings',        icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z' },
  { id: 'scheduling', label: 'Scheduling',      icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' },
  { id: 'verdicts',   label: 'Verdicts',        icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
  { id: 'vaults',     label: 'Evidence Vaults', icon: 'M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4' },
];

/* ═══════════════════════════════════════════════════════════════════════════
   MAIN COMPONENT
═══════════════════════════════════════════════════════════════════════════ */
export default function CourtDashboard({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  const router   = useRouter();
  const [user, setUser]           = useState<any>(null);
  const [pageLoading, setPageLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [activeTab, setActiveTab]     = useState<Tab>('overview');
  const [clock, setClock]             = useState('');

  // live clock
  useEffect(() => {
    const tick = () => setClock(new Date().toLocaleTimeString('en-LK', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  // auth
  useEffect(() => {
    const token = localStorage.getItem('token');
    const raw   = localStorage.getItem('user');
    if (!token || !raw) { router.push(`/${locale}/login`); return; }
    try {
      const u = JSON.parse(raw);
      if (!['judge', 'court_staff', 'admin'].includes(u.role)) { router.push(`/${locale}/login`); return; }
      setUser(u);
    } catch { router.push(`/${locale}/login`); }
    setPageLoading(false);
  }, [router, locale]);

  const token      = typeof window !== 'undefined' ? localStorage.getItem('token') : '';
  const authHdr    = { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
  const isAdmin    = user?.role === 'admin' || user?.role === 'court_staff';
  const isJudge    = user?.role === 'judge';

  const handleLogout = () => { localStorage.clear(); router.push(`/${locale}/login`); };

  /* ── tab switch helper ── */
  function switchTab(t: Tab) { setActiveTab(t); setSidebarOpen(false); }

  if (pageLoading) return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="flex flex-col items-center gap-3">
        <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-700 rounded-full animate-spin" />
        <span className="text-gray-700 text-sm font-medium">Loading court portal…</span>
      </div>
    </div>
  );

  /* ══════════ RENDER ══════════ */
  return (
    <div className="min-h-screen bg-gray-50 flex">

      {/* ══ SIDEBAR ══════════════════════════════════════════════════════ */}
      <aside className={`fixed inset-y-0 left-0 w-64 bg-blue-950 flex flex-col z-50 transition-transform duration-300 ease-in-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}>

        {/* Brand */}
        <div className="px-5 py-5 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 bg-blue-700 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg shadow-blue-950/40">
              <img src="/logo.png" alt="ATPMS" className="w-7 h-7 object-contain"
                onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }} />
            </div>
            <div>
              <p className="text-white font-black text-base leading-none tracking-tight">ATPMS</p>
              <p className="text-blue-300 text-[11px] mt-0.5 font-medium">Court Portal</p>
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
              <p className="text-white text-sm font-semibold truncate">{user?.name}</p>
              <p className="text-blue-300 text-[11px] capitalize">{user?.role?.replace('_', ' ')}</p>
            </div>
            <span className="w-2.5 h-2.5 bg-green-400 rounded-full flex-shrink-0 ring-2 ring-blue-950" />
          </div>
          <p className="text-center text-blue-300/60 text-xs font-mono mt-2.5 tabular-nums">{clock}</p>
        </div>

        {/* Nav */}
        <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto py-4">
          <p className="text-blue-300/70 text-[10px] font-bold uppercase tracking-widest px-2 mb-2 select-none">COURT MANAGEMENT</p>
          {NAV_ITEMS.map(item => (
            <button key={item.id} onClick={() => switchTab(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-left transition-all duration-150
                ${activeTab === item.id
                  ? 'bg-blue-700 text-white shadow-sm'
                  : 'text-blue-200 hover:bg-blue-900 hover:text-white'}`}>
              <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
              </svg>
              <span className="font-medium flex-1">{item.label}</span>
              {item.id === 'docket' && (
                <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse flex-shrink-0" />
              )}
            </button>
          ))}
        </nav>

        {/* Footer */}
        <div className="px-3 pb-4 pt-3 border-t border-white/10 flex-shrink-0">
          {user?.role && (
            <div className="px-3 py-2.5 bg-blue-900 rounded-xl mb-2">
              <p className="text-blue-300/70 text-[10px] font-bold uppercase tracking-wider">Role</p>
              <p className="text-blue-100 text-xs font-semibold capitalize mt-0.5">{user.role.replace('_', ' ')}</p>
            </div>
          )}
          <button onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            <span className="font-medium">Sign Out</span>
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* ══ MAIN ═════════════════════════════════════════════════════════ */}
      <main className="flex-1 lg:ml-64 min-w-0 flex flex-col">

        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm px-4 sm:px-6 py-3.5 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-gray-100 transition-colors">
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div>
              <h1 className="text-lg font-black text-gray-900">
                {NAV_ITEMS.find(n => n.id === activeTab)?.label}
              </h1>
              <p className="text-xs text-gray-400 hidden sm:block">ATPMS · Court Management Portal</p>
            </div>
          </div>
          <div className="hidden md:flex items-center gap-1.5">
            {NAV_ITEMS.map(item => (
              <button key={item.id} onClick={() => switchTab(item.id)}
                className={`text-xs px-3 py-1.5 rounded-lg font-bold transition-colors
                  ${activeTab === item.id
                    ? 'bg-blue-700 text-white'
                    : 'text-gray-500 hover:bg-gray-100 hover:text-gray-700'}`}>
                {item.label}
              </button>
            ))}
          </div>
        </header>

        {/* Tab content */}
        <div className="flex-1 overflow-auto">
          {activeTab === 'overview'   && <OverviewTab   token={token!} authHdr={authHdr} isJudge={isJudge} onTabSwitch={switchTab} />}
          {activeTab === 'docket'     && <DocketTab     token={token!} authHdr={authHdr} isAdmin={isAdmin} />}
          {activeTab === 'hearings'   && <HearingsTab   token={token!} authHdr={authHdr} isJudge={isJudge} user={user} />}
          {activeTab === 'scheduling' && <SchedulingTab token={token!} authHdr={authHdr} isAdmin={isAdmin} />}
          {activeTab === 'verdicts'   && <VerdictsTab   token={token!} authHdr={authHdr} />}
          {activeTab === 'vaults'     && <VaultsTab     token={token!} authHdr={authHdr} isAdmin={isAdmin} />}
        </div>
      </main>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   TAB: OVERVIEW
═══════════════════════════════════════════════════════════════════════════ */
function OverviewTab({ token, authHdr, isJudge, onTabSwitch }: { token: string; authHdr: any; isJudge: boolean; onTabSwitch: (t: Tab) => void }) {
  const [metrics, setMetrics]     = useState<any>(null);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading]     = useState(true);
  const [selected, setSelected]   = useState<Schedule | null>(null);
  const [showVerdict, setShowVerdict] = useState(false);
  const [vForm, setVForm] = useState({ verdict_type: '', explanation: '', reduced_fine_amount: '', penalty_points: '', license_suspension_days: '', community_service_hours: '', is_appealable: true });
  const [vLoading, setVLoading] = useState(false);
  const [vError, setVError]     = useState('');
  const [vSuccess, setVSuccess] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const [mr, sr] = await Promise.all([
          fetch('/api/court/dashboard', { headers: authHdr }),
          fetch('/api/court/schedules',  { headers: authHdr }),
        ]);
        const [md, sd] = await Promise.all([mr.json(), sr.json()]);
        if (md.success) setMetrics(md.data);
        if (sd.success) setSchedules(sd.data || []);
      } catch { /* silent */ }
      setLoading(false);
    })();
  }, []);

  async function submitVerdict() {
    setVError(''); setVSuccess('');
    if (!vForm.verdict_type || !vForm.explanation.trim()) { setVError('Verdict type and explanation are required'); return; }
    if (vForm.verdict_type === 'reduced_fine' && !vForm.reduced_fine_amount) { setVError('Reduced fine amount is required'); return; }
    setVLoading(true);
    try {
      const payload: any = {
        court_schedule_id: selected!._id,
        verdict_type: vForm.verdict_type,
        explanation: vForm.explanation,
        is_appealable: vForm.is_appealable,
      };
      if (vForm.verdict_type === 'reduced_fine') payload.reduced_fine_amount = parseFloat(vForm.reduced_fine_amount);
      if (vForm.penalty_points)           payload.penalty_points = parseInt(vForm.penalty_points);
      if (vForm.license_suspension_days)  payload.license_suspension_days = parseInt(vForm.license_suspension_days);
      if (vForm.community_service_hours)  payload.community_service_hours = parseInt(vForm.community_service_hours);
      const res = await fetch('/api/court/verdicts', { method: 'POST', headers: authHdr, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!data.success) { setVError(data.message); return; }
      setVSuccess('Verdict issued successfully!');
      setShowVerdict(false);
      setTimeout(() => window.location.reload(), 1000);
    } catch { setVError('Failed to issue verdict'); }
    setVLoading(false);
  }

  const statCards = [
    { label: 'Scheduled',       value: metrics?.metrics?.total_scheduled ?? 0,     color: 'blue',   icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z' },
    { label: 'Pending Verdicts', value: metrics?.metrics?.pending_verdicts ?? 0,    color: 'orange', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
    { label: 'Verdicts Issued',  value: metrics?.metrics?.verdicts_issued ?? 0,     color: 'emerald',icon: 'M5 13l4 4L19 7' },
    { label: 'Avg Resolution',   value: metrics?.metrics?.average_resolution_time ?? 'N/A', color: 'purple', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' },
  ];
  const colorMap: Record<string,string> = { blue:'border-blue-600 bg-blue-50 text-blue-700', orange:'border-amber-500 bg-amber-50 text-amber-700', emerald:'border-green-500 bg-green-50 text-green-700', purple:'border-blue-600 bg-blue-50 text-blue-700' };

  if (loading) return <LoadingSpinner />;

  return (
    <div className="p-6 space-y-6">
      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map(s => (
          <div key={s.label} className={`bg-white rounded-2xl border-l-4 shadow-sm p-5 ${colorMap[s.color].split(' ')[0]}`}>
            <div className="flex items-center justify-between">
              <div>
                <p className={`text-xs font-bold uppercase tracking-widest ${colorMap[s.color].split(' ')[2]}/70`}>{s.label}</p>
                <p className={`text-3xl font-black mt-1 ${colorMap[s.color].split(' ')[2]}`}>{s.value}</p>
              </div>
              <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${colorMap[s.color].split(' ')[1]}`}>
                <svg className={`w-6 h-6 ${colorMap[s.color].split(' ')[2]}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={s.icon} />
                </svg>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Quick actions */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {NAV_ITEMS.filter(n => n.id !== 'overview').map(n => (
          <button key={n.id} onClick={() => onTabSwitch(n.id)}
            className="bg-white border border-gray-200 rounded-xl px-3 py-3 hover:bg-blue-50 hover:border-blue-300 transition-all text-center group">
            <svg className="w-5 h-5 mx-auto mb-1.5 text-gray-400 group-hover:text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={n.icon} />
            </svg>
            <span className="text-xs font-semibold text-gray-600 group-hover:text-blue-700">{n.label}</span>
          </button>
        ))}
      </div>

      {/* Status breakdown */}
      {metrics?.status_breakdown && Object.keys(metrics.status_breakdown).length > 0 && (
        <div className="bg-white rounded-2xl border border-gray-200 p-5">
          <h3 className="font-bold text-blue-950 text-sm mb-4">Hearing Status Breakdown</h3>
          <div className="flex flex-wrap gap-3">
            {Object.entries(metrics.status_breakdown as Record<string,number>).map(([status, count]) => (
              <div key={status} className={`flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold ${STATUS_CFG[status]?.cls || 'bg-gray-100 text-gray-600'}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${STATUS_CFG[status]?.dot || 'bg-gray-400'}`} />
                {STATUS_CFG[status]?.label || status}: {count}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Case queue */}
      <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="font-bold text-blue-950">Case Queue</h3>
          <span className="text-xs bg-blue-100 text-blue-800 px-2 py-0.5 rounded-full font-semibold">{schedules.length} cases</span>
        </div>
        {schedules.length === 0 ? (
          <div className="py-12 text-center text-gray-400 text-sm">No cases in queue</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wider">
                <tr>
                  <th className="px-5 py-3 text-left font-bold">Case No.</th>
                  <th className="px-5 py-3 text-left font-bold">Citizen</th>
                  <th className="px-5 py-3 text-left font-bold">Fine Amount</th>
                  <th className="px-5 py-3 text-left font-bold">Hearing Date</th>
                  <th className="px-5 py-3 text-left font-bold">Status</th>
                  <th className="px-5 py-3 text-left font-bold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {schedules.slice(0, 15).map(s => (
                  <tr key={s._id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-3 font-bold text-blue-950 text-sm">{s.case_number}</td>
                    <td className="px-5 py-3">
                      <div className="font-medium text-sm text-gray-900">{s.citizen_id?.name || '—'}</div>
                      <div className="text-xs text-gray-400">{s.citizen_id?.nic}</div>
                    </td>
                    <td className="px-5 py-3 font-bold text-red-600 text-sm">LKR {s.fine_id?.fine_amount?.toLocaleString()}</td>
                    <td className="px-5 py-3 text-sm text-gray-700">{fmtDate(s.hearing_date)} · {s.hearing_time}</td>
                    <td className="px-5 py-3"><StatusBadge status={s.status} /></td>
                    <td className="px-5 py-3">
                      <button onClick={() => { setSelected(s); setShowVerdict(false); }}
                        className="text-xs font-bold text-blue-600 hover:text-blue-800 underline-offset-2 hover:underline">
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Case detail modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between">
              <h2 className="font-black text-blue-950 text-lg">{selected.case_number}</h2>
              <button onClick={() => setSelected(null)} className="text-gray-400 hover:text-gray-600 text-2xl leading-none">×</button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <InfoBox label="Hearing Date" value={fmtDateTime(selected.hearing_date)} />
                <InfoBox label="Court" value={`${selected.court_name}${selected.court_room ? ' · ' + selected.court_room : ''}`} />
                <InfoBox label="Status" value={<StatusBadge status={selected.status} />} />
                <InfoBox label="Type" value={selected.hearing_type?.replace('_', ' ')} />
              </div>
              {selected.fine_id && (
                <div className="bg-red-50 rounded-xl p-4 grid grid-cols-2 gap-3 text-sm">
                  <InfoBox label="Driver" value={selected.fine_id.driver_name} />
                  <InfoBox label="Vehicle" value={selected.fine_id.vehicle_number} />
                  <InfoBox label="Violation" value={selected.fine_id.violation_name} />
                  <InfoBox label="Fine" value={<span className="font-bold text-red-600">LKR {selected.fine_id.fine_amount?.toLocaleString()}</span>} />
                </div>
              )}
              {selected.citizen_id && (
                <div className="bg-blue-50 rounded-xl p-4 grid grid-cols-2 gap-3 text-sm">
                  <InfoBox label="Citizen" value={selected.citizen_id.name} />
                  <InfoBox label="NIC" value={selected.citizen_id.nic || '—'} />
                  <InfoBox label="Email" value={selected.citizen_id.email} />
                  <InfoBox label="Phone" value={selected.citizen_id.phone} />
                </div>
              )}
              {isJudge && ['in_progress', 'completed'].includes(selected.status) && (
                !showVerdict ? (
                  <button onClick={() => setShowVerdict(true)}
                    className="w-full py-3 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl transition-colors">
                    Issue Verdict
                  </button>
                ) : (
                  <div className="bg-amber-50 border-2 border-amber-200 rounded-xl p-5 space-y-4">
                    <h3 className="font-bold text-amber-900">Issue Verdict</h3>
                    {vError   && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{vError}</p>}
                    {vSuccess && <p className="text-sm text-emerald-600 bg-emerald-50 rounded-lg px-3 py-2">{vSuccess}</p>}
                    <div>
                      <label className="text-xs font-bold text-amber-900 mb-1 block">Verdict Type *</label>
                      <select value={vForm.verdict_type} onChange={e => setVForm({...vForm, verdict_type: e.target.value})}
                        className="w-full border-2 border-amber-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-amber-500">
                        <option value="">Select…</option>
                        <option value="guilty">Guilty</option>
                        <option value="not_guilty">Not Guilty</option>
                        <option value="dismissed">Dismissed</option>
                        <option value="settled">Settled</option>
                        <option value="reduced_fine">Reduced Fine</option>
                      </select>
                    </div>
                    {vForm.verdict_type === 'reduced_fine' && (
                      <div>
                        <label className="text-xs font-bold text-amber-900 mb-1 block">Reduced Amount (LKR) *</label>
                        <input type="number" value={vForm.reduced_fine_amount}
                          onChange={e => setVForm({...vForm, reduced_fine_amount: e.target.value})}
                          placeholder={`Less than LKR ${selected.fine_id?.fine_amount}`}
                          className="w-full border-2 border-amber-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-amber-500" />
                      </div>
                    )}
                    <div>
                      <label className="text-xs font-bold text-amber-900 mb-1 block">Judgment Explanation *</label>
                      <textarea value={vForm.explanation} rows={3}
                        onChange={e => setVForm({...vForm, explanation: e.target.value})}
                        placeholder="Provide detailed reasoning…"
                        className="w-full border-2 border-amber-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:border-amber-500 resize-none" />
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      {[['penalty_points','Penalty Points'],['license_suspension_days','Suspension (days)'],['community_service_hours','Comm. Service (hrs)']].map(([key, lbl]) => (
                        <div key={key}>
                          <label className="text-xs font-bold text-amber-900 mb-1 block">{lbl}</label>
                          <input type="number" min="0" value={(vForm as any)[key]}
                            onChange={e => setVForm({...vForm, [key]: e.target.value})}
                            className="w-full border-2 border-amber-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:border-amber-500" />
                        </div>
                      ))}
                    </div>
                    <label className="flex items-center gap-3 cursor-pointer">
                      <input type="checkbox" checked={vForm.is_appealable}
                        onChange={e => setVForm({...vForm, is_appealable: e.target.checked})}
                        className="w-4 h-4 accent-amber-600" />
                      <span className="text-sm font-semibold text-amber-900">Verdict is appealable (30-day period)</span>
                    </label>
                    <div className="flex gap-3">
                      <button onClick={() => setShowVerdict(false)} className="flex-1 py-2.5 border-2 border-amber-300 text-amber-900 font-bold rounded-xl hover:bg-amber-50 text-sm">Cancel</button>
                      <button onClick={submitVerdict} disabled={vLoading}
                        className="flex-1 py-2.5 bg-amber-600 text-white font-bold rounded-xl hover:bg-amber-700 disabled:opacity-50 text-sm">
                        {vLoading ? 'Submitting…' : 'Submit Verdict'}
                      </button>
                    </div>
                  </div>
                )
              )}
            </div>
            <div className="sticky bottom-0 border-t border-gray-100 bg-gray-50 px-6 py-3 flex justify-end">
              <button onClick={() => setSelected(null)}
                className="px-5 py-2 bg-blue-950 text-white font-semibold rounded-xl text-sm">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   TAB: TODAY'S DOCKET
═══════════════════════════════════════════════════════════════════════════ */
function DocketTab({ token, authHdr, isAdmin }: { token: string; authHdr: any; isAdmin: boolean }) {
  const [docket, setDocket]     = useState<Schedule[]>([]);
  const [loading, setLoading]   = useState(true);
  const [error, setError]       = useState('');
  const [actionModal, setActionModal] = useState<{ type: 'adjourn' | 'extend' | 'decline'; schedule: Schedule } | null>(null);
  const [reason, setReason]     = useState('');
  const [nextDate, setNextDate] = useState('');
  const [extendHours, setExtendHours] = useState('1');
  const [acting, setActing]     = useState(false);

  const fetchDocket = useCallback(async () => {
    setLoading(true);
    try {
      const res  = await fetch('/api/court/docket?range=day', { headers: authHdr });
      const data = await res.json();
      if (data.success) setDocket(data.data || []);
      else setError(data.message);
    } catch { setError('Failed to load docket'); }
    setLoading(false);
  }, []);

  useEffect(() => { fetchDocket(); }, []);

  async function transition(id: string, status: string, extra: Record<string,any> = {}) {
    setActing(true);
    try {
      const res  = await fetch(`/api/court/schedules/${id}/status`, {
        method: 'POST', headers: authHdr,
        body: JSON.stringify({ status, ...extra }),
      });
      const data = await res.json();
      if (!data.success) setError(data.message || 'Action failed');
      else { setActionModal(null); setReason(''); setNextDate(''); await fetchDocket(); }
    } catch { setError('Request failed'); }
    setActing(false);
  }

  const current  = docket.filter(h => h._position === 'current');
  const next     = docket.filter(h => h._position === 'next');
  const upcoming = docket.filter(h => h._position === 'upcoming');
  const past     = docket.filter(h => h._position === 'past');

  const stats = [
    { label: 'In Session', count: current.length,  cls: 'bg-amber-100 text-amber-700', icon: '🟠' },
    { label: 'Up Next',    count: next.length,     cls: 'bg-blue-100 text-blue-700',   icon: '🔵' },
    { label: 'Upcoming',   count: upcoming.length, cls: 'bg-gray-100 text-gray-700',   icon: '⚪' },
    { label: 'Completed',  count: past.length,     cls: 'bg-emerald-100 text-emerald-700', icon: '🟢' },
  ];

  if (loading) return <LoadingSpinner />;

  return (
    <div className="p-6 space-y-6">
      {error && <AlertBanner msg={error} onClose={() => setError('')} />}

      {/* Stats row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {stats.map(s => (
          <div key={s.label} className={`rounded-2xl p-4 text-center ${s.cls}`}>
            <div className="text-2xl mb-1">{s.icon}</div>
            <div className="text-2xl font-black">{s.count}</div>
            <div className="text-xs font-bold uppercase tracking-widest mt-0.5 opacity-80">{s.label}</div>
          </div>
        ))}
      </div>

      {docket.length === 0 && (
        <div className="bg-white rounded-2xl border border-gray-200 py-16 text-center text-gray-400">
          <div className="text-4xl mb-3">📋</div>
          <p className="font-semibold">No hearings scheduled for today</p>
        </div>
      )}

      {/* Current */}
      {current.length > 0 && <DocketSection title="Now In Session" hearings={current} highlight="current" onAction={setActionModal} isAdmin={isAdmin} />}
      {next.length > 0    && <DocketSection title="Up Next" hearings={next} highlight="next"    onAction={setActionModal} isAdmin={isAdmin} />}
      {upcoming.length > 0 && <DocketSection title="Upcoming Today" hearings={upcoming} highlight={null} onAction={setActionModal} isAdmin={isAdmin} />}
      {past.length > 0    && <DocketSection title="Completed Today" hearings={past} highlight={null}    onAction={setActionModal} isAdmin={isAdmin} />}

      {/* Action modal */}
      {actionModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl">
            <h2 className="font-black text-blue-950 text-lg mb-4 capitalize">{actionModal.type} Hearing</h2>
            <p className="text-sm text-gray-600 mb-4">Case: <span className="font-bold">{actionModal.schedule.case_number}</span></p>

            {actionModal.type === 'extend' && (
              <div className="mb-4">
                <label className="text-xs font-bold text-gray-700 mb-1 block">Extend by (hours)</label>
                <input type="number" min="0.5" step="0.5" value={extendHours}
                  onChange={e => setExtendHours(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300" />
              </div>
            )}
            {(actionModal.type === 'adjourn' || actionModal.type === 'decline') && (
              <div className="mb-4">
                <label className="text-xs font-bold text-gray-700 mb-1 block">Reason *</label>
                <textarea value={reason} rows={3} onChange={e => setReason(e.target.value)}
                  placeholder="Enter reason…"
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300 resize-none" />
              </div>
            )}
            {actionModal.type === 'adjourn' && (
              <div className="mb-4">
                <label className="text-xs font-bold text-gray-700 mb-1 block">Next Hearing Date (optional)</label>
                <input type="datetime-local" value={nextDate} onChange={e => setNextDate(e.target.value)}
                  className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300" />
              </div>
            )}

            <div className="flex gap-3 mt-2">
              <button onClick={() => { setActionModal(null); setReason(''); setNextDate(''); }}
                className="flex-1 py-2.5 border border-gray-200 text-gray-700 font-semibold rounded-xl text-sm hover:bg-gray-50">
                Cancel
              </button>
              <button disabled={acting || ((actionModal.type === 'adjourn' || actionModal.type === 'decline') && !reason.trim())}
                onClick={() => {
                  if (actionModal.type === 'adjourn')
                    transition(actionModal.schedule._id, 'adjourned', { adjournment_reason: reason, next_hearing_date: nextDate || undefined });
                  else if (actionModal.type === 'decline')
                    transition(actionModal.schedule._id, 'cancelled', { decline_reason: reason });
                  else
                    transition(actionModal.schedule._id, 'in_progress', { extend_hours: parseFloat(extendHours) });
                }}
                className={`flex-1 py-2.5 font-bold rounded-xl text-sm disabled:opacity-50 transition-colors ${
                  actionModal.type === 'decline' ? 'bg-red-600 hover:bg-red-700 text-white' : 'bg-blue-950 hover:bg-blue-900 text-white'
                }`}>
                {acting ? 'Processing…' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function DocketSection({ title, hearings, highlight, onAction, isAdmin }: {
  title: string; hearings: Schedule[]; highlight: 'current' | 'next' | null; onAction: any; isAdmin: boolean;
}) {
  return (
    <div>
      <h2 className={`text-sm font-bold uppercase tracking-widest mb-3 ${highlight === 'current' ? 'text-amber-600' : highlight === 'next' ? 'text-blue-700' : 'text-gray-500'}`}>
        {title}
      </h2>
      <div className="space-y-3">
        {hearings.map(h => (
          <div key={h._id} className={`bg-white rounded-2xl border-2 shadow-sm overflow-hidden ${highlight === 'current' ? 'border-amber-400' : highlight === 'next' ? 'border-blue-300' : 'border-gray-200'}`}>
            {highlight === 'current' && (
              <div className="bg-amber-500 px-4 py-1.5 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                <span className="text-white text-xs font-bold tracking-wider">NOW IN SESSION</span>
              </div>
            )}
            {highlight === 'next' && (
              <div className="bg-blue-600 px-4 py-1.5">
                <span className="text-white text-xs font-bold tracking-wider">UP NEXT</span>
              </div>
            )}
            <div className="px-5 py-4">
              <div className="flex items-start justify-between gap-4 flex-wrap">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1 flex-wrap">
                    <span className="text-xs font-mono text-gray-400 bg-gray-100 px-2 py-0.5 rounded">{h.case_number}</span>
                    <StatusBadge status={h.status} />
                  </div>
                  <p className="font-bold text-gray-900">{h.citizen_id?.name || '—'}</p>
                  <p className="text-xs text-gray-500">{h.fine_id?.violation_name} · {h.fine_id?.vehicle_number}</p>
                  <p className="text-xs text-gray-400 mt-0.5">{h.court_name}{h.court_room ? ` · ${h.court_room}` : ''} · {h.hearing_time}</p>
                </div>
                {isAdmin && ['scheduled', 'in_progress', 'adjourned'].includes(h.status) && (
                  <div className="flex gap-2 flex-wrap">
                    {h.status === 'scheduled' && (
                      <button onClick={() => onAction({ type: 'extend', schedule: h })} className="text-xs bg-blue-100 text-blue-700 font-bold px-2.5 py-1 rounded-lg hover:bg-blue-200">Start</button>
                    )}
                    {h.status === 'in_progress' && (
                      <button onClick={() => fetch(`/api/court/schedules/${h._id}/status`, { method: 'POST', headers: { Authorization: `Bearer ${typeof window !== 'undefined' ? localStorage.getItem('token') : ''}`, 'Content-Type': 'application/json' }, body: JSON.stringify({ status: 'completed' }) }).then(() => window.location.reload())}
                        className="text-xs bg-emerald-100 text-emerald-700 font-bold px-2.5 py-1 rounded-lg hover:bg-emerald-200">Complete</button>
                    )}
                    {['scheduled', 'in_progress'].includes(h.status) && (
                      <button onClick={() => onAction({ type: 'adjourn', schedule: h })} className="text-xs bg-orange-100 text-orange-700 font-bold px-2.5 py-1 rounded-lg hover:bg-orange-200">Adjourn</button>
                    )}
                    <button onClick={() => onAction({ type: 'decline', schedule: h })} className="text-xs bg-red-100 text-red-700 font-bold px-2.5 py-1 rounded-lg hover:bg-red-200">Cancel</button>
                  </div>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   TAB: HEARINGS
═══════════════════════════════════════════════════════════════════════════ */
function HearingsTab({ token, authHdr, isJudge, user }: { token: string; authHdr: any; isJudge: boolean; user: any }) {
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [loading, setLoading]     = useState(true);
  const [filter, setFilter]       = useState('all');
  const [search, setSearch]       = useState('');
  const [selected, setSelected]   = useState<Schedule | null>(null);
  const [showVerdict, setShowVerdict] = useState(false);
  const [vForm, setVForm] = useState({ verdict_type: '', explanation: '', reduced_fine_amount: '', penalty_points: '', license_suspension_days: '', community_service_hours: '', is_appealable: true });
  const [vLoading, setVLoading] = useState(false);
  const [vError, setVError]     = useState('');
  const [vSuccess, setVSuccess] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res  = await fetch('/api/court/schedules', { headers: authHdr });
        const data = await res.json();
        setSchedules(data.data || []);
      } catch { /* silent */ }
      setLoading(false);
    })();
  }, []);

  async function submitVerdict() {
    setVError(''); setVSuccess('');
    if (!vForm.verdict_type || !vForm.explanation.trim()) { setVError('Verdict type and explanation are required'); return; }
    setVLoading(true);
    try {
      const payload: any = { court_schedule_id: selected!._id, verdict_type: vForm.verdict_type, explanation: vForm.explanation, is_appealable: vForm.is_appealable };
      if (vForm.verdict_type === 'reduced_fine') payload.reduced_fine_amount = parseFloat(vForm.reduced_fine_amount);
      if (vForm.penalty_points)          payload.penalty_points = parseInt(vForm.penalty_points);
      if (vForm.license_suspension_days) payload.license_suspension_days = parseInt(vForm.license_suspension_days);
      if (vForm.community_service_hours) payload.community_service_hours = parseInt(vForm.community_service_hours);
      const res = await fetch('/api/court/verdicts', { method: 'POST', headers: authHdr, body: JSON.stringify(payload) });
      const data = await res.json();
      if (!data.success) { setVError(data.message); setVLoading(false); return; }
      setVSuccess('Verdict issued!');
      setTimeout(() => window.location.reload(), 1200);
    } catch { setVError('Failed to issue verdict'); }
    setVLoading(false);
  }

  const filtered = schedules.filter(s => {
    const matchStatus = filter === 'all' || s.status === filter;
    const matchSearch = !search || s.case_number.toLowerCase().includes(search.toLowerCase()) ||
      s.citizen_id?.name?.toLowerCase().includes(search.toLowerCase()) ||
      s.fine_id?.vehicle_number?.toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchSearch;
  });

  if (loading) return <LoadingSpinner />;

  return (
    <div className="p-6 space-y-4">
      {/* Filters */}
      <div className="bg-white rounded-2xl border border-gray-200 px-4 py-4 flex flex-wrap gap-3 items-center">
        <input type="text" placeholder="Search case, citizen, vehicle…" value={search} onChange={e => setSearch(e.target.value)}
          className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200 w-64" />
        <div className="flex gap-2 flex-wrap">
          {['all', 'scheduled', 'in_progress', 'adjourned', 'completed', 'declined', 'cancelled'].map(s => (
            <button key={s} onClick={() => setFilter(s)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors capitalize ${filter === s ? 'bg-blue-950 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
              {s === 'all' ? 'All' : s.replace('_', ' ')}
            </button>
          ))}
        </div>
        <span className="ml-auto text-xs text-gray-400 font-semibold">{filtered.length} hearings</span>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 py-16 text-center text-gray-400">No hearings found</div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wider border-b border-gray-200">
                <tr>
                  <th className="px-5 py-3 text-left font-bold">Case No.</th>
                  <th className="px-5 py-3 text-left font-bold">Citizen</th>
                  <th className="px-5 py-3 text-left font-bold">Court / Room</th>
                  <th className="px-5 py-3 text-left font-bold">Date & Time</th>
                  <th className="px-5 py-3 text-left font-bold">Violation</th>
                  <th className="px-5 py-3 text-left font-bold">Status</th>
                  <th className="px-5 py-3 text-left font-bold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map(s => (
                  <tr key={s._id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-3.5 font-bold text-blue-950 text-sm">{s.case_number}</td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-sm">{s.citizen_id?.name || '—'}</div>
                      <div className="text-xs text-gray-400">{s.citizen_id?.nic}</div>
                    </td>
                    <td className="px-5 py-3.5 text-sm text-gray-700">{s.court_name}{s.court_room ? ` · ${s.court_room}` : ''}</td>
                    <td className="px-5 py-3.5">
                      <div className="text-sm text-gray-900">{fmtDate(s.hearing_date)}</div>
                      <div className="text-xs text-gray-400">{s.hearing_time}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="text-sm text-gray-700">{s.fine_id?.violation_name}</div>
                      <div className="text-xs text-red-500 font-semibold">LKR {s.fine_id?.fine_amount?.toLocaleString()}</div>
                    </td>
                    <td className="px-5 py-3.5"><StatusBadge status={s.status} /></td>
                    <td className="px-5 py-3.5">
                      <button onClick={() => { setSelected(s); setShowVerdict(false); setVError(''); setVSuccess(''); }}
                        className="text-xs font-bold text-blue-600 hover:underline">View</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Detail modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="sticky top-0 bg-white border-b border-gray-100 px-6 py-4 flex items-center justify-between">
              <div>
                <h2 className="font-black text-blue-950">{selected.case_number}</h2>
                <StatusBadge status={selected.status} />
              </div>
              <button onClick={() => setSelected(null)} className="text-gray-400 hover:text-gray-600 text-2xl">×</button>
            </div>
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <InfoBox label="Hearing Date" value={fmtDate(selected.hearing_date)} />
                <InfoBox label="Time" value={selected.hearing_time} />
                <InfoBox label="Court" value={selected.court_name} />
                <InfoBox label="Room" value={selected.court_room || '—'} />
                <InfoBox label="Type" value={selected.hearing_type?.replace('_', ' ')} />
                <InfoBox label="Judge" value={selected.judge_id?.name || 'Not assigned'} />
              </div>
              {selected.fine_id && (
                <div className="bg-red-50 rounded-xl p-4 grid grid-cols-2 gap-3 text-sm">
                  <InfoBox label="Driver" value={selected.fine_id.driver_name} />
                  <InfoBox label="Vehicle" value={selected.fine_id.vehicle_number} />
                  <InfoBox label="Violation" value={selected.fine_id.violation_name} />
                  <InfoBox label="Fine" value={<span className="font-bold text-red-600">LKR {selected.fine_id.fine_amount?.toLocaleString()}</span>} />
                </div>
              )}
              {selected.citizen_id && (
                <div className="bg-blue-50 rounded-xl p-4 grid grid-cols-2 gap-3 text-sm">
                  <InfoBox label="Citizen" value={selected.citizen_id.name} />
                  <InfoBox label="NIC" value={selected.citizen_id.nic || '—'} />
                  <InfoBox label="Email" value={selected.citizen_id.email} />
                  <InfoBox label="Phone" value={selected.citizen_id.phone} />
                </div>
              )}
              {isJudge && ['in_progress', 'completed'].includes(selected.status) && (
                !showVerdict ? (
                  <button onClick={() => setShowVerdict(true)}
                    className="w-full py-3 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl">
                    Issue Verdict
                  </button>
                ) : (
                  <VerdictForm vForm={vForm} setVForm={setVForm} selected={selected}
                    vError={vError} vSuccess={vSuccess} vLoading={vLoading}
                    onSubmit={submitVerdict} onCancel={() => setShowVerdict(false)} />
                )
              )}
            </div>
            <div className="sticky bottom-0 border-t border-gray-100 bg-gray-50 px-6 py-3 flex justify-end">
              <button onClick={() => setSelected(null)} className="px-5 py-2 bg-blue-950 text-white font-semibold rounded-xl text-sm">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   TAB: SCHEDULING
═══════════════════════════════════════════════════════════════════════════ */
function SchedulingTab({ token, authHdr, isAdmin }: { token: string; authHdr: any; isAdmin: boolean }) {
  const [slots, setSlots]       = useState<Slot[]>([]);
  const [loading, setLoading]   = useState(true);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);
  const [error, setError]       = useState('');
  const [success, setSuccess]   = useState('');
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    court_name: '', court_room: '', date: '', slot_start: '', slot_end: '', duration_hours: '1',
  });
  const [filterDate, setFilterDate] = useState('');
  const [courtQuery, setCourtQuery]       = useState('');
  const [courtOpen,  setCourtOpen]        = useState(false);
  const courtBoxRef = useRef<HTMLDivElement>(null);

  // Close court suggestions on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (courtBoxRef.current && !courtBoxRef.current.contains(e.target as Node)) {
        setCourtOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const fetchSlots = useCallback(async () => {
    setLoading(true);
    try {
      const res  = await fetch('/api/court/availability', { headers: authHdr });
      const data = await res.json();
      setSlots(data.data || []);
    } catch { setError('Failed to load slots'); }
    setLoading(false);
  }, []);

  useEffect(() => { fetchSlots(); }, []);

  async function createSlot() {
    setError(''); setSuccess('');
    if (!form.court_name || !form.date || !form.slot_start || !form.slot_end) {
      setError('Court name, date, and times are required'); return;
    }
    setCreating(true);
    try {
      const res  = await fetch('/api/court/availability', { method: 'POST', headers: authHdr, body: JSON.stringify({ ...form, duration_hours: parseFloat(form.duration_hours) }) });
      const data = await res.json();
      if (!data.success) { setError(data.message || 'Failed to create slot'); }
      else {
        setSuccess('Slot created successfully');
        setShowForm(false);
        setForm({ court_name: '', court_room: '', date: '', slot_start: '', slot_end: '', duration_hours: '1' });
        setCourtQuery('');
        await fetchSlots();
      }
    } catch { setError('Request failed'); }
    setCreating(false);
  }

  async function deleteSlot(id: string) {
    if (!confirm('Delete this slot?')) return;
    setDeleting(id); setError(''); setSuccess('');
    try {
      const res  = await fetch(`/api/court/availability/${id}`, { method: 'DELETE', headers: authHdr });
      const data = await res.json();
      if (!data.success) setError(data.message || 'Failed to delete slot');
      else { setSuccess('Slot deleted'); setSlots(prev => prev.filter(s => s._id !== id)); }
    } catch { setError('Request failed'); }
    setDeleting(null);
  }

  const filtered = slots.filter(s => !filterDate || s.date.startsWith(filterDate));

  const groupedSlots = filtered.reduce<Record<string, Slot[]>>((acc, s) => {
    const key = fmtDate(s.date);
    (acc[key] = acc[key] || []).push(s);
    return acc;
  }, {});

  if (loading) return <LoadingSpinner />;

  return (
    <div className="p-6 space-y-5">
      {error   && <AlertBanner msg={error}   onClose={() => setError('')}   />}
      {success && <AlertBanner msg={success} onClose={() => setSuccess('')} type="success" />}

      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <input type="date" value={filterDate} onChange={e => setFilterDate(e.target.value)}
            className="border border-gray-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200" />
          {filterDate && <button onClick={() => setFilterDate('')} className="text-xs text-gray-400 hover:text-gray-600">Clear</button>}
        </div>
        {isAdmin && (
          <button onClick={() => setShowForm(s => !s)}
            className="flex items-center gap-2 bg-blue-950 hover:bg-blue-900 text-white font-bold px-4 py-2.5 rounded-xl text-sm transition-colors">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
            {showForm ? 'Cancel' : 'Add New Slot'}
          </button>
        )}
      </div>

      {/* Create form */}
      {showForm && isAdmin && (
        <div className="bg-white rounded-2xl border-2 border-blue-200 p-6 space-y-4">
          <h3 className="font-bold text-blue-950">Create Availability Slot</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Court Name — typeahead combobox */}
            <div className="sm:col-span-2 relative" ref={courtBoxRef}>
              <label className="text-xs font-bold text-gray-700 mb-1 block">Court Name *</label>
              <input
                type="text"
                placeholder="Type to search courts…"
                value={courtQuery || form.court_name}
                onFocus={() => setCourtOpen(true)}
                onChange={e => {
                  setCourtQuery(e.target.value);
                  setForm({ ...form, court_name: '' });
                  setCourtOpen(true);
                }}
                className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
              />
              {courtOpen && (() => {
                const q = courtQuery.toLowerCase();
                const magMatches = MAGISTRATES_COURTS.filter(c => c.toLowerCase().includes(q));
                const highMatches = CIVIL_APPELLATE_HIGH_COURTS.filter(c => c.toLowerCase().includes(q));
                if (magMatches.length === 0 && highMatches.length === 0) return null;
                return (
                  <ul className="absolute z-50 mt-1 w-full bg-white border border-gray-200 rounded-xl shadow-lg max-h-60 overflow-y-auto text-sm">
                    {magMatches.length > 0 && (
                      <>
                        <li className="px-3 py-1.5 text-xs font-bold text-gray-400 uppercase tracking-widest bg-gray-50 sticky top-0">Magistrate&apos;s Courts</li>
                        {magMatches.map(c => (
                          <li key={c}
                            onMouseDown={() => {
                              setForm({ ...form, court_name: c });
                              setCourtQuery('');
                              setCourtOpen(false);
                            }}
                            className="px-3 py-2 cursor-pointer hover:bg-blue-50 hover:text-blue-900">
                            {c}
                          </li>
                        ))}
                      </>
                    )}
                    {highMatches.length > 0 && (
                      <>
                        <li className="px-3 py-1.5 text-xs font-bold text-gray-400 uppercase tracking-widest bg-gray-50 sticky top-0">Civil Appellate High Courts</li>
                        {highMatches.map(c => (
                          <li key={c}
                            onMouseDown={() => {
                              setForm({ ...form, court_name: c });
                              setCourtQuery('');
                              setCourtOpen(false);
                            }}
                            className="px-3 py-2 cursor-pointer hover:bg-blue-50 hover:text-blue-900">
                            {c}
                          </li>
                        ))}
                      </>
                    )}
                  </ul>
                );
              })()}
            </div>
            {/* Remaining fields */}
            {[
              ['court_room',     'Court Room',          'text',   'e.g. Court Room 3'],
              ['date',           'Date *',               'date',   ''],
              ['slot_start',     'Start Time *',         'time',   ''],
              ['slot_end',       'End Time *',            'time',   ''],
              ['duration_hours', 'Duration (hours)',     'number', '1'],
            ].map(([key, label, type, placeholder]) => (
              <div key={key}>
                <label className="text-xs font-bold text-gray-700 mb-1 block">{label}</label>
                <input type={type} placeholder={placeholder as string}
                  value={(form as any)[key]}
                  onChange={e => setForm({ ...form, [key]: e.target.value })}
                  min={type === 'number' ? '0.5' : undefined}
                  step={type === 'number' ? '0.5' : undefined}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300" />
              </div>
            ))}
          </div>
          <div className="flex gap-3">
            <button onClick={() => setShowForm(false)} className="flex-1 py-2.5 border border-gray-200 text-gray-700 rounded-xl font-semibold text-sm hover:bg-gray-50">Cancel</button>
            <button onClick={createSlot} disabled={creating}
              className="flex-1 py-2.5 bg-blue-950 text-white font-bold rounded-xl text-sm hover:bg-blue-900 disabled:opacity-50">
              {creating ? 'Creating…' : 'Create Slot'}
            </button>
          </div>
        </div>
      )}

      {/* Summary stats */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Slots',    value: slots.length,                        cls: 'bg-blue-50 text-blue-700' },
          { label: 'Available',      value: slots.filter(s => s.is_available).length,  cls: 'bg-emerald-50 text-emerald-700' },
          { label: 'Booked',         value: slots.filter(s => !s.is_available).length, cls: 'bg-orange-50 text-orange-700' },
        ].map(s => (
          <div key={s.label} className={`rounded-2xl p-4 text-center ${s.cls}`}>
            <div className="text-2xl font-black">{s.value}</div>
            <div className="text-xs font-bold uppercase tracking-widest mt-0.5 opacity-70">{s.label}</div>
          </div>
        ))}
      </div>

      {/* Slot list grouped by date */}
      {Object.keys(groupedSlots).length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 py-16 text-center text-gray-400">
          <div className="text-4xl mb-3">📅</div>
          <p className="font-semibold">No slots {filterDate ? 'on this date' : 'created yet'}</p>
          {isAdmin && !showForm && <button onClick={() => setShowForm(true)} className="mt-3 text-blue-600 text-sm font-semibold hover:underline">+ Add a slot</button>}
        </div>
      ) : (
        Object.entries(groupedSlots).map(([date, daySlots]) => (
          <div key={date} className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
            <div className="px-5 py-3 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
              <h3 className="font-bold text-gray-800 text-sm">{date}</h3>
              <span className="text-xs text-gray-400">{daySlots.length} slot(s)</span>
            </div>
            <div className="divide-y divide-gray-100">
              {daySlots.map(slot => (
                <div key={slot._id} className="px-5 py-4 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4 flex-1 min-w-0">
                    <div className="text-center min-w-[60px]">
                      <div className="font-black text-blue-950 text-sm">{slot.slot_start}</div>
                      <div className="text-xs text-gray-400">to {slot.slot_end}</div>
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-gray-800 text-sm truncate">{slot.court_name}</div>
                      <div className="text-xs text-gray-500">
                        {CIVIL_APPELLATE_HIGH_COURTS.includes(slot.court_name)
                          ? <span className="text-purple-600 font-semibold">Civil Appellate High Court</span>
                          : MAGISTRATES_COURTS.includes(slot.court_name)
                          ? <span className="text-blue-600 font-semibold">Magistrate&apos;s Court</span>
                          : null}
                        {(slot.court_room || slot.duration_hours) && (CIVIL_APPELLATE_HIGH_COURTS.includes(slot.court_name) || MAGISTRATES_COURTS.includes(slot.court_name)) ? ' · ' : ''}
                        {slot.court_room} · {slot.duration_hours}h
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 flex-shrink-0">
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${slot.is_available ? 'bg-emerald-100 text-emerald-700' : 'bg-orange-100 text-orange-700'}`}>
                      {slot.is_available ? 'Available' : 'Booked'}
                    </span>
                    {isAdmin && slot.is_available && (
                      <button onClick={() => deleteSlot(slot._id)} disabled={deleting === slot._id}
                        className="text-xs text-red-600 border border-red-200 px-2.5 py-1 rounded-lg hover:bg-red-50 font-semibold disabled:opacity-50">
                        {deleting === slot._id ? '…' : 'Delete'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        ))
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   TAB: VERDICTS
═══════════════════════════════════════════════════════════════════════════ */
function VerdictsTab({ token, authHdr }: { token: string; authHdr: any }) {
  const [verdicts, setVerdicts] = useState<Verdict[]>([]);
  const [loading, setLoading]   = useState(true);
  const [selected, setSelected] = useState<Verdict | null>(null);
  const [filter, setFilter]     = useState('all');

  useEffect(() => {
    (async () => {
      try {
        const res  = await fetch('/api/court/verdicts', { headers: authHdr });
        const data = await res.json();
        setVerdicts(data.data || []);
      } catch { /* silent */ }
      setLoading(false);
    })();
  }, []);

  const filtered = filter === 'all' ? verdicts : verdicts.filter(v => v.verdict_type === filter);

  if (loading) return <LoadingSpinner />;

  return (
    <div className="p-6 space-y-4">
      {/* Filters */}
      <div className="bg-white rounded-2xl border border-gray-200 px-4 py-3 flex flex-wrap gap-2 items-center justify-between">
        <div className="flex gap-2 flex-wrap">
          {['all', 'guilty', 'not_guilty', 'dismissed', 'settled', 'reduced_fine'].map(v => (
            <button key={v} onClick={() => setFilter(v)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${filter === v ? 'bg-blue-950 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'}`}>
              {v === 'all' ? 'All' : v.replace('_', ' ')}
            </button>
          ))}
        </div>
        <span className="text-xs text-gray-400 font-semibold">{filtered.length} verdicts</span>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 py-16 text-center text-gray-400">No verdicts found</div>
      ) : (
        <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-gray-50 text-xs text-gray-500 uppercase tracking-wider border-b border-gray-200">
                <tr>
                  <th className="px-5 py-3 text-left font-bold">Case No.</th>
                  <th className="px-5 py-3 text-left font-bold">Citizen</th>
                  <th className="px-5 py-3 text-left font-bold">Verdict</th>
                  <th className="px-5 py-3 text-left font-bold">Final Amount</th>
                  <th className="px-5 py-3 text-left font-bold">Judge</th>
                  <th className="px-5 py-3 text-left font-bold">Issued</th>
                  <th className="px-5 py-3 text-left font-bold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map(v => (
                  <tr key={v._id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-5 py-3.5 font-bold text-blue-950 text-sm">{v.court_schedule_id?.case_number || '—'}</td>
                    <td className="px-5 py-3.5">
                      <div className="font-medium text-sm">{v.citizen_id?.name || '—'}</div>
                      <div className="text-xs text-gray-400">{v.citizen_id?.nic}</div>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className={`px-2.5 py-1 rounded-full text-xs font-bold capitalize ${VERDICT_CLR[v.verdict_type] || 'bg-gray-100 text-gray-600'}`}>
                        {v.verdict_type.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-bold text-blue-950 text-sm">LKR {v.final_fine_amount?.toLocaleString()}</td>
                    <td className="px-5 py-3.5 text-sm text-gray-600">{v.judge_id?.name || '—'}</td>
                    <td className="px-5 py-3.5 text-sm text-gray-600">{fmtDate(v.issued_at)}</td>
                    <td className="px-5 py-3.5">
                      <button onClick={() => setSelected(v)} className="text-xs font-bold text-blue-600 hover:underline">View</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Verdict detail modal */}
      {selected && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setSelected(null)}>
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto shadow-2xl" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-5">
              <h2 className="font-black text-blue-950 text-lg">Verdict Details</h2>
              <button onClick={() => setSelected(null)} className="text-gray-400 hover:text-gray-600 text-2xl">×</button>
            </div>
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span className={`px-3 py-1.5 rounded-full text-sm font-bold capitalize ${VERDICT_CLR[selected.verdict_type] || 'bg-gray-100 text-gray-600'}`}>
                  {selected.verdict_type.replace('_', ' ')}
                </span>
                <span className="text-xs text-gray-400">{fmtDateTime(selected.issued_at)}</span>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <InfoBox label="Case Number"   value={selected.court_schedule_id?.case_number || '—'} />
                <InfoBox label="Judge"         value={selected.judge_id?.name || '—'} />
                <InfoBox label="Citizen"       value={selected.citizen_id?.name || '—'} />
                <InfoBox label="Final Amount"  value={<span className="font-bold text-blue-950">LKR {selected.final_fine_amount?.toLocaleString()}</span>} />
                {selected.penalty_points       && <InfoBox label="Penalty Points" value={String(selected.penalty_points)} />}
                {selected.license_suspension_days && <InfoBox label="License Suspended" value={`${selected.license_suspension_days} days`} />}
                {selected.community_service_hours && <InfoBox label="Community Service" value={`${selected.community_service_hours} hrs`} />}
                <InfoBox label="Appealable"    value={selected.is_appealable ? 'Yes' : 'No'} />
                {selected.appeal_deadline && <InfoBox label="Appeal Deadline" value={fmtDate(selected.appeal_deadline)} />}
              </div>
              {selected.explanation && (
                <div className="bg-gray-50 rounded-xl p-4">
                  <p className="text-xs font-bold text-gray-500 uppercase mb-2">Judgment</p>
                  <p className="text-sm text-gray-800 leading-relaxed">{selected.explanation}</p>
                </div>
              )}
            </div>
            <button onClick={() => setSelected(null)} className="mt-5 w-full py-2.5 bg-blue-950 text-white font-bold rounded-xl text-sm">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   TAB: EVIDENCE VAULTS
═══════════════════════════════════════════════════════════════════════════ */
function VaultsTab({ token, authHdr, isAdmin }: { token: string; authHdr: any; isAdmin: boolean }) {
  const [vaults, setVaults]         = useState<VaultItem[]>([]);
  const [loading, setLoading]       = useState(true);
  const [search, setSearch]         = useState('');
  const [selected, setSelected]     = useState<VaultItem | null>(null);
  const [evidence, setEvidence]     = useState<Evidence[]>([]);
  const [evLoading, setEvLoading]   = useState(false);
  const [error, setError]           = useState('');
  const [success, setSuccess]       = useState('');
  const [deletingEv, setDeletingEv] = useState<string | null>(null);
  const [deletingVault, setDeletingVault]     = useState(false);
  const [confirmDeleteVault, setConfirmDeleteVault] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res  = await fetch('/api/vaults?status=escalated_to_court&limit=100', { headers: authHdr });
        const data = await res.json();
        setVaults(data.vaults || data.data || []);
      } catch { /* silent */ }
      setLoading(false);
    })();
  }, []);

  async function openVault(v: VaultItem) {
    setSelected(v); setEvidence([]); setError(''); setSuccess(''); setConfirmDeleteVault(false);
    setEvLoading(true);
    try {
      const res  = await fetch(`/api/vaults/${v.vault_id}`, { headers: authHdr });
      const data = await res.json();
      if (data.success) setEvidence(data.evidence_files || []);
    } catch { /* silent */ }
    setEvLoading(false);
  }

  async function deleteEvidence(id: string, name: string) {
    if (!selected || !confirm(`Delete "${name}"? This cannot be undone.`)) return;
    setDeletingEv(id); setError(''); setSuccess('');
    const res  = await fetch(`/api/vaults/${selected.vault_id}/evidence/${id}`, { method: 'DELETE', headers: authHdr });
    const data = await res.json();
    if (data.success) { setSuccess(data.message); setEvidence(prev => prev.filter(e => e._id !== id)); }
    else setError(data.message || 'Failed to delete evidence');
    setDeletingEv(null);
  }

  async function deleteVault() {
    if (!selected) return;
    setDeletingVault(true); setError(''); setSuccess('');
    const res  = await fetch(`/api/vaults/${selected.vault_id}`, { method: 'DELETE', headers: authHdr });
    const data = await res.json();
    if (data.success) {
      setSuccess(data.message);
      setVaults(vs => vs.filter(v => v._id !== selected._id));
      setSelected(null);
    } else setError(data.message || 'Failed to delete vault');
    setDeletingVault(false);
    setConfirmDeleteVault(false);
  }

  const filtered = vaults.filter(v =>
    !search || v.vault_id.toLowerCase().includes(search.toLowerCase()) ||
    v.citizen_id?.name?.toLowerCase().includes(search.toLowerCase()) ||
    v.fine_id?.vehicle_number?.toLowerCase().includes(search.toLowerCase()) ||
    v.fine_id?.violation_name?.toLowerCase().includes(search.toLowerCase())
  );

  if (loading) return <LoadingSpinner />;

  return (
    <div className="h-full flex flex-col lg:flex-row overflow-hidden" style={{ minHeight: 'calc(100vh - 73px)' }}>
      {/* Left panel: vault list */}
      <div className="w-full lg:w-96 xl:w-[400px] flex-shrink-0 border-r border-gray-200 bg-white flex flex-col overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex-shrink-0">
          <input type="text" placeholder="Search vault ID, citizen, vehicle…"
            value={search} onChange={e => setSearch(e.target.value)}
            className="w-full border border-gray-200 rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-200" />
          <div className="mt-2 flex items-center justify-between text-xs text-gray-400">
            <span>{filtered.length} vault(s) found</span>
            {search && <button onClick={() => setSearch('')} className="hover:text-gray-600 font-semibold">Clear</button>}
          </div>
        </div>
        <div className="overflow-y-auto flex-1 divide-y divide-gray-100">
          {filtered.length === 0 ? (
            <div className="py-16 text-center text-gray-400 text-sm">No vaults found</div>
          ) : filtered.map(v => (
            <button key={v._id} onClick={() => openVault(v)}
              className={`w-full text-left px-4 py-4 hover:bg-blue-50 transition-colors ${selected?._id === v._id ? 'bg-blue-50 border-l-4 border-blue-600' : ''}`}>
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1 min-w-0">
                  <p className="font-mono text-xs text-gray-400">{v.vault_id}</p>
                  <p className="font-bold text-gray-800 text-sm truncate">{v.citizen_id?.name || v.fine_id?.driver_name || '—'}</p>
                  <p className="text-xs text-gray-500 truncate">{v.fine_id?.violation_name} · {v.fine_id?.vehicle_number}</p>
                  <p className="text-xs text-gray-400">LKR {v.fine_id?.fine_amount?.toLocaleString()}</p>
                </div>
                <span className={`text-xs font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${VAULT_STATUS_CFG[v.status]?.cls || 'bg-gray-100 text-gray-500'}`}>
                  {VAULT_STATUS_CFG[v.status]?.label || v.status}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Right panel: detail */}
      <div className="flex-1 overflow-y-auto bg-gray-50">
        {!selected ? (
          <div className="h-full flex items-center justify-center flex-col text-gray-300 p-8">
            <svg className="w-20 h-20 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M5 8h14M5 8a2 2 0 110-4h14a2 2 0 110 4M5 8v10a2 2 0 002 2h10a2 2 0 002-2V8m-9 4h4" />
            </svg>
            <p className="text-lg font-semibold">Select a vault</p>
            <p className="text-sm mt-1 text-center">Click any case from the list to view evidence files</p>
          </div>
        ) : (
          <div className="p-6 space-y-5">
            {error   && <AlertBanner msg={error}   onClose={() => setError('')}   />}
            {success && <AlertBanner msg={success} onClose={() => setSuccess('')} type="success" />}

            {/* Vault header card */}
            <div className="bg-white rounded-2xl border border-gray-200 overflow-hidden">
              <div className="bg-blue-950 px-5 py-4 flex items-center justify-between">
                <div>
                  <p className="text-blue-200/60 text-xs font-mono">{selected.vault_id}</p>
                  <h2 className="text-white font-black text-lg">{selected.citizen_id?.name || selected.fine_id?.driver_name}</h2>
                </div>
                <span className={`text-xs font-semibold px-3 py-1 rounded-full ${VAULT_STATUS_CFG[selected.status]?.cls || 'bg-gray-100'}`}>
                  {VAULT_STATUS_CFG[selected.status]?.label || selected.status}
                </span>
              </div>
              <div className="px-5 py-4 grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm">
                <InfoBox label="Citizen"  value={selected.citizen_id?.name} />
                <InfoBox label="NIC"      value={selected.citizen_id?.nic || '—'} />
                <InfoBox label="Phone"    value={selected.citizen_id?.phone} />
                <InfoBox label="Officer"  value={selected.officer_id?.name || '—'} />
                <InfoBox label="Violation" value={selected.fine_id?.violation_name} />
                <InfoBox label="Fine"     value={<span className="font-bold text-red-600">LKR {selected.fine_id?.fine_amount?.toLocaleString()}</span>} />
              </div>
              {isAdmin && (
                <div className="px-5 pb-4">
                  {!confirmDeleteVault ? (
                    <button onClick={() => setConfirmDeleteVault(true)}
                      className="text-xs font-bold text-red-600 border border-red-200 px-3 py-1.5 rounded-lg hover:bg-red-50 transition-colors">
                      Delete Entire Vault
                    </button>
                  ) : (
                    <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between gap-4 flex-wrap">
                      <p className="text-xs text-red-700 font-semibold">Permanently delete vault + ALL evidence files. Cannot be undone.</p>
                      <div className="flex gap-2 flex-shrink-0">
                        <button onClick={() => setConfirmDeleteVault(false)} className="text-xs border border-gray-200 px-3 py-1.5 rounded-lg font-semibold hover:bg-gray-50">Cancel</button>
                        <button onClick={deleteVault} disabled={deletingVault}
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
              {evLoading ? (
                <div className="flex items-center justify-center py-10">
                  <div className="w-7 h-7 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" />
                </div>
              ) : evidence.length === 0 ? (
                <div className="py-12 text-center text-gray-400 text-sm">No evidence files uploaded yet</div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {evidence.map(ef => (
                    <div key={ef._id} className="px-5 py-4 flex items-start gap-4">
                      <div className="text-2xl flex-shrink-0">{fileIcon(ef.file_type)}</div>
                      <div className="flex-1 min-w-0">
                        <p className="font-semibold text-gray-800 text-sm truncate">{ef.original_name}</p>
                        <p className="text-xs text-gray-500">{ef.file_type} · {fmtSize(ef.file_size)} · by {ef.uploaded_by?.name} ({ef.uploaded_by?.role})</p>
                        {ef.description && <p className="text-xs text-gray-400 italic mt-0.5">{ef.description}</p>}
                        {ef.hash && <p className="text-xs text-gray-300 font-mono truncate mt-0.5">SHA-256: {ef.hash}</p>}
                        <div className="flex gap-2 mt-2">
                          <a href={ef.file_url} target="_blank" rel="noopener noreferrer"
                            className="text-xs text-blue-600 border border-blue-200 px-2 py-1 rounded-lg hover:bg-blue-50 font-semibold">View</a>
                          <a href={ef.file_url} download
                            className="text-xs text-gray-600 border border-gray-200 px-2 py-1 rounded-lg hover:bg-gray-50 font-semibold">Download</a>
                          {isAdmin && (
                            <button onClick={() => deleteEvidence(ef._id, ef.original_name)}
                              disabled={deletingEv === ef._id}
                              className="text-xs text-red-600 border border-red-200 px-2 py-1 rounded-lg hover:bg-red-50 font-semibold disabled:opacity-50">
                              {deletingEv === ef._id ? '…' : 'Delete'}
                            </button>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-gray-400 flex-shrink-0">{fmtDate(ef.uploaded_at)}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════════════════════════
   SHARED COMPONENTS
═══════════════════════════════════════════════════════════════════════════ */
function InfoBox({ label, value }: { label: string; value: any }) {
  return (
    <div>
      <p className="text-xs text-gray-400 uppercase tracking-wider font-semibold mb-0.5">{label}</p>
      <div className="text-sm font-semibold text-gray-800">{value ?? '—'}</div>
    </div>
  );
}

function LoadingSpinner() {
  return (
    <div className="flex items-center justify-center py-24">
      <div className="w-10 h-10 border-4 border-blue-200 border-t-blue-950 rounded-full animate-spin" />
    </div>
  );
}

function AlertBanner({ msg, onClose, type = 'error' }: { msg: string; onClose: () => void; type?: 'error' | 'success' }) {
  return (
    <div className={`p-4 rounded-xl text-sm flex items-center justify-between border ${type === 'error' ? 'bg-red-50 border-red-200 text-red-700' : 'bg-emerald-50 border-emerald-200 text-emerald-700'}`}>
      <span>{msg}</span>
      <button onClick={onClose} className="ml-3 font-bold opacity-60 hover:opacity-100 text-lg leading-none">×</button>
    </div>
  );
}

function VerdictForm({ vForm, setVForm, selected, vError, vSuccess, vLoading, onSubmit, onCancel }: any) {
  return (
    <div className="bg-amber-50 border-2 border-amber-200 rounded-xl p-5 space-y-4">
      <h3 className="font-bold text-amber-900">Issue Verdict</h3>
      {vError   && <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{vError}</p>}
      {vSuccess && <p className="text-sm text-emerald-600 bg-emerald-50 rounded-lg px-3 py-2">{vSuccess}</p>}
      <div>
        <label className="text-xs font-bold text-amber-900 mb-1 block">Verdict Type *</label>
        <select value={vForm.verdict_type} onChange={(e: any) => setVForm({ ...vForm, verdict_type: e.target.value })}
          className="w-full border-2 border-amber-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none">
          <option value="">Select…</option>
          <option value="guilty">Guilty</option>
          <option value="not_guilty">Not Guilty</option>
          <option value="dismissed">Dismissed</option>
          <option value="settled">Settled</option>
          <option value="reduced_fine">Reduced Fine</option>
        </select>
      </div>
      {vForm.verdict_type === 'reduced_fine' && (
        <div>
          <label className="text-xs font-bold text-amber-900 mb-1 block">Reduced Amount (LKR) *</label>
          <input type="number" value={vForm.reduced_fine_amount}
            onChange={(e: any) => setVForm({ ...vForm, reduced_fine_amount: e.target.value })}
            placeholder={`Must be less than LKR ${selected?.fine_id?.fine_amount}`}
            className="w-full border-2 border-amber-200 rounded-xl px-4 py-2.5 text-sm focus:outline-none" />
        </div>
      )}
      <div>
        <label className="text-xs font-bold text-amber-900 mb-1 block">Explanation *</label>
        <textarea rows={3} value={vForm.explanation}
          onChange={(e: any) => setVForm({ ...vForm, explanation: e.target.value })}
          placeholder="Detailed reasoning…"
          className="w-full border-2 border-amber-200 rounded-xl px-4 py-2.5 text-sm resize-none focus:outline-none" />
      </div>
      <div className="grid grid-cols-3 gap-3">
        {[['penalty_points','Penalty Pts'],['license_suspension_days','Suspension (days)'],['community_service_hours','Comm. Service (hrs)']].map(([k,l]) => (
          <div key={k}>
            <label className="text-xs font-bold text-amber-900 mb-1 block">{l}</label>
            <input type="number" min="0" value={vForm[k]}
              onChange={(e: any) => setVForm({ ...vForm, [k]: e.target.value })}
              className="w-full border-2 border-amber-200 rounded-xl px-3 py-2 text-sm focus:outline-none" />
          </div>
        ))}
      </div>
      <label className="flex items-center gap-3 cursor-pointer">
        <input type="checkbox" checked={vForm.is_appealable}
          onChange={(e: any) => setVForm({ ...vForm, is_appealable: e.target.checked })}
          className="w-4 h-4 accent-amber-600" />
        <span className="text-sm font-semibold text-amber-900">Verdict is appealable</span>
      </label>
      <div className="flex gap-3">
        <button onClick={onCancel} className="flex-1 py-2.5 border-2 border-amber-200 text-amber-900 font-bold rounded-xl text-sm">Cancel</button>
        <button onClick={onSubmit} disabled={vLoading}
          className="flex-1 py-2.5 bg-amber-600 text-white font-bold rounded-xl text-sm hover:bg-amber-700 disabled:opacity-50">
          {vLoading ? 'Submitting…' : 'Submit Verdict'}
        </button>
      </div>
    </div>
  );
}
