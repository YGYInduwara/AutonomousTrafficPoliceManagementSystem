'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

/* ────────────────────────── Types ────────────────────────── */

interface OfficerInfo {
    name: string;
    phone: string;
}

interface DutyRecord {
    _id: string;
    officers: OfficerInfo[];
    centroidLat: number;
    centroidLng: number;
    locationName: string;
    patrolRadius: number;
    timeWindow: string;
    createdAt: string;
}

/* ────────────────────────── Nav Items ────────────────────── */

const menuItems = [
    { name: 'Dashboard', href: '/admin/dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
    { name: 'Manage Officers', href: '/admin/policemans', icon: 'M12 4.354a4 4 0 110 5.292M15 21H3a6 6 0 010-12h12a6 6 0 010 12z' },
    { name: 'Manage Lawyers', href: '/admin/lawyers', icon: 'M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3' },
    { name: 'Manage Fines', href: '/admin/fines', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
    { name: 'All Fines', href: '/admin/all-fines', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
    { name: 'Violation Map', href: '/admin/locations', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z' },
    { name: 'Duty Assignments', href: '/admin/duty-assignments', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' },
    { name: 'Patrol History', href: '/admin/duty-history', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2', active: true },
];

/* ────────────────────────── Component ────────────────────── */

export default function DutyHistoryPage() {
    const router = useRouter();

    const [user, setUser] = useState<any>(null);
    const [authLoading, setAuthLoading] = useState(true);
    const [records, setRecords] = useState<DutyRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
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

    /* ───── Fetch history ───── */
    useEffect(() => {
        if (authLoading) return;

        const fetchHistory = async () => {
            try {
                const res = await fetch('/api/duty-history');
                const data = await res.json();

                if (!res.ok || !data.success) {
                    setError(data.error || 'Failed to fetch patrol history.');
                    return;
                }

                const allRecords: DutyRecord[] = data.assignments || [];
                const validLocations = allRecords.filter(
                    (item) =>
                        item.centroidLat != null &&
                        item.centroidLng != null &&
                        !isNaN(Number(item.centroidLat)) &&
                        !isNaN(Number(item.centroidLng)) &&
                        String(item.centroidLat).trim() !== '' &&
                        String(item.centroidLng).trim() !== ''
                );
                setRecords(validLocations);
            } catch (err: any) {
                setError(err.message || 'Network error.');
            } finally {
                setLoading(false);
            }
        };

        fetchHistory();
    }, [authLoading]);

    /* ───── Logout ───── */
    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        router.push('/login');
    };

    const formatDate = (d: string) =>
        new Date(d).toLocaleString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });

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

    /* ───── Loading ───── */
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

            {/* ========== Main content ========== */}
            <main className="flex-1 overflow-auto">
                <div className="max-w-7xl mx-auto p-4 md:p-8">
                    {/* ── Header ── */}
                    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-slate-900 via-slate-800 to-gray-900 p-8 md:p-10 mb-8 shadow-xl">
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
                                        Generated Patrol History
                                    </h1>
                                    <p className="text-gray-400 mt-2 text-sm md:text-base">
                                        All previously generated patrol zone assignments
                                    </p>
                                </div>
                            </div>
                            <div className="flex items-center gap-3">
                                <Link
                                    href="/admin/duty-assignments"
                                    className="px-5 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-semibold text-sm whitespace-nowrap"
                                >
                                    ← Back to Map
                                </Link>
                                <button
                                    onClick={handleLogout}
                                    className="px-5 py-2 bg-white/10 backdrop-blur text-white border border-white/20 rounded-lg hover:bg-white/20 transition font-semibold text-sm whitespace-nowrap"
                                >
                                    Logout
                                </button>
                            </div>
                        </div>
                    </div>

                    {/* ── Error Banner ── */}
                    {error && (
                        <div className="mb-8 flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-red-800 shadow-sm">
                            <svg className="w-6 h-6 text-red-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <div>
                                <p className="font-semibold">Error</p>
                                <p className="text-sm mt-0.5">{error}</p>
                            </div>
                        </div>
                    )}

                    {/* ── Loading state ── */}
                    {loading && !error && (
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center">
                            <div className="w-12 h-12 border-4 border-blue-950 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                            <p className="text-blue-950 font-semibold">Loading patrol history…</p>
                        </div>
                    )}

                    {/* ── Empty state ── */}
                    {!loading && !error && records.length === 0 && (
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-12 text-center">
                            <div className="mx-auto w-20 h-20 rounded-full bg-gray-100 flex items-center justify-center mb-6">
                                <svg className="w-10 h-10 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                            </div>
                            <h2 className="text-2xl font-bold text-gray-900 mb-2">No patrol history yet</h2>
                            <p className="text-gray-500 max-w-md mx-auto">
                                Go to{' '}
                                <Link href="/admin/duty-assignments" className="text-blue-700 font-semibold hover:underline">
                                    Duty Assignments
                                </Link>{' '}
                                and generate patrol zones. Results will appear here.
                            </p>
                        </div>
                    )}

                    {/* ── History Table ── */}
                    {!loading && records.length > 0 && (
                        <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                            <div className="px-6 py-4 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
                                <div>
                                    <h2 className="text-lg font-bold text-blue-950">Patrol Records</h2>
                                    <p className="text-xs text-gray-500 mt-0.5">
                                        {records.length} record{records.length !== 1 && 's'} — sorted by most recent
                                    </p>
                                </div>
                            </div>

                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead>
                                        <tr className="bg-blue-950 text-white">
                                            <th className="px-6 py-4 text-left font-semibold tracking-wide text-xs uppercase">
                                                Date
                                            </th>
                                            <th className="px-6 py-4 text-left font-semibold tracking-wide text-xs uppercase">
                                                Location Name
                                            </th>
                                            <th className="px-6 py-4 text-left font-semibold tracking-wide text-xs uppercase">
                                                Lat / Lng
                                            </th>
                                            <th className="px-6 py-4 text-left font-semibold tracking-wide text-xs uppercase">
                                                Assigned Buddies
                                            </th>
                                            <th className="px-6 py-4 text-left font-semibold tracking-wide text-xs uppercase">
                                                Time Window
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100">
                                        {records.map((r) => (
                                            <tr
                                                key={r._id}
                                                className="hover:bg-blue-50/40 transition-colors duration-150"
                                            >
                                                {/* Date */}
                                                <td className="px-6 py-5">
                                                    <p className="font-medium text-gray-900 whitespace-nowrap">
                                                        {formatDate(r.createdAt)}
                                                    </p>
                                                </td>

                                                {/* Location Name */}
                                                <td className="px-6 py-5">
                                                    <div className="flex items-center gap-2">
                                                        <svg className="w-4 h-4 text-red-500 flex-shrink-0" fill="currentColor" viewBox="0 0 24 24">
                                                            <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 110-5 2.5 2.5 0 010 5z" />
                                                        </svg>
                                                        <span className="font-medium text-gray-900 truncate max-w-[200px]">
                                                            {r.locationName || 'Unknown Location'}
                                                        </span>
                                                    </div>
                                                </td>

                                                {/* Lat / Lng */}
                                                <td className="px-6 py-5">
                                                    <p className="font-mono text-xs text-gray-600">
                                                        {r.centroidLat ? r.centroidLat.toFixed(6) : 'N/A'}, {r.centroidLng ? r.centroidLng.toFixed(6) : 'N/A'}
                                                    </p>
                                                </td>

                                                {/* Assigned Buddies */}
                                                <td className="px-6 py-5">
                                                    <div className="space-y-1.5">
                                                        {(r.officers || []).map((o, oi) => (
                                                            <div key={oi} className="flex items-center gap-2">
                                                                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-blue-600 to-indigo-700 flex items-center justify-center flex-shrink-0">
                                                                    <span className="text-white text-xs font-bold">
                                                                        {o.name.charAt(0).toUpperCase()}
                                                                    </span>
                                                                </div>
                                                                <div className="min-w-0">
                                                                    <p className="font-semibold text-gray-900 text-xs truncate">
                                                                        {o.name}
                                                                    </p>
                                                                    <p className="text-xs text-gray-500 truncate">
                                                                        {o.phone}
                                                                    </p>
                                                                </div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                </td>

                                                {/* Time Window */}
                                                <td className="px-6 py-5">
                                                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800 border border-amber-200">
                                                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                        </svg>
                                                        {formatTimeWindow(r.timeWindow)}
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
                                    Total <span className="font-semibold text-gray-700">{records.length}</span> patrol record{records.length !== 1 && 's'}
                                </p>
                                <p className="flex items-center gap-1">
                                    <span className="inline-block w-2 h-2 rounded-full bg-emerald-400" />
                                    Buddy System (2 officers per zone)
                                </p>
                            </div>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}
