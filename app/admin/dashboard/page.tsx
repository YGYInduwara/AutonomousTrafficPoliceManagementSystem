'use client';
export const dynamic = 'force-dynamic';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import Link from 'next/link';

/* ─── Icon helper ───────────────────────────────────────────────────────── */
function Icon({ d, className = 'w-5 h-5' }: { d: string; className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} />
    </svg>
  );
}

const P = {
  home:    'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
  officer: 'M12 4.354a4 4 0 110 5.292M15 21H3a6 6 0 010-12h12a6 6 0 010 12z',
  scale:   'M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3',
  doc:     'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2',
  check:   'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z',
  map:     'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z',
  clock:   'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
  chart:   'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z',
  card:    'M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z',
  logout:  'M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1',
  menu:    'M4 6h16M4 12h16M4 18h16',
  license: 'M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2',
};

/* ─── Nav items (link-based — admin navigates to sub-pages) ─────────────── */
const NAV_GROUPS = [
  {
    label: 'OVERVIEW',
    items: [
      { name: 'Dashboard',        href: '/admin/dashboard',        icon: P.home,    active: true },
      { name: 'Analytics',        href: '/admin/analytics',        icon: P.chart },
    ],
  },
  {
    label: 'MANAGEMENT',
    items: [
      { name: 'Manage Officers',  href: '/admin/policemans',       icon: P.officer },
      { name: 'Manage Lawyers',   href: '/admin/lawyers',          icon: P.scale },
      { name: 'Duty Assignments', href: '/admin/duty-assignments', icon: P.clock },
    ],
  },
  {
    label: 'FINES & RECORDS',
    items: [
      { name: 'Manage Fines',     href: '/admin/fines',            icon: P.doc },
      { name: 'All Fines',        href: '/admin/all-fines',        icon: P.check },
      { name: 'Violation Map',    href: '/admin/locations',        icon: P.map },
    ],
  },
  {
    label: 'LICENSING',
    items: [
      { name: 'License Access',     href: '/admin/license-access',    icon: P.license },
      { name: 'License Locations',  href: '/admin/license-locations', icon: P.map },
    ],
  },
];

