'use client';

import Link from 'next/link';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface DashboardStats {
    today: number;
    thisWeek: number;
    totalRevenue: number;
    pending: number;
}

interface RecentFine {
    _id: string;
    vehicleNumber: string;
    violationType: string;
    amount: number;
    createdAt: string;
    status: string;
}

interface VerifyResult {
    nic: string;
    driver_name: string;
    phone: string;
    totalFines: number;
    finesUnpaid: number;
    penaltyPoints: number;
    status: 'good' | 'moderate' | 'risky' | 'suspended';
}

export default function PoliceDashboard() {
    const router = useRouter();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [user, setUser] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState<DashboardStats | null>(null);
    const [recentFines, setRecentFines] = useState<RecentFine[]>([]);
    const [initialLoad, setInitialLoad] = useState(true);

    // Verify License states
    const [licenseQuery, setLicenseQuery] = useState('');
    const [verifying, setVerifying] = useState(false);
    const [verifyResult, setVerifyResult] = useState<VerifyResult | null>(null);
    const [verifyError, setVerifyError] = useState('');

    const menuItems = [
        { name: 'Dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6', active: true },
        { name: 'My Duty', icon: 'M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l5.447 2.724A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7', href: '/police/my-duty' },
        { name: 'Add Fine', icon: 'M12 4v16m8-8H4', href: '/police/add-fine' },
        { name: 'My Records', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2', href: '/police/records' },
        { name: 'Verify License', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z', href: '/police/verify' },
        { name: 'Locations', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z', href: '/police/locations' },
        { name: 'My Profile', icon: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z', href: '/police/profile' },
    ];

    // ── Data fetching ──────────────────────────────────────────
    const fetchDashboardData = useCallback(async (officerId: string, silent = false) => {
        try {
            if (!officerId || officerId === 'undefined') return;
            const res = await fetch(`/api/police/dashboard?officerId=${encodeURIComponent(officerId)}`);
            if (!res.ok) throw new Error('Failed');
            const data = await res.json();
            setStats(data.stats);
            setRecentFines(data.recentFines || []);
        } catch {
            if (!silent) {
                setStats({ today: 0, thisWeek: 0, totalRevenue: 0, pending: 0 });
                setRecentFines([]);
            }
        } finally {
            if (!silent) setInitialLoad(false);
        }
    }, []);

    useEffect(() => {
        let interval: NodeJS.Timeout;

        const init = async () => {
            const token = localStorage.getItem('token');
            const userData = localStorage.getItem('user');
            if (!token || !userData) { router.push('/login'); return; }

            try {
                const parsed = JSON.parse(userData);
                if (parsed.role !== 'police') { router.push('/login'); return; }
                setUser(parsed);

                const id = parsed.id || parsed._id;
                if (id) {
                    await fetchDashboardData(id);
                    // Poll every 10 seconds silently
                    interval = setInterval(() => fetchDashboardData(id, true), 10000);
                }
            } catch {
                router.push('/login');
            } finally {
                setLoading(false);
            }
        };

        init();
        return () => clearInterval(interval);
    }, [router, fetchDashboardData]);

    // ── Verify License handler ────────────────────────────────
    const handleVerify = async () => {
        if (!licenseQuery.trim()) return;
        setVerifying(true);
        setVerifyResult(null);
        setVerifyError('');

        try {
            const token = localStorage.getItem('token');
            const res = await fetch('/api/police/verify', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
                body: JSON.stringify({ searchType: 'nic', searchQuery: licenseQuery.trim() }),
            });
            const data = await res.json();

            if (!res.ok || !data.success) {
                setVerifyError(data.message || data.error || 'No records found');
            } else if (data.data) {
                setVerifyResult(data.data);
            }
        } catch {
            setVerifyError('Connection error. Try again.');
        } finally {
            setVerifying(false);
        }
    };

    // ── Helpers ───────────────────────────────────────────────
    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        router.push('/login');
    };

    const formatDate = (dateStr: string) => {
        const d = new Date(dateStr);
        const now = new Date();
        const diffMs = now.getTime() - d.getTime();
        const diffMins = Math.floor(diffMs / 60000);

        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins}m ago`;
        if (diffMins < 1440) {
            const h = Math.floor(diffMins / 60);
            return `${h}h ago`;
        }

        const isToday = d.toDateString() === now.toDateString();
        if (isToday) {
            return 'Today, ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
        }

        const yesterday = new Date(now);
        yesterday.setDate(yesterday.getDate() - 1);
        if (d.toDateString() === yesterday.toDateString()) {
            return 'Yesterday, ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
        }

        return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) +
            ', ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    };

    const statusBadge = (s: string) => {
        switch (s) {
            case 'paid': return 'bg-emerald-50 text-emerald-700';
            case 'issued': case 'pending': return 'bg-amber-50 text-amber-700';
            case 'cancelled': return 'bg-gray-100 text-gray-500';
            default: return 'bg-blue-50 text-blue-700';
        }
    };

    const verifyStatusStyle = (s: string) => {
        switch (s) {
            case 'good': return { bg: 'bg-emerald-50', border: 'border-emerald-200', text: 'text-emerald-700', label: 'Good Standing' };
            case 'moderate': return { bg: 'bg-amber-50', border: 'border-amber-200', text: 'text-amber-700', label: 'Moderate Risk' };
            case 'risky': return { bg: 'bg-orange-50', border: 'border-orange-200', text: 'text-orange-700', label: 'High Risk' };
            case 'suspended': return { bg: 'bg-red-50', border: 'border-red-200', text: 'text-red-700', label: 'Suspended' };
            default: return { bg: 'bg-gray-50', border: 'border-gray-200', text: 'text-gray-600', label: 'Unknown' };
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <div className="text-center">
                    <div className="w-12 h-12 border-4 border-blue-950 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-gray-500 font-medium">Loading dashboard…</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-50">
            {/* ── Sidebar ─────────────────────────────────────── */}
            <aside className={`fixed inset-y-0 left-0 w-72 bg-gradient-to-b from-blue-950 to-blue-900 transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 transition-transform duration-300 z-50 shadow-2xl`}>
                <div className="flex flex-col h-full">
                    <div className="p-6 border-b border-white/10">
                        <Link href="/" className="flex items-center space-x-3 group">
                            <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center overflow-hidden group-hover:scale-105 transition-transform">
                                <img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" />
                            </div>
                            <div>
                                <span className="text-white font-bold text-xl block">ATPMS</span>
                                <span className="text-blue-300/60 text-xs">Police Portal</span>
                            </div>
                        </Link>
                    </div>

                    <div className="p-6 border-b border-white/10">
                        <div className="flex items-center space-x-3">
                            <div className="w-11 h-11 bg-blue-700/50 rounded-full flex items-center justify-center">
                                <span className="text-white font-bold text-sm">{user?.name?.split(' ').map((n: string) => n[0]).join('').slice(0, 2)}</span>
                            </div>
                            <div>
                                <div className="text-white font-semibold text-sm">{user?.name}</div>
                                <div className="text-blue-300/50 text-xs">Police Officer</div>
                            </div>
                        </div>
                    </div>

                    <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
                        {menuItems.map((item, i) => (
                            <Link
                                key={i}
                                href={item.href || '#'}
                                className={`flex items-center space-x-3 px-4 py-3 rounded-xl transition-all ${item.active
                                    ? 'bg-white text-blue-950 shadow-lg font-semibold'
                                    : 'text-blue-200/70 hover:bg-white/10 hover:text-white'
                                    }`}
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                                </svg>
                                <span className="text-sm">{item.name}</span>
                            </Link>
                        ))}
                    </nav>

                    <div className="p-4 border-t border-white/10">
                        <button onClick={handleLogout} className="w-full flex items-center space-x-3 px-4 py-3 text-blue-200/70 hover:bg-red-500/80 hover:text-white rounded-xl transition-all">
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                            </svg>
                            <span className="text-sm font-medium">Logout</span>
                        </button>
                    </div>
                </div>
            </aside>

            {sidebarOpen && <div className="fixed inset-0 bg-black/40 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />}

            {/* ── Main Content ─────────────────────────────────── */}
            <main className="lg:ml-72">
                {/* Top Bar */}
                <header className="sticky top-0 z-30 bg-white border-b border-gray-100">
                    <div className="flex items-center justify-between px-4 sm:px-6 lg:px-8 py-4">
                        <div className="flex items-center space-x-4">
                            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-gray-100">
                                <svg className="w-6 h-6 text-gray-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                                </svg>
                            </button>
                            <div>
                                <h1 className="text-xl font-bold text-gray-900">Dashboard</h1>
                                <p className="text-sm text-gray-400">Welcome back, {user?.name?.split(' ')[0]}</p>
                            </div>
                        </div>
                        <div className="flex items-center space-x-3">
                            <span className="hidden sm:flex items-center space-x-2 px-3 py-1.5 bg-emerald-50 rounded-full">
                                <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
                                <span className="text-emerald-700 text-xs font-medium">On Duty</span>
                            </span>
                        </div>
                    </div>
                </header>

                <div className="p-4 sm:p-6 lg:p-8 space-y-6">
                    {/* ── Metric Cards ──────────────────────────────── */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                        {/* Today's Fines */}
                        <div className="bg-white rounded-xl shadow-sm hover:shadow-md transition-shadow p-5">
                            <div className="flex items-center justify-between mb-3">
                                <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center">
                                    <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                                    </svg>
                                </div>
                                <span className="text-xs text-gray-400 font-medium">Today</span>
                            </div>
                            <div className="text-2xl font-bold text-gray-900">{initialLoad ? '–' : stats?.today ?? 0}</div>
                            <p className="text-xs text-gray-400 mt-1">Fines issued</p>
                        </div>

                        {/* This Week */}
                        <div className="bg-white rounded-xl shadow-sm hover:shadow-md transition-shadow p-5">
                            <div className="flex items-center justify-between mb-3">
                                <div className="w-10 h-10 bg-emerald-50 rounded-lg flex items-center justify-center">
                                    <svg className="w-5 h-5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                    </svg>
                                </div>
                                <span className="text-xs text-gray-400 font-medium">This Week</span>
                            </div>
                            <div className="text-2xl font-bold text-gray-900">{initialLoad ? '–' : stats?.thisWeek ?? 0}</div>
                            <p className="text-xs text-gray-400 mt-1">Fines issued</p>
                        </div>

                        {/* Total Revenue */}
                        <div className="bg-white rounded-xl shadow-sm hover:shadow-md transition-shadow p-5">
                            <div className="flex items-center justify-between mb-3">
                                <div className="w-10 h-10 bg-violet-50 rounded-lg flex items-center justify-center">
                                    <svg className="w-5 h-5 text-violet-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                </div>
                                <span className="text-xs text-gray-400 font-medium">All Time</span>
                            </div>
                            <div className="text-2xl font-bold text-gray-900">
                                {initialLoad ? '–' : stats ? `Rs. ${stats.totalRevenue.toLocaleString()}` : 'Rs. 0'}
                            </div>
                            <p className="text-xs text-gray-400 mt-1">Total revenue</p>
                        </div>

                        {/* Pending Review */}
                        <div className="bg-white rounded-xl shadow-sm hover:shadow-md transition-shadow p-5">
                            <div className="flex items-center justify-between mb-3">
                                <div className="w-10 h-10 bg-amber-50 rounded-lg flex items-center justify-center">
                                    <svg className="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                </div>
                                <span className="text-xs text-gray-400 font-medium">Pending</span>
                            </div>
                            <div className="text-2xl font-bold text-gray-900">{initialLoad ? '–' : stats?.pending ?? 0}</div>
                            <p className="text-xs text-gray-400 mt-1">Awaiting review</p>
                        </div>
                    </div>

                    {/* ── Quick Action Banner ──────────────────────── */}
                    <div className="bg-blue-950 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                        <div>
                            <h2 className="text-lg font-bold text-white">Issue a New Fine</h2>
                            <p className="text-blue-300/70 text-sm mt-1">Record traffic violations quickly and accurately</p>
                        </div>
                        <Link
                            href="/police/add-fine"
                            className="inline-flex items-center justify-center px-6 py-3 bg-white text-blue-950 font-semibold rounded-lg hover:bg-gray-100 transition-colors whitespace-nowrap text-sm"
                        >
                            <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                            </svg>
                            Add Fine
                        </Link>
                    </div>

                    {/* ── Main Grid ─────────────────────────────────── */}
                    <div className="grid lg:grid-cols-3 gap-6">
                        {/* Recent Fines — Left 2 Cols */}
                        <div className="lg:col-span-2 bg-white rounded-xl shadow-sm overflow-hidden">
                            <div className="px-6 py-5 border-b border-gray-100 flex items-center justify-between">
                                <div>
                                    <h3 className="font-semibold text-gray-900">Recent Fines</h3>
                                    <p className="text-xs text-gray-400 mt-0.5">Last 5 fines issued by you</p>
                                </div>
                                <Link href="/police/records" className="text-sm text-blue-600 font-medium hover:text-blue-800 transition-colors">
                                    View All →
                                </Link>
                            </div>

                            {initialLoad ? (
                                <div className="p-10 text-center">
                                    <div className="w-8 h-8 border-[3px] border-gray-200 border-t-blue-950 rounded-full animate-spin mx-auto"></div>
                                    <p className="text-gray-400 text-sm mt-3">Loading…</p>
                                </div>
                            ) : recentFines.length > 0 ? (
                                <div className="divide-y divide-gray-50">
                                    {recentFines.map((fine) => (
                                        <div key={fine._id} className="px-6 py-4 hover:bg-gray-50/50 transition-colors">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center space-x-4 min-w-0">
                                                    <div className="w-10 h-10 bg-blue-950 rounded-lg flex items-center justify-center flex-shrink-0">
                                                        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                                        </svg>
                                                    </div>
                                                    <div className="min-w-0">
                                                        <p className="font-medium text-gray-900 text-sm truncate">{fine.violationType || 'Traffic Violation'}</p>
                                                        <div className="flex items-center space-x-2 mt-1">
                                                            <span className="inline-flex items-center px-2 py-0.5 bg-gray-100 text-gray-600 rounded text-xs font-mono">{fine.vehicleNumber}</span>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="text-right flex-shrink-0 ml-4">
                                                    <p className="font-semibold text-gray-900 text-sm">Rs. {fine.amount?.toLocaleString()}</p>
                                                    <div className="flex items-center justify-end space-x-2 mt-1">
                                                        <span className={`inline-flex px-2 py-0.5 rounded text-xs font-medium ${statusBadge(fine.status)}`}>
                                                            {fine.status?.charAt(0).toUpperCase() + fine.status?.slice(1)}
                                                        </span>
                                                        <span className="text-xs text-gray-400">{formatDate(fine.createdAt)}</span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="p-10 text-center">
                                    <div className="w-14 h-14 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3">
                                        <svg className="w-7 h-7 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                        </svg>
                                    </div>
                                    <p className="text-gray-500 font-medium">No fines issued yet</p>
                                    <p className="text-gray-400 text-sm mt-1">Your recent fines will appear here</p>
                                </div>
                            )}
                        </div>

                        {/* Right Column — Verify + Emergency */}
                        <div className="space-y-6">
                            {/* Verify License Card */}
                            <div className="bg-white rounded-xl shadow-sm p-5">
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="font-semibold text-gray-900 text-sm">Quick Verify</h3>
                                    <Link href="/police/verify" className="text-xs text-blue-600 font-medium hover:text-blue-800">Full Search →</Link>
                                </div>

                                <div className="space-y-3">
                                    <div className="relative">
                                        <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                        </svg>
                                        <input
                                            type="text"
                                            placeholder="Enter NIC number"
                                            value={licenseQuery}
                                            onChange={(e) => { setLicenseQuery(e.target.value); setVerifyError(''); setVerifyResult(null); }}
                                            onKeyDown={(e) => e.key === 'Enter' && handleVerify()}
                                            className="w-full pl-9 pr-4 py-2.5 bg-gray-50 border border-gray-200 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:border-blue-600 focus:ring-1 focus:ring-blue-600 focus:outline-none transition-colors"
                                        />
                                    </div>

                                    <button
                                        onClick={handleVerify}
                                        disabled={verifying || !licenseQuery.trim()}
                                        className="w-full py-2.5 bg-blue-950 text-white text-sm font-medium rounded-lg hover:bg-blue-900 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center space-x-2"
                                    >
                                        {verifying ? (
                                            <>
                                                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
                                                <span>Verifying…</span>
                                            </>
                                        ) : (
                                            <span>Verify</span>
                                        )}
                                    </button>

                                    {/* Error */}
                                    {verifyError && (
                                        <p className="text-xs text-red-600 font-medium">{verifyError}</p>
                                    )}

                                    {/* Result Card */}
                                    {verifyResult && (() => {
                                        const style = verifyStatusStyle(verifyResult.status);
                                        return (
                                            <div className={`${style.bg} border ${style.border} rounded-lg p-4 space-y-2`}>
                                                <div className="flex items-center justify-between">
                                                    <span className="text-xs font-semibold text-gray-500 uppercase tracking-wide">Driver</span>
                                                    <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${style.bg} ${style.text} border ${style.border}`}>
                                                        {style.label}
                                                    </span>
                                                </div>
                                                <p className={`font-semibold text-sm ${style.text}`}>{verifyResult.driver_name}</p>
                                                <div className="grid grid-cols-3 gap-2 pt-1">
                                                    <div>
                                                        <p className="text-xs text-gray-500">Fines</p>
                                                        <p className="font-bold text-gray-900 text-sm">{verifyResult.totalFines}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-xs text-gray-500">Unpaid</p>
                                                        <p className="font-bold text-red-600 text-sm">{verifyResult.finesUnpaid}</p>
                                                    </div>
                                                    <div>
                                                        <p className="text-xs text-gray-500">Points</p>
                                                        <p className="font-bold text-gray-900 text-sm">{verifyResult.penaltyPoints}/12</p>
                                                    </div>
                                                </div>
                                                <Link href={`/police/verify`} className="block text-center text-xs text-blue-600 font-medium pt-1 hover:text-blue-800">
                                                    View Full Record →
                                                </Link>
                                            </div>
                                        );
                                    })()}
                                </div>
                            </div>

                            {/* Emergency Card */}
                            <div className="bg-white rounded-xl shadow-sm p-5 border border-red-100">
                                <div className="flex items-center space-x-3 mb-3">
                                    <div className="w-10 h-10 bg-red-50 rounded-lg flex items-center justify-center">
                                        <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                        </svg>
                                    </div>
                                    <div>
                                        <p className="font-semibold text-gray-900 text-sm">Emergency</p>
                                        <p className="text-xs text-gray-400">Police Control Room</p>
                                    </div>
                                </div>
                                <div className="text-3xl font-black text-red-600">119</div>
                                <p className="text-xs text-gray-400 mt-1">Available 24/7</p>
                            </div>

                            {/* Shift Info */}
                            <div className="bg-white rounded-xl shadow-sm p-5">
                                <h4 className="text-sm font-semibold text-gray-900 mb-3">Current Shift</h4>
                                <div className="flex items-center space-x-3">
                                    <div className="w-2 h-2 bg-emerald-500 rounded-full"></div>
                                    <div>
                                        <p className="text-sm font-medium text-gray-900">Day Shift</p>
                                        <p className="text-xs text-gray-400">06:00 – 14:00</p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
