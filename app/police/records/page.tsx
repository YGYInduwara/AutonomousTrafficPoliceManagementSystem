'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useEffect } from 'react';
import dynamic from 'next/dynamic';

const LocationMap = dynamic(() => import('@/components/LocationMap'), {
    ssr: false,
});

interface IFine {
    _id: string;
    nic: string;
    driver_name: string;
    phone: string;
    vehicle_number: string;
    violation_code: string;
    violation_name: string;
    fine_amount: number;
    officer_id: string;
    latitude?: string;
    longitude?: string;
    location_address?: string;
    description?: string;
    status: 'issued' | 'pending' | 'paid' | 'appealed' | 'cancelled';
    recorded_at: string;
    paid_at?: string;
    notes?: string;
    createdAt: string;
    updatedAt: string;
}

export default function MyRecords() {
    const router = useRouter();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [activeTab, setActiveTab] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [dateFilter, setDateFilter] = useState('all');
    const [selectedFine, setSelectedFine] = useState<IFine | null>(null);
    const [fines, setFines] = useState<IFine[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [userInfo, setUserInfo] = useState<any>(null);
    const [user, setUser] = useState<any>(null);
    const [pageLoading, setPageLoading] = useState(true);

    const menuItems = [
        { name: 'Dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6', href: '/police/dashboard' },
        { name: 'My Duty', icon: 'M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l5.447 2.724A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7', href: '/police/my-duty' },
        { name: 'Add Fine', icon: 'M12 4v16m8-8H4', href: '/police/add-fine' },
        { name: 'My Records', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2', active: true },
        // { name: 'Fine Calculator', icon: 'M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z', href: '/police/calculator' },
        { name: 'Verify License', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z', href: '/police/verify' },
        { name: 'Locations', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z', href: '/police/locations' },
        { name: 'My Profile', icon: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z', href: '/police/profile' },
    ];

    // Fetch fines data on component mount
    useEffect(() => {
        const fetchFines = async () => {
            try {
                setLoading(true);
                const token = localStorage.getItem('token');
                const userStr = localStorage.getItem('user');

                if (userStr) {
                    setUserInfo(JSON.parse(userStr));
                }

                if (!token) {
                    setError('Authentication required. Please log in again.');
                    setLoading(false);
                    return;
                }

                const response = await fetch('/api/police/fines', {
                    method: 'GET',
                    headers: {
                        'Content-Type': 'application/json',
                        'Authorization': `Bearer ${token}`,
                    },
                });

                if (!response.ok) {
                    const errorData = await response.json();
                    throw new Error(errorData.message || 'Failed to fetch fines');
                }

                const data = await response.json();
                console.log('Fetched fines:', data);
                setFines(data.fines || []);
                setLoading(false);
            } catch (err) {
                console.error('Error fetching fines:', err);
                setError(err instanceof Error ? err.message : 'Failed to load records. Please try again.');
                setLoading(false);
            }
        };

        fetchFines();
    }, []);

    useEffect(() => {
        const checkAuth = () => {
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
            } catch (error) {
                router.push('/login');
            } finally {
                setPageLoading(false);
            }
        };

        checkAuth();
    }, [router]);

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { year: 'numeric', month: '2-digit', day: '2-digit' });
    };
    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        router.push('/login');
    };

    const formatTime = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    };

    const isWithinDateFilter = (dateString: string) => {
        const fineDate = new Date(dateString);
        const today = new Date();
        const diff = today.getTime() - fineDate.getTime();
        const days = Math.floor(diff / (1000 * 3600 * 24));

        switch (dateFilter) {
            case 'today':
                return days === 0;
            case 'week':
                return days <= 7;
            case 'month':
                return days <= 30;
            default:
                return true;
        }
    };

    const stats = {
        total: fines.length,
        pending: fines.filter(f => f.status === 'pending' || f.status === 'issued').length,
        paid: fines.filter(f => f.status === 'paid').length,
        court: fines.filter(f => f.status === 'appealed').length,
        totalAmount: fines.reduce((sum, f) => sum + f.fine_amount, 0),
    };

    const filteredFines = fines.filter(fine => {
        const matchesTab = activeTab === 'all' || fine.status === activeTab ||
            (activeTab === 'pending' && (fine.status === 'issued' || fine.status === 'pending')) ||
            (activeTab === 'court' && fine.status === 'appealed');
        const matchesSearch = (fine.driver_name && fine.driver_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
            fine.vehicle_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
            fine.nic.toLowerCase().includes(searchQuery.toLowerCase());
        const matchesDate = isWithinDateFilter(fine.recorded_at);
        return matchesTab && matchesSearch && matchesDate;
    });

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'paid':
                return 'bg-green-100 text-green-700';
            case 'pending':
                return 'bg-yellow-100 text-yellow-700';
            case 'court':
                return 'bg-red-100 text-red-700';
            default:
                return 'bg-gray-100 text-gray-700';
        }
    };

    const getStatusText = (status: string) => {
        switch (status) {
            case 'paid':
                return 'Paid';
            case 'pending':
                return 'Pending';
            case 'court':
                return 'Court Case';
            default:
                return status;
        }
    };

    const Sidebar = () => (
        <>
            <aside className={`fixed inset-y-0 left-0 w-72 bg-gradient-to-b from-blue-950 to-blue-900 transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 transition-transform duration-300 z-50 shadow-2xl`}>
                <div className="flex flex-col h-full">
                    {/* Logo */}
                    <div className="p-6 border-b border-white/10">
                        <Link href="/" className="flex items-center space-x-3 group">
                            <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center overflow-hidden group-hover:scale-110 transition-transform"><img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" /></div>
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
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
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

                    {/* Logout */}
                    <div className="p-4 border-t border-white/10">
                        <button
                            onClick={handleLogout}
                            className="w-full flex items-center space-x-3 px-4 py-3 text-blue-200/70 hover:bg-red-500 hover:text-white rounded-xl transition-all duration-300"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                            </svg>
                            <span className="font-medium">Logout</span>
                        </button>
                    </div>
                </div>
            </aside>

            {sidebarOpen && (
                <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)}></div>
            )}
        </>
    );

    return (
        <div className="min-h-screen bg-blue-50/50">
            <Sidebar />


            <main className="lg:ml-72">
                {/* Header */}
                <header className="sticky top-0 z-30 bg-white border-b border-blue-100">
                    <div className="flex items-center justify-between px-4 sm:px-6 lg:px-8 py-4">
                        <div className="flex items-center space-x-4">
                            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-blue-50">
                                <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                                </svg>
                            </button>
                            <div>
                                <h1 className="text-xl font-bold text-blue-950">My Records</h1>
                                <p className="text-sm text-blue-800/60">All fines issued by you</p>
                            </div>
                        </div>

                        <div className="flex items-center space-x-3">
                            <button className="hidden sm:flex items-center space-x-2 px-4 py-2 border-2 border-blue-950 text-blue-950 font-semibold rounded-xl hover:bg-blue-50 transition-colors">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                </svg>
                                <span>Export</span>
                            </button>
                            <Link href="/police/add-fine" className="flex items-center space-x-2 px-4 py-2 bg-blue-950 text-white font-semibold rounded-xl hover:bg-blue-900 transition-colors">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                                <span className="hidden sm:inline">New Fine</span>
                            </Link>
                        </div>
                    </div>
                </header>

                <div className="p-4 sm:p-6 lg:p-8">
                    {/* Error Alert */}
                    {error && (
                        <div className="mb-6 p-4 bg-red-50 border-2 border-red-200 rounded-2xl">
                            <div className="flex items-center space-x-3">
                                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <div>
                                    <div className="font-bold text-red-900">Error Loading Records</div>
                                    <p className="text-sm text-red-800/80">{error}</p>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Stats Cards */}
                    <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
                        <div className="bg-white rounded-2xl p-5 shadow-sm">
                            <div className="flex items-center justify-between mb-2">
                                <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
                                    <svg className="w-5 h-5 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                                    </svg>
                                </div>
                            </div>
                            <div className="text-2xl font-black text-blue-950">{stats.total}</div>
                            <div className="text-sm text-blue-800/60">Total Fines</div>
                        </div>

                        <div className="bg-white rounded-2xl p-5 shadow-sm">
                            <div className="flex items-center justify-between mb-2">
                                <div className="w-10 h-10 bg-yellow-100 rounded-xl flex items-center justify-center">
                                    <svg className="w-5 h-5 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                </div>
                            </div>
                            <div className="text-2xl font-black text-yellow-600">{stats.pending}</div>
                            <div className="text-sm text-blue-800/60">Pending</div>
                        </div>

                        <div className="bg-white rounded-2xl p-5 shadow-sm">
                            <div className="flex items-center justify-between mb-2">
                                <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
                                    <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                </div>
                            </div>
                            <div className="text-2xl font-black text-green-600">{stats.paid}</div>
                            <div className="text-sm text-blue-800/60">Paid</div>
                        </div>

                        <div className="bg-white rounded-2xl p-5 shadow-sm">
                            <div className="flex items-center justify-between mb-2">
                                <div className="w-10 h-10 bg-red-100 rounded-xl flex items-center justify-center">
                                    <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
                                    </svg>
                                </div>
                            </div>
                            <div className="text-2xl font-black text-red-600">{stats.court}</div>
                            <div className="text-sm text-blue-800/60">Court Cases</div>
                        </div>

                        <div className="bg-gradient-to-r from-blue-950 to-blue-900 rounded-2xl p-5 col-span-2 lg:col-span-1">
                            <div className="text-blue-200/60 text-sm mb-1">Total Amount</div>
                            <div className="text-2xl font-black text-white">Rs. {stats.totalAmount.toLocaleString()}</div>
                        </div>
                    </div>

                    {/* Filters & Search */}
                    <div className="bg-white rounded-2xl p-4 mb-6 shadow-sm">
                        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                            {/* Search */}
                            <div className="relative flex-1">
                                <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-800/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                                <input
                                    type="text"
                                    placeholder="Search by Fine ID, Vehicle, or Name..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full pl-10 pr-4 py-2.5 bg-blue-50 border-0 rounded-xl text-blue-950 placeholder-blue-800/40 focus:ring-2 focus:ring-blue-950"
                                />
                            </div>

                            {/* Status Tabs */}
                            <div className="flex bg-blue-50 rounded-xl p-1">
                                {['all', 'pending', 'paid', 'court'].map((tab) => (
                                    <button
                                        key={tab}
                                        onClick={() => setActiveTab(tab)}
                                        className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${activeTab === tab
                                            ? 'bg-blue-950 text-white'
                                            : 'text-blue-800/60 hover:text-blue-950'
                                            }`}
                                    >
                                        {tab.charAt(0).toUpperCase() + tab.slice(1)}
                                    </button>
                                ))}
                            </div>

                            {/* Date Filter */}
                            <select
                                value={dateFilter}
                                onChange={(e) => setDateFilter(e.target.value)}
                                className="px-4 py-2.5 bg-blue-50 border-0 rounded-xl text-blue-950 focus:ring-2 focus:ring-blue-950"
                            >
                                <option value="all">All Time</option>
                                <option value="today">Today</option>
                                <option value="week">This Week</option>
                                <option value="month">This Month</option>
                            </select>
                        </div>
                    </div>

                    {/* Records Table */}
                    <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead className="bg-blue-50">
                                    <tr>
                                        <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Fine ID</th>
                                        <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Driver</th>
                                        <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Vehicle</th>
                                        <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Violations</th>
                                        <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Amount</th>
                                        <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Status</th>
                                        <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Date</th>
                                        <th className="text-right px-6 py-4 text-sm font-bold text-blue-950">Action</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-blue-50">
                                    {filteredFines.length > 0 ? (
                                        filteredFines.map((fine) => (
                                            <tr key={fine._id} className="hover:bg-blue-50/50 transition-colors">
                                                <td className="px-6 py-4">
                                                    <span className="font-bold text-blue-950">{fine._id.substring(0, 8).toUpperCase()}</span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="font-semibold text-blue-950">{fine.driver_name}</div>
                                                    <div className="text-sm text-blue-800/60">{fine.nic}</div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="font-semibold text-blue-950">{fine.vehicle_number}</div>
                                                    <div className="text-sm text-blue-800/60">---</div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex flex-wrap gap-1">
                                                        <span className="text-xs px-2 py-1 bg-blue-100 text-blue-950 rounded-full">
                                                            {fine.violation_name}
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className="font-bold text-blue-950">Rs. {fine.fine_amount.toLocaleString()}</span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className={`inline-flex px-3 py-1 text-xs font-semibold rounded-full ${getStatusBadge(fine.status)}`}>
                                                        {getStatusText(fine.status)}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="text-sm text-blue-950">{formatDate(fine.recorded_at)}</div>
                                                    <div className="text-xs text-blue-800/60">{formatTime(fine.recorded_at)}</div>
                                                </td>
                                                <td className="px-6 py-4 text-right">
                                                    <button
                                                        onClick={() => setSelectedFine(fine)}
                                                        className="inline-flex items-center space-x-1 text-blue-950 hover:text-blue-800 font-semibold text-sm"
                                                    >
                                                        <span>View</span>
                                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                                        </svg>
                                                    </button>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan={8} className="px-6 py-8 text-center text-blue-800/60">
                                                {loading ? 'Loading records...' : 'No records found'}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        {filteredFines.length === 0 && (
                            <div className="text-center py-12">
                                <svg className="w-12 h-12 text-blue-800/30 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                                <p className="text-blue-800/60">No records found matching your criteria</p>
                            </div>
                        )}

                        {/* Pagination */}
                        <div className="flex items-center justify-between px-6 py-4 border-t border-blue-100">
                            <div className="text-sm text-blue-800/60">
                                Showing {filteredFines.length} of {fines.length} records
                            </div>
                            <div className="flex items-center space-x-2">
                                <button className="p-2 rounded-lg hover:bg-blue-50 text-blue-800/60 disabled:opacity-50">
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                                    </svg>
                                </button>
                                <button className="px-4 py-2 bg-blue-950 text-white rounded-lg font-semibold">1</button>
                                <button className="px-4 py-2 hover:bg-blue-50 text-blue-950 rounded-lg font-semibold">2</button>
                                <button className="px-4 py-2 hover:bg-blue-50 text-blue-950 rounded-lg font-semibold">3</button>
                                <button className="p-2 rounded-lg hover:bg-blue-50 text-blue-950">
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                    </svg>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </main>

            {/* Fine Detail Modal */}
            {selectedFine && (
                <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setSelectedFine(null)}>
                    <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                        <div className="p-6 border-b border-blue-100">
                            <div className="flex items-center justify-between">
                                <div>
                                    <h2 className="text-2xl font-black text-blue-950">{selectedFine._id.substring(0, 8).toUpperCase()}</h2>
                                    <p className="text-blue-800/60">{formatDate(selectedFine.recorded_at)} at {formatTime(selectedFine.recorded_at)}</p>
                                </div>
                                <button onClick={() => setSelectedFine(null)} className="p-2 hover:bg-blue-50 rounded-xl">
                                    <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                    </svg>
                                </button>
                            </div>
                        </div>

                        <div className="p-6 space-y-6">
                            {/* Status */}
                            <div className="flex items-center justify-between">
                                <span className={`px-4 py-2 text-sm font-bold rounded-full ${getStatusBadge(selectedFine.status)}`}>
                                    {getStatusText(selectedFine.status)}
                                </span>
                                <span className="text-2xl font-black text-blue-950">Rs. {selectedFine.fine_amount.toLocaleString()}</span>
                            </div>

                            {/* Driver Info */}
                            <div className="bg-blue-50 rounded-xl p-5">
                                <h3 className="font-bold text-blue-950 mb-4">Driver Information</h3>
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                    {/*<div>
                                        <span className="text-blue-800/60">Name</span>
                                        <div className="font-semibold text-blue-950">{selectedFine.driver_name}</div>
                                    </div>*/}
                                    <div>
                                        <span className="text-blue-800/60">NIC</span>
                                        <div className="font-semibold text-blue-950">{selectedFine.nic}</div>
                                    </div>
                                    <div>
                                        <span className="text-blue-800/60">Phone</span>
                                        <div className="font-semibold text-blue-950">{selectedFine.phone}</div>
                                    </div>
                                    <div>
                                        <span className="text-blue-800/60">Vehicle</span>
                                        <div className="font-semibold text-blue-950">{selectedFine.vehicle_number}</div>
                                    </div>
                                    <div className="col-span-2">
                                        <span className="text-blue-800/60">Recorded At</span>
                                        <div className="font-semibold text-blue-950">{formatDate(selectedFine.recorded_at)} at {formatTime(selectedFine.recorded_at)}</div>
                                    </div>
                                </div>
                            </div>

                            {/* Violations */}
                            <div>
                                <h3 className="font-bold text-blue-950 mb-3">Violation</h3>
                                <div className="flex items-center space-x-3 p-3 bg-red-50 rounded-xl">
                                    <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                    </svg>
                                    <div>
                                        <span className="font-semibold text-red-900 block">{selectedFine.violation_name}</span>
                                        <span className="text-xs text-red-800">{selectedFine.violation_code}</span>
                                    </div>
                                </div>
                            </div>

                            {/* Location */}
                            {selectedFine.location_address && (
                                <div>
                                    <h3 className="font-bold text-blue-950 mb-3">Location</h3>
                                    <div className="flex items-center space-x-2 text-blue-800/80 mb-3">
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                        </svg>
                                        <span>{selectedFine.location_address}</span>
                                    </div>
                                    {selectedFine.latitude && selectedFine.longitude && (
                                        <>
                                            <p className="text-xs text-blue-800/60 mb-3">
                                                {selectedFine.latitude}, {selectedFine.longitude}
                                            </p>
                                            <div className="h-48 rounded-lg overflow-hidden border-2 border-blue-100">
                                                <LocationMap
                                                    markers={[{
                                                        id: selectedFine._id,
                                                        lat: parseFloat(selectedFine.latitude),
                                                        lng: parseFloat(selectedFine.longitude),
                                                        title: selectedFine.vehicle_number,
                                                        type: 'incident' as const,
                                                        color: '#ef4444'
                                                    }]}
                                                    zoom={15}
                                                    center={[parseFloat(selectedFine.latitude), parseFloat(selectedFine.longitude)]}
                                                />
                                            </div>
                                        </>
                                    )}
                                </div>
                            )}

                            {selectedFine.description && (
                                <div>
                                    <h3 className="font-bold text-blue-950 mb-3">Description</h3>
                                    <p className="text-blue-800/80 text-sm">{selectedFine.description}</p>
                                </div>
                            )}

                            {/* Actions */}
                            <div className="flex gap-3 pt-4">
                                <button onClick={() => window.print()} className="flex-1 py-3 border-2 border-blue-950 text-blue-950 font-semibold rounded-xl hover:bg-blue-50 transition-colors flex items-center justify-center space-x-2">
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                                    </svg>
                                    <span>Print</span>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}