export default function AdminDashboard() {
  const router = useRouter();
  const [user, setUser]           = useState<any>(null);
  const [fines, setFines]         = useState<any[]>([]);
  const [loading, setLoading]     = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [clock, setClock]         = useState('');
  const [stats, setStats] = useState({
    totalFines: 0, totalAmount: 0, paidFines: 0, pendingFines: 0,
  });

  useEffect(() => {
    const tick = () =>
      setClock(new Date().toLocaleTimeString('en-LK', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem('token');
      const userData = localStorage.getItem('user');
      if (!token || !userData) { router.push('/login'); return; }
      try {
        const parsedUser = JSON.parse(userData);
        if (parsedUser.role !== 'admin') { router.push('/login'); return; }
        setUser(parsedUser);
        fetchFines(token);
      } catch { router.push('/login'); }
    };
    checkAuth();
  }, [router]);

  const fetchFines = async (token: string) => {
    try {
      const response = await axios.get('/api/fines', { headers: { Authorization: `Bearer ${token}` } });
      const finesList = response.data.fines;
      setFines(finesList);
      const totalAmount = finesList.reduce((sum: number, f: any) => sum + parseFloat(f.fine_amount), 0);
      setStats({
        totalFines:   finesList.length,
        totalAmount,
        paidFines:    finesList.filter((f: any) => f.status === 'paid').length,
        pendingFines: finesList.filter((f: any) => f.status === 'issued' || f.status === 'pending').length,
      });
    } catch (err) {
      console.error('Fetch fines error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/login');
  };

  const collectionRate = stats.totalFines > 0
    ? ((stats.paidFines / stats.totalFines) * 100).toFixed(1)
    : '0.0';
  const avgFine = stats.totalFines > 0
    ? (stats.totalAmount / stats.totalFines).toFixed(0)
    : '0';
  const paidAmount = fines
    .filter(f => f.status === 'paid')
    .reduce((s, f) => s + parseFloat(f.fine_amount), 0);
  const outstanding = stats.totalAmount - paidAmount;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-gray-700 font-semibold">Loading admin dashboard...</p>
        </div>
      </div>
    );
  }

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
              <p className="text-blue-300 text-[11px] mt-0.5 font-medium">Admin Panel</p>
            </div>
          </div>
        </div>

        {/* User card */}
        <div className="px-4 py-4 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center gap-3 p-3 bg-blue-900 rounded-xl">
            <div className="w-10 h-10 bg-blue-700 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
              {user?.name?.charAt(0)?.toUpperCase() || 'A'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-white text-sm font-semibold truncate">{user?.name || 'Administrator'}</p>
              <p className="text-blue-300 text-[11px]">System Administrator</p>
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
                {group.items.map(item => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-left transition-all duration-150
                      ${item.active
                        ? 'bg-blue-700 text-white shadow-sm'
                        : 'text-blue-200 hover:bg-blue-900 hover:text-white'}`}
                  >
                    <Icon d={item.icon} className="w-4 h-4 flex-shrink-0" />
                    <span className="font-medium">{item.name}</span>
                  </Link>
                ))}
              </div>
            </div>
          ))}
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
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-gray-100">
              <Icon d={P.menu} className="w-5 h-5 text-gray-600" />
            </button>
            <div>
              <h1 className="text-lg font-black text-gray-900">Admin Dashboard</h1>
              <p className="text-xs text-gray-400 hidden sm:block">ATPMS · System Administration</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden sm:block text-xs text-gray-500 font-medium">
              Welcome, <span className="text-gray-900 font-bold">{user?.name}</span>
            </span>
            <span className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 border border-blue-200 rounded-full text-xs font-bold text-blue-700">
              <span className="w-1.5 h-1.5 bg-blue-600 rounded-full" />
              Admin
            </span>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6 space-y-6">

          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Total Fines',   value: stats.totalFines,     sub: 'All violations',    icon: P.doc },
              { label: 'Total Revenue', value: `LKR ${(stats.totalAmount / 1000).toFixed(1)}K`, sub: 'Total fine value', icon: P.card },
              { label: 'Paid Fines',    value: stats.paidFines,      sub: 'Payment completed', icon: P.check },
              { label: 'Pending',       value: stats.pendingFines,   sub: 'Awaiting payment',  icon: P.clock },
            ].map((s, i) => (
              <div key={i} className="bg-white rounded-xl border border-gray-200 shadow-sm border-l-4 border-l-blue-600 p-5">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-gray-500 text-xs font-semibold uppercase tracking-wider">{s.label}</p>
                    <p className="text-3xl font-black mt-1 text-gray-900">{s.value}</p>
                    <p className="text-gray-400 text-xs mt-1">{s.sub}</p>
                  </div>
                  <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center flex-shrink-0">
                    <Icon d={s.icon} className="w-5 h-5 text-blue-600" />
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Quick Actions */}
          <div>
            <h2 className="font-bold text-gray-900 mb-3">Quick Actions</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {[
                { name: 'Manage Officers',  href: '/admin/policemans',       icon: P.officer, desc: 'Create and manage police officers' },
                { name: 'Manage Lawyers',   href: '/admin/lawyers',          icon: P.scale,   desc: 'Approve and manage legal professionals' },
                { name: 'Manage Fines',     href: '/admin/fines',            icon: P.doc,     desc: 'Edit and delete fine records' },
                { name: 'All Fines',        href: '/admin/all-fines',        icon: P.check,   desc: 'Review all violations and payments' },
                { name: 'Violation Map',    href: '/admin/locations',        icon: P.map,     desc: 'Interactive map of all violations' },
                { name: 'Duty Assignments', href: '/admin/duty-assignments', icon: P.clock,   desc: 'Assign officers and send SMS alerts' },
                { name: 'Analytics',        href: '/admin/analytics',        icon: P.chart,   desc: 'Officer performance and system metrics' },
                { name: 'License Access',   href: '/admin/license-access',   icon: P.license, desc: 'Manage license access permissions' },
              ].map((a, i) => (
                <Link key={i} href={a.href}
                  className="bg-white border border-gray-200 rounded-xl p-4 flex items-start gap-3 transition-all duration-150 hover:border-blue-300 hover:bg-blue-50 group">
                  <div className="w-9 h-9 bg-blue-50 group-hover:bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors">
                    <Icon d={a.icon} className="w-4 h-4 text-blue-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-bold text-sm text-gray-900">{a.name}</p>
                    <p className="text-xs text-gray-500 mt-0.5 leading-snug">{a.desc}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          {/* Bottom row */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Recent violations table */}
            <div className="lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                <h2 className="font-bold text-gray-900">Recent Violations</h2>
                <Link href="/admin/all-fines" className="text-xs font-semibold text-blue-700 hover:text-blue-800">
                  View all →
                </Link>
              </div>
              {fines.length === 0 ? (
                <div className="text-center py-12">
                  <Icon d={P.doc} className="w-10 h-10 text-gray-200 mx-auto mb-2" />
                  <p className="text-gray-400 text-sm">No violations recorded.</p>
                </div>
              ) : (
                <div className="divide-y divide-gray-50">
                  {fines.slice(0, 8).map((fine, idx) => (
                    <div key={idx} className="px-5 py-3.5 flex justify-between items-center hover:bg-blue-50/50 transition-colors">
                      <div>
                        <p className="font-bold text-sm text-gray-900">{fine.vehicle_number}</p>
                        <p className="text-xs text-gray-500 font-mono">{fine.nic}</p>
                        <p className="text-xs text-gray-400 mt-0.5">
                          {new Date(fine.recorded_at).toLocaleDateString('en-LK', { year: 'numeric', month: 'short', day: 'numeric' })}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-black text-sm text-red-600">LKR {parseFloat(fine.fine_amount).toFixed(0)}</p>
                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-bold mt-1
                          ${fine.status === 'paid'   ? 'bg-green-100 text-green-700'
                          : fine.status === 'issued' ? 'bg-blue-100 text-blue-700'
                          : 'bg-amber-100 text-amber-700'}`}>
                          {fine.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Summary metrics */}
            <div className="space-y-4">
              <div className="bg-white rounded-xl border border-gray-200 shadow-sm border-l-4 border-l-blue-600 p-5">
                <p className="text-gray-500 text-xs font-semibold uppercase tracking-wider">Collection Rate</p>
                <p className="text-4xl font-black mt-1 text-gray-900">{collectionRate}%</p>
                <p className="text-gray-400 text-xs mt-1">
                  {stats.paidFines} of {stats.totalFines} fines paid
                </p>
                <div className="mt-3 h-2 bg-gray-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full transition-all"
                    style={{ width: `${collectionRate}%` }}
                  />
                </div>
              </div>

              <div className="bg-white rounded-xl border border-gray-200 shadow-sm border-l-4 border-l-blue-600 p-5">
                <p className="text-gray-500 text-xs font-semibold uppercase tracking-wider">Avg Fine Amount</p>
                <p className="text-2xl font-black mt-1 text-gray-900">LKR {avgFine}</p>
                <p className="text-gray-400 text-xs mt-1">Per violation</p>
              </div>

              <div className="bg-white rounded-xl border border-gray-200 shadow-sm border-l-4 border-l-red-500 p-5">
                <p className="text-gray-500 text-xs font-semibold uppercase tracking-wider mb-1">Outstanding</p>
                <p className="text-2xl font-black text-red-600">LKR {outstanding.toFixed(0)}</p>
                <p className="text-gray-400 text-xs mt-1">Uncollected revenue</p>
              </div>

              <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-5">
                <p className="text-gray-500 text-xs font-semibold uppercase tracking-wider mb-3">Fine Status Breakdown</p>
                <div className="space-y-2">
                  {[
                    { label: 'Paid',    count: stats.paidFines,    color: 'bg-green-500' },
                    { label: 'Pending', count: stats.pendingFines, color: 'bg-amber-500' },
                    { label: 'Other',   count: stats.totalFines - stats.paidFines - stats.pendingFines, color: 'bg-gray-300' },
                  ].map(row => (
                    <div key={row.label} className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full flex-shrink-0 ${row.color}`} />
                      <span className="text-xs text-gray-600 flex-1">{row.label}</span>
                      <span className="text-xs font-bold text-gray-900">{row.count}</span>
                      <div className="w-20 h-1.5 bg-gray-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${row.color}`}
                          style={{ width: stats.totalFines > 0 ? `${(row.count / stats.totalFines) * 100}%` : '0%' }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

        </div>
      </main>
    </div>
  );
}
