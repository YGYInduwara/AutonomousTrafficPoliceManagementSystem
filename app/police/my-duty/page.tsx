'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';

const OfficerDutyMap = dynamic(() => import('@/components/OfficerDutyMap'), { ssr: false });

/* ────────────────────────── Types ────────────────────────── */

interface BuddyInfo {
    name: string;
    phone: string;
}

interface DutyRecord {
    _id: string;
    locationName: string;
    centroidLat: number;
    centroidLng: number;
    patrolRadius: number;
    timeWindow: string;
    officers: BuddyInfo[];
    buddy: BuddyInfo | null;
    createdAt: string;
}

/* ────────────────────────── Nav Items ────────────────────── */

const menuItems = [
    { name: 'Dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6', href: '/police/dashboard' },
    { name: 'My Duty', icon: 'M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l5.447 2.724A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7', active: true, href: '/police/my-duty' },
    { name: 'Add Fine', icon: 'M12 4v16m8-8H4', href: '/police/add-fine' },
    { name: 'My Records', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2', href: '/police/records' },
    { name: 'Verify License', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z', href: '/police/verify' },
    { name: 'Locations', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z', href: '/police/locations' },
    { name: 'My Profile', icon: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z', href: '/police/profile' },
];

/* ────────────────────────── Component ────────────────────── */

export default function MyDutyPage() {
    const router = useRouter();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [user, setUser] = useState<any>(null);
    const [loading, setLoading] = useState(true);

    /* Data */
    const [duties, setDuties] = useState<DutyRecord[]>([]);
    const [fetchError, setFetchError] = useState('');

    /* Selected duty for the map (default: first/most recent) */
    const [selectedIdx, setSelectedIdx] = useState(0);

    /* ───── Auth check ───── */
    useEffect(() => {
        const token = localStorage.getItem('token');
        const userData = localStorage.getItem('user');

        if (!token || !userData) { router.push('/login'); return; }

        try {
            const parsed = JSON.parse(userData);
            if (parsed.role !== 'police') { router.push('/login'); return; }
            setUser(parsed);
        } catch {
            router.push('/login');
        }
    }, [router]);

    /* ───── Fetch my duties ───── */
    const fetchMyDuties = useCallback(async () => {
        setLoading(true);
        setFetchError('');
        try {
            const token = localStorage.getItem('token');
            const res = await fetch('/api/police/my-duties', {
                headers: { Authorization: `Bearer ${token}` },
            });
            const data = await res.json();

            if (!res.ok || !data.success) {
                setFetchError(data.error || 'Failed to load duties.');
                setDuties([]);
                return;
            }

            setDuties(data.duties || []);
        } catch {
            setFetchError('Network error — could not reach server.');
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (user) fetchMyDuties();
    }, [user, fetchMyDuties]);

    /* ───── Helpers ───── */
    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        router.push('/login');
    };

    const formatDate = (d: string) =>
        new Date(d).toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });

    /**
     * Convert a 24h time string like "01:00" to "01:00 AM", "13:00" to "01:00 PM".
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
     * "13:00 – 14:00" → "01:00 PM – 02:00 PM"
     * Already AM/PM? Pass through.
     */
    const formatTimeWindow = (tw: string): string => {
        if (!tw) return '-';
        if (tw.includes('AM') || tw.includes('PM')) return tw;
        // Split by common separators: " – ", " - ", "–", "-"
        const parts = tw.split(/\s*[–-]\s*/);
        if (parts.length === 2) {
            return `${to12h(parts[0].trim())} – ${to12h(parts[1].trim())}`;
        }
        return to12h(tw);
    };

    const selectedDuty = duties[selectedIdx] || null;

    /* ───── Auth loading ───── */
    if (!user) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-50">
                <div className="text-center">
                    <div className="w-12 h-12 border-4 border-blue-950 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                    <p className="text-gray-500 font-medium">Loading…</p>
                </div>
            </div>
        );
    }

    /* ────────────────────── Render ─────────────────────── */
    return (
        <div className="min-h-screen bg-gray-50">
            {/* ══════════ Sidebar ══════════ */}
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
                                <span className="text-white font-bold text-sm">
                                    {user?.name?.split(' ').map((n: string) => n[0]).join('').slice(0, 2)}
                                </span>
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

            {/* ══════════ Main Content ══════════ */}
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
                                <h1 className="text-xl font-bold text-gray-900">My Duty Assignments</h1>
                                <p className="text-sm text-gray-400">Your assigned patrol zones &amp; road coverage</p>
                            </div>
                        </div>
                        <span className="hidden sm:flex items-center space-x-2 px-3 py-1.5 bg-emerald-50 rounded-full">
                            <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                            <span className="text-emerald-700 text-xs font-medium">On Duty</span>
                        </span>
                    </div>
                </header>

                <div className="p-4 sm:p-6 lg:p-8 space-y-6">
                    {/* ── Error Banner ── */}
                    {fetchError && (
                        <div className="flex items-start gap-3 p-4 bg-red-50 border border-red-200 rounded-xl text-red-800 shadow-sm">
                            <svg className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <p className="text-sm font-medium">{fetchError}</p>
                        </div>
                    )}

                    {/* ── Loading ── */}
                    {loading ? (
                        <div className="flex items-center justify-center py-20">
                            <div className="text-center">
                                <div className="w-12 h-12 border-4 border-blue-950 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
                                <p className="text-gray-500 font-medium">Fetching your duties…</p>
                            </div>
                        </div>

                    ) : duties.length === 0 ? (
                        /* ── Empty State ── */
                        <div className="flex items-center justify-center py-20">
                            <div className="text-center max-w-sm">
                                <div className="mx-auto w-20 h-20 rounded-full bg-blue-50 flex items-center justify-center mb-5">
                                    <svg className="w-10 h-10 text-blue-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l5.447 2.724A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                                    </svg>
                                </div>
                                <h3 className="text-lg font-bold text-gray-800 mb-2">No Assigned Duties</h3>
                                <p className="text-sm text-gray-500">You have no assigned duties at the moment. Duties will appear here once an admin assigns patrols via the K-Means algorithm.</p>
                            </div>
                        </div>

                    ) : (
                        /* ── Duty Content ── */
                        <>
                            {/* Duty selector (if multiple) */}
                            {duties.length > 1 && (
                                <div className="flex items-center gap-2 flex-wrap">
                                    {duties.map((d, idx) => (
                                        <button
                                            key={d._id}
                                            onClick={() => setSelectedIdx(idx)}
                                            className={`px-4 py-2 rounded-xl text-sm font-semibold transition-all ${idx === selectedIdx
                                                ? 'bg-blue-950 text-white shadow-lg'
                                                : 'bg-white text-gray-600 border border-gray-200 hover:border-blue-300 hover:text-blue-700'
                                                }`}
                                        >
                                            {formatTimeWindow(d.timeWindow)} — {d.locationName?.substring(0, 25) || 'Zone'}{d.locationName && d.locationName.length > 25 ? '…' : ''}
                                        </button>
                                    ))}
                                </div>
                            )}

                            {selectedDuty && (
                                <div className="grid lg:grid-cols-3 gap-6">
                                    {/* ── Left: Info Cards ── */}
                                    <div className="space-y-4">
                                        {/* Location Card */}
                                        <div className="bg-white rounded-xl shadow-sm p-5">
                                            <div className="flex items-center gap-2 mb-4">
                                                <div className="w-9 h-9 bg-blue-50 rounded-lg flex items-center justify-center">
                                                    <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                                                    </svg>
                                                </div>
                                                <h3 className="font-bold text-gray-900 text-sm">Assigned Location</h3>
                                            </div>
                                            <p className="text-gray-800 font-semibold">{selectedDuty.locationName || 'Unknown Location'}</p>
                                            <p className="font-mono text-xs text-gray-400 mt-1">
                                                {selectedDuty.centroidLat?.toFixed(6)}, {selectedDuty.centroidLng?.toFixed(6)}
                                            </p>
                                            <div className="mt-3 inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                                                {selectedDuty.patrolRadius || 500}m patrol radius
                                            </div>
                                        </div>

                                        {/* Time Window Card */}
                                        <div className="bg-white rounded-xl shadow-sm p-5">
                                            <div className="flex items-center gap-2 mb-4">
                                                <div className="w-9 h-9 bg-amber-50 rounded-lg flex items-center justify-center">
                                                    <svg className="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                    </svg>
                                                </div>
                                                <h3 className="font-bold text-gray-900 text-sm">Peak Time Window</h3>
                                            </div>
                                            <div className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-gradient-to-r from-amber-50 to-yellow-50 border border-amber-200">
                                                <span className="text-lg font-black text-amber-800">{formatTimeWindow(selectedDuty.timeWindow)}</span>
                                            </div>
                                            <p className="text-xs text-gray-400 mt-2">Assigned {formatDate(selectedDuty.createdAt)}</p>
                                        </div>

                                        {/* Buddy Card */}
                                        <div className="bg-white rounded-xl shadow-sm p-5">
                                            <div className="flex items-center gap-2 mb-4">
                                                <div className="w-9 h-9 bg-emerald-50 rounded-lg flex items-center justify-center">
                                                    <svg className="w-5 h-5 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                                                    </svg>
                                                </div>
                                                <h3 className="font-bold text-gray-900 text-sm">Your Buddy</h3>
                                            </div>
                                            {selectedDuty.buddy ? (
                                                <div className="flex items-center gap-3">
                                                    <div className="w-11 h-11 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-white font-bold text-sm flex-shrink-0">
                                                        {selectedDuty.buddy.name.charAt(0).toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <p className="font-semibold text-gray-900 text-sm">{selectedDuty.buddy.name}</p>
                                                        <p className="text-xs text-gray-500">{selectedDuty.buddy.phone}</p>
                                                    </div>
                                                </div>
                                            ) : (
                                                <p className="text-sm text-gray-400">No buddy info available.</p>
                                            )}
                                        </div>
                                    </div>

                                    {/* ── Right: Map (2 col span) ── */}
                                    <div className="lg:col-span-2 bg-white rounded-xl shadow-sm overflow-hidden">
                                        <div className="px-5 py-3 border-b border-gray-100 bg-gray-50/50 flex items-center justify-between">
                                            <div>
                                                <h2 className="text-sm font-bold text-blue-950 flex items-center gap-2">
                                                    <span className="inline-block w-2 h-2 bg-emerald-400 rounded-full animate-pulse" />
                                                    Spatial Road Network Coverage
                                                </h2>
                                                <p className="text-xs text-gray-400 mt-0.5">
                                                    Red lines = road segments within your 500m patrol zone
                                                </p>
                                            </div>
                                            <span className="flex items-center gap-1.5 text-xs text-gray-500">
                                                <span className="inline-block w-6 h-0.5 bg-red-500 rounded" />
                                                Roads
                                            </span>
                                        </div>
                                        <div style={{ height: '480px' }}>
                                            <OfficerDutyMap
                                                latitude={selectedDuty.centroidLat}
                                                longitude={selectedDuty.centroidLng}
                                            />
                                        </div>
                                    </div>
                                </div>
                            )}
                        </>
                    )}
                </div>
            </main>
        </div>
    );
}
