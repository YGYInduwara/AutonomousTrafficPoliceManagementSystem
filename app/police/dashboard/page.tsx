'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface DashboardMetrics {
    todayFines: number;
    todayAmount: number;
    weekFines: number;
    weekAmount: number;
    totalAmount: number;
    totalFinesCount: number;
    pendingReview: number;
}

interface RecentFine {
    _id: string;
    nic: string;
    driver_name: string;
    vehicle_number: string;
    violation_name?: string;
    fine_amount: number;
    recorded_at: string;
    status: string;
    location_address?: string;
}

export default function PoliceDashboard() {
    const router = useRouter();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [user, setUser] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [activeMetric, setActiveMetric] = useState<number | null>(null);
    const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
    const [recentFines, setRecentFines] = useState<RecentFine[]>([]);
    const [metricsLoading, setMetricsLoading] = useState(true);

    useEffect(() => {
        const checkAuth = async () => {
            const token = localStorage.getItem('token');
            const userData = localStorage.getItem('user');

            if (!token || !userData) {
                router.push('/login');
                return;
            }

            try {
                const parsedUser = JSON.parse(userData);
                if (parsedUser.role !== 'police') {
                    router.push('/login');
                    return;
                }
                setUser(parsedUser);

                // Fetch dashboard metrics after user is set
                const userId = parsedUser._id || parsedUser.id;
                if (userId) {
                    await fetchDashboardData(userId);
                } else {
                    console.error('User ID not found in parsed user data:', parsedUser);
                    setMetrics({
                        todayFines: 0,
                        todayAmount: 0,
                        weekFines: 0,
                        weekAmount: 0,
                        totalAmount: 0,
                        totalFinesCount: 0,
                        pendingReview: 0,
                    });
                    setRecentFines([]);
                    setMetricsLoading(false);
                }
            } catch (error) {
                console.error('Auth error:', error);
                router.push('/login');
            } finally {
                setLoading(false);
            }
        };

        checkAuth();
    }, [router]);

    const fetchDashboardData = async (officerId: string) => {
        try {
            if (!officerId || officerId === 'undefined') {
                console.error('Invalid officerId:', officerId);
                throw new Error('Officer ID is not available');
            }

            setMetricsLoading(true);
            const url = `/api/police/dashboard?officerId=${encodeURIComponent(officerId)}`;
            console.log('Fetching dashboard data from:', url);

            const response = await fetch(url);

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.error || `Failed to fetch dashboard data (${response.status})`);
            }

            const data = await response.json();
            console.log('Dashboard data fetched successfully:', data);
            setMetrics(data.metrics);
            setRecentFines(data.recentFines);
        } catch (error) {
            console.error('Error fetching dashboard data:', error);
            // Keep default values on error
            setMetrics({
                todayFines: 0,
                todayAmount: 0,
                weekFines: 0,
                weekAmount: 0,
                totalAmount: 0,
                totalFinesCount: 0,
                pendingReview: 0,
            });
            setRecentFines([]);
        } finally {
            setMetricsLoading(false);
        }
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        router.push('/login');
    };


    const menuItems = [
        { name: 'Dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6', active: true },
        { name: 'Add Fine', icon: 'M12 4v16m8-8H4', href: '/police/add-fine' },
        { name: 'My Records', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2', href: '/police/records' },
<<<<<<< HEAD
        { name: 'Evidence Vaults', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z', href: '/police/vaults' },
=======
>>>>>>> origin/development
        //{ name: 'Fine Calculator', icon: 'M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z', href: '/police/calculator' },
        { name: 'Verify License', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z', href: '/police/verify' },
        { name: 'Locations', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z', href: '/police/locations' },
        { name: 'My Profile', icon: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z', href: '/police/profile' },
    ];

    // Format currency function
    const formatCurrency = (amount: number): string => {
        return `Rs. ${(amount / 1000).toFixed(0)}K`;
    };

    // Calculate time difference for display
    const getTimeAgo = (date: string): string => {
        const now = new Date();
        const past = new Date(date);
        const diffMs = now.getTime() - past.getTime();
        const diffMins = Math.floor(diffMs / 60000);
        const diffHours = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) return 'Just now';
        if (diffMins < 60) return `${diffMins} ${diffMins === 1 ? 'min' : 'mins'} ago`;
        if (diffHours < 24) return `${diffHours} ${diffHours === 1 ? 'hour' : 'hours'} ago`;
        if (diffDays < 7) return `${diffDays} ${diffDays === 1 ? 'day' : 'days'} ago`;
        return past.toLocaleDateString();
    };

    // Dynamic stats based on fetched metrics
    const stats = [
        {
            label: "Today's Fines",
            value: metrics?.todayFines.toString() || '0',
            change: `Rs. ${metrics?.todayAmount || 0}`,
            up: true,
            icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2',
            color: 'from-blue-500 to-blue-600',
        },
        {
            label: 'This Week',
            value: metrics?.weekFines.toString() || '0',
            change: `Rs. ${metrics?.weekAmount || 0}`,
            up: true,
            icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z',
            color: 'from-green-500 to-green-600',
        },
        {
            label: 'Total Amount',
            value: formatCurrency(metrics?.totalAmount || 0),
            change: `Total Fines: ${metrics?.totalFinesCount || 0}`,
            up: true,
            icon: 'M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z',
            color: 'from-purple-500 to-purple-600',
        },
        {
            label: 'Pending Review',
            value: metrics?.pendingReview.toString() || '0',
            change: 'Awaiting',
            up: false,
            icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
            color: 'from-orange-500 to-orange-600',
        },
    ];

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-50">
            {/* Animated Background Elements */}
            <div className="fixed inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-20 right-20 w-96 h-96 bg-blue-100/20 rounded-full blur-3xl animate-pulse"></div>
                <div className="absolute bottom-40 left-10 w-72 h-72 bg-blue-100/15 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }}></div>
            </div>

            {/* Sidebar */}
            <aside className={`fixed inset-y-0 left-0 w-72 bg-gradient-to-b from-blue-950 to-blue-900 transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 transition-transform duration-300 z-50 shadow-2xl`}>
                <div className="flex flex-col h-full">
                    {/* Logo */}
                    <div className="p-6 border-b border-white/10">
                        <Link href="/" className="flex items-center space-x-3 group">
                            <div className="w-10 h-10 bg-gradient-to-br from-white to-blue-100 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                                <span className="text-blue-950 font-black text-lg">A</span>
                            </div>
                            <div>
                                <span className="text-white font-bold text-xl block">ATPMS</span>
                                <span className="text-blue-200/60 text-xs">Police Portal</span>
                            </div>
                        </Link>
                    </div>

                    {/* Officer Info */}
                    <div className="p-6 border-b border-white/10">
                        <div className="flex items-center space-x-3">
                            <div className="w-12 h-12 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full flex items-center justify-center">
                                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                                </svg>
                            </div>
                            <div>
                                <div className="text-white font-semibold">{user?.name}</div>
                                <div className="text-blue-200/60 text-sm">Police Officer</div>
                            </div>
                        </div>
                    </div>

                    {/* Navigation */}
                    <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
                        {menuItems.map((item, index) => (
                            <Link
                                key={index}
                                href={item.href || '#'}
                                className={`flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-300 ${item.active
                                    ? 'bg-white text-blue-950 shadow-lg'
                                    : 'text-blue-200/70 hover:bg-white/10 hover:text-white'
                                    }`}
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                                </svg>
                                <span className="font-medium">{item.name}</span>
                            </Link>
                        ))}
                    </nav>

                    {/* Shift Info */}
                    <div className="p-4 border-t border-white/10">
                        <div className="bg-gradient-to-r from-white/10 to-white/5 rounded-xl p-4 mb-4 border border-white/10">
                            <div className="flex items-center justify-between mb-2">
                                <span className="text-blue-200/60 text-sm">Current Shift</span>
                                <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
                            </div>
                            <div className="text-white font-bold">Day Shift</div>
                            <div className="text-blue-200/60 text-sm">06:00 - 14:00</div>
                        </div>
                        <button
                            onClick={handleLogout}
                            className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-blue-200/70 hover:bg-white/10 hover:text-white transition-all"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                            </svg>
                            <span className="font-medium">Logout</span>
                        </button>
                    </div>
                </div>
            </aside>

            {/* Mobile Sidebar Overlay */}
            {sidebarOpen && (
                <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)}></div>
            )}

            {/* Main Content */}
            <main className="lg:ml-72 relative z-10">
                {/* Top Bar */}
                <header className="sticky top-0 z-30 bg-white/80 backdrop-blur-md border-b border-blue-100/50 shadow-sm">
                    <div className="flex items-center justify-between px-4 sm:px-6 lg:px-8 py-4">
                        <div className="flex items-center space-x-4">
                            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-blue-50">
                                <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                                </svg>
                            </button>
                            <div>
                                <h1 className="text-xl font-bold bg-gradient-to-r from-blue-950 to-blue-800 bg-clip-text text-transparent">Police Dashboard</h1>
                                <p className="text-sm text-blue-800/60">Colombo Division</p>
                            </div>
                        </div>

                        <div className="flex items-center space-x-4">
                            <span className="hidden sm:flex items-center space-x-2 px-3 py-1.5 bg-gradient-to-r from-green-100 to-green-50 rounded-full border border-green-200">
                                <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                                <span className="text-green-700 text-sm font-medium">On Duty</span>
                            </span>
                            <button className="relative p-2 rounded-xl hover:bg-blue-50 transition-colors group">
                                <svg className="w-6 h-6 text-blue-950 group-hover:scale-110 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
                                </svg>
                                <span className="absolute top-1 right-1 w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
                            </button>
                        </div>
                    </div>
                </header>

                {/* Dashboard Content */}
                <div className="p-4 sm:p-6 lg:p-8 space-y-8">
                    {/* Hero Banner - Enhanced */}
                    <div className="relative overflow-hidden rounded-3xl">
                        <div className="absolute inset-0 bg-gradient-to-r from-blue-950 via-blue-900 to-blue-950"></div>
                        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-800/40 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3"></div>
                        <div className="absolute bottom-0 left-0 w-64 h-64 bg-blue-700/30 rounded-full blur-3xl translate-y-1/2 -translate-x-1/4"></div>

                        <div className="relative z-10 p-6 sm:p-8 lg:p-12">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6">
                                <div>
                                    <span className="inline-block px-4 py-1 bg-white/10 text-blue-200 text-xs font-bold rounded-full mb-4 backdrop-blur-sm border border-white/20">QUICK ACTION</span>
                                    <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black text-white mb-2">Ready to Issue a Fine?</h2>
                                    <p className="text-blue-200/80 text-lg max-w-lg">Record violations quickly with our streamlined process. Manage incidents on the go.</p>
                                </div>
                                <Link
                                    href="/police/add-fine"
                                    className="group relative inline-flex items-center justify-center px-8 py-4 bg-white text-blue-950 font-bold rounded-xl hover:shadow-2xl transition-all duration-300 hover:scale-105 whitespace-nowrap"
                                >
                                    <svg className="w-5 h-5 mr-2 group-hover:rotate-90 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                    </svg>
                                    Add New Fine
                                    <svg className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                                    </svg>
                                </Link>
                            </div>
                        </div>
                    </div>

                    {/* Stats Grid - Enhanced with Interactive Hover */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        {stats.map((stat, index) => (
                            <div
                                key={index}
                                onMouseEnter={() => setActiveMetric(index)}
                                onMouseLeave={() => setActiveMetric(null)}
                                className={`group relative overflow-hidden rounded-2xl p-6 transition-all duration-300 cursor-pointer ${activeMetric === index
                                    ? 'shadow-2xl scale-105'
                                    : 'shadow-sm hover:shadow-lg'
                                    }`}
                            >
                                <div className={`absolute inset-0 bg-gradient-to-br ${stat.color} opacity-0 group-hover:opacity-10 transition-opacity duration-300`}></div>
                                <div className="relative z-10">
                                    <div className="flex items-center justify-between mb-4">
                                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center transition-all duration-300 ${activeMetric === index
                                            ? `bg-gradient-to-br ${stat.color}`
                                            : 'bg-blue-100'
                                            }`}>
                                            <svg className={`w-6 h-6 transition-colors duration-300 ${activeMetric === index ? 'text-white' : 'text-blue-950'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={stat.icon} />
                                            </svg>
                                        </div>
                                        <span className={`text-xs font-bold px-2 py-1 rounded-full transition-all duration-300 ${stat.up
                                            ? 'bg-green-100 text-green-700'
                                            : 'bg-red-100 text-red-700'
                                            }`}>
                                            {stat.change}
                                        </span>
                                    </div>
                                    <div className="text-3xl font-black text-blue-950 mb-1">{stat.value}</div>
                                    <div className="text-sm text-blue-800/60">{stat.label}</div>
                                </div>
                            </div>
                        ))}
                    </div>

                    {/* Main Grid - Enhanced Layout */}
                    <div className="grid lg:grid-cols-3 gap-6">
                        {/* Recent Fines - Left Side */}
                        <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-blue-100/50 overflow-hidden hover:shadow-lg transition-shadow duration-300">
                            <div className="p-6 border-b border-blue-100">
                                <div className="flex items-center justify-between">
                                    <div>
                                        <h2 className="text-2xl font-bold text-blue-950">Recent Fines Issued</h2>
                                        <p className="text-sm text-blue-800/60 mt-1">Latest traffic violations recorded</p>
                                    </div>
                                    <Link href="/police/records" className="inline-flex items-center px-4 py-2 text-sm font-semibold text-blue-950 hover:bg-blue-50 rounded-lg transition-colors">
                                        View All
                                        <svg className="w-4 h-4 ml-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
                                        </svg>
                                    </Link>
                                </div>
                            </div>

                            <div className="divide-y divide-blue-50">
                                {metricsLoading ? (
                                    <div className="p-8 text-center">
                                        <div className="inline-block w-8 h-8 border-4 border-blue-200 border-t-blue-950 rounded-full animate-spin"></div>
                                        <p className="text-blue-800/60 mt-2">Loading fines...</p>
                                    </div>
                                ) : recentFines.length > 0 ? (
                                    recentFines.map((fine) => (
                                        <div key={fine._id} className="p-4 hover:bg-blue-50/50 transition-colors duration-200 group">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center space-x-4">
                                                    <div className="w-12 h-12 bg-gradient-to-br from-blue-950 to-blue-800 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                                                        <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                                        </svg>
                                                    </div>
                                                    <div>
                                                        <div className="font-bold text-blue-950 group-hover:text-blue-600 transition-colors">
                                                            {fine.violation_name || 'Traffic Violation'}
                                                        </div>
                                                        <div className="text-sm text-blue-800/60">
                                                            {fine.vehicle_number} • {fine.location_address || 'Location pending'}
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <div className="font-bold text-blue-950">Rs. {fine.fine_amount}</div>
                                                    <div className="text-xs text-blue-800/40">{getTimeAgo(fine.recorded_at)}</div>
                                                </div>
                                            </div>
                                            <div className="mt-3 flex items-center justify-between">
                                                <div className="flex items-center space-x-4 text-sm">
                                                    <span className="text-blue-800/60">NIC: {fine.nic}</span>
                                                    <span className={`px-2 py-1 rounded-full text-xs font-semibold ${fine.status === 'paid'
                                                        ? 'bg-green-100 text-green-700'
                                                        : fine.status === 'pending' || fine.status === 'issued'
                                                            ? 'bg-yellow-100 text-yellow-700'
                                                            : 'bg-blue-100 text-blue-700'
                                                        }`}>
                                                        {fine.status.charAt(0).toUpperCase() + fine.status.slice(1)}
                                                    </span>
                                                </div>
                                                <Link href={`/police/records`} className="text-sm font-semibold text-blue-950 hover:text-blue-600 flex items-center group">
                                                    <svg className="w-4 h-4 mr-1 group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                                    </svg>
                                                    View
                                                </Link>
                                            </div>
                                        </div>
                                    ))
                                ) : (
                                    <div className="p-8 text-center">
                                        <p className="text-blue-800/60">No fines issued yet. Great work!</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Quick Tools - Right Side */}
                        <div className="space-y-6">
                            {/* Calculator Card */}
                            <div className="bg-white rounded-2xl p-6 shadow-sm border border-blue-100/50 hover:shadow-lg transition-all duration-300">
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="text-lg font-bold text-blue-950">Quick Calculate</h3>
                                    <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center">
                                        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
                                        </svg>
                                    </div>
                                </div>
                                <div className="space-y-3">
                                    <select className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 focus:border-blue-950 focus:outline-none transition-colors">
                                        <option>Select Violation Type</option>
                                        <option>Speeding - Rs. 5,000</option>
                                        <option>No Helmet - Rs. 2,500</option>
                                        <option>Red Light - Rs. 3,000</option>
                                        <option>No License - Rs. 10,000</option>
                                        <option>Drunk Driving - Rs. 25,000</option>
                                    </select>
                                    <Link href="/police/calculator" className="block w-full py-3 bg-gradient-to-r from-blue-950 to-blue-800 text-white font-semibold rounded-xl text-center hover:shadow-lg transition-all duration-300 hover:scale-105">
                                        Open Calculator
                                    </Link>
                                </div>
                            </div>

                            {/* Verify License Card */}
                            <div className="bg-white rounded-2xl p-6 shadow-sm border border-blue-100/50 hover:shadow-lg transition-all duration-300">
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="text-lg font-bold text-blue-950">Verify License</h3>
                                    <div className="w-10 h-10 bg-gradient-to-br from-green-500 to-green-600 rounded-xl flex items-center justify-center">
                                        <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                                        </svg>
                                    </div>
                                </div>
                                <div className="space-y-3">
                                    <input
                                        type="text"
                                        placeholder="Enter License Number"
                                        className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:outline-none transition-colors"
                                    />
                                    <button className="w-full py-3 bg-gradient-to-r from-green-500 to-green-600 text-white font-semibold rounded-xl hover:shadow-lg transition-all duration-300 hover:scale-105 flex items-center justify-center space-x-2">
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                        </svg>
                                        <span>Verify</span>
                                    </button>
                                </div>
                            </div>

                            {/* Emergency Contact Card */}
                            <div className="bg-gradient-to-br from-red-50 to-red-100 rounded-2xl p-6 border-2 border-red-200 hover:shadow-lg transition-all duration-300 group">
                                <div className="flex items-center space-x-3 mb-4">
                                    <div className="w-12 h-12 bg-gradient-to-br from-red-500 to-red-600 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                                        <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                                        </svg>
                                    </div>
                                    <div>
                                        <div className="font-bold text-red-900">Emergency Support</div>
                                        <div className="text-red-700/70 text-sm">Police Control Room</div>
                                    </div>
                                </div>
                                <div className="text-4xl font-black text-red-900">119</div>
                                <p className="text-red-700/60 text-xs mt-2">24/7 Available for emergencies</p>
                            </div>
                        </div>
                    </div>

                    {/* Activity Feed - New Section */}
                    <div className="bg-white rounded-2xl p-6 shadow-sm border border-blue-100/50">
                        <div className="flex items-center justify-between mb-6">
                            <h3 className="text-lg font-bold text-blue-950">Activity Feed</h3>
                            <span className="px-3 py-1 bg-blue-100 text-blue-700 text-xs font-bold rounded-full">Today</span>
                        </div>
                        <div className="space-y-4">
                            {[
                                { time: '2:30 PM', action: 'Fine Issued', detail: 'Speeding violation at Colombo-Kandy Road', icon: '✓' },
                                { time: '1:15 PM', action: 'License Verified', detail: 'B-1234567 - Valid until 2028', icon: '✓' },
                                { time: '12:00 PM', action: 'Payment Received', detail: 'Fine FN-2024-156 marked as paid', icon: '✓' },
                            ].map((activity, index) => (
                                <div key={index} className="flex items-start space-x-4 pb-4 border-b border-blue-50 last:border-0 last:pb-0">
                                    <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5">
                                        <span className="text-green-700 font-bold text-sm">{activity.icon}</span>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center justify-between">
                                            <p className="font-semibold text-blue-950">{activity.action}</p>
                                            <span className="text-xs text-blue-800/60">{activity.time}</span>
                                        </div>
                                        <p className="text-sm text-blue-800/60 mt-1">{activity.detail}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}
