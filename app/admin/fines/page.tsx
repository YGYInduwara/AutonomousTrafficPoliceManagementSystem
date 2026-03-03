'use client';
export const dynamic = 'force-dynamic';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import dynamicImport from 'next/dynamic';

const LocationMap = dynamicImport(() => import('@/components/LocationMap'), {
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
    officer?: { name: string; police_station: string };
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

export default function AdminFinesPage() {
    const router = useRouter();
    const [user, setUser] = useState<any>(null);
    const [fines, setFines] = useState<IFine[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [dateFilter, setDateFilter] = useState('all');
    const [selectedFine, setSelectedFine] = useState<IFine | null>(null);
    const [isDeletingModalOpen, setIsDeletingModalOpen] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [deletionReason, setDeletionReason] = useState('');
    const [message, setMessage] = useState('');
    const [messageType, setMessageType] = useState<'success' | 'error' | ''>('');

    const [editData, setEditData] = useState({
        nic: '',
        vehicle_number: '',
    });

    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [activeTab, setActiveTab] = useState('all');

    const menuItems = [
        { name: 'Dashboard', href: '/admin/dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
        { name: 'Manage Officers', href: '/admin/policemans', icon: 'M12 4.354a4 4 0 110 5.292M15 21H3a6 6 0 010-12h12a6 6 0 010 12z' },
        { name: 'Manage Lawyers', href: '/admin/lawyers', icon: 'M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3' },
        { name: 'Manage Fines', href: '/admin/fines', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2', active: true },
        { name: 'All Fines', href: '/admin/all-fines', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
        { name: 'Violation Map', href: '/admin/locations', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z' },
    ];

    useEffect(() => {
        checkAuth();
    }, []);

    const checkAuth = async () => {
        const token = localStorage.getItem('token');
        const userData = localStorage.getItem('user');

        if (!token || !userData) {
            router.push('/login');
            return;
        }

        try {
            const parsedUser = JSON.parse(userData);
            if (parsedUser.role !== 'admin') {
                router.push('/login');
                return;
            }
            setUser(parsedUser);
            fetchFines(token);
        } catch (error) {
            router.push('/login');
        }
    };

    const fetchFines = async (token: string) => {
        try {
            setLoading(true);
            const response = await fetch('/api/admin/fines', {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
            });

            if (!response.ok) {
                throw new Error('Failed to fetch fines');
            }

            const data = await response.json();
            console.log('API Response:', data);
            console.log('Fines count:', data.fines?.length);
            setFines(data.fines || []);
        } catch (error) {
            console.error('Error fetching fines:', error);
            showMessage(error instanceof Error ? error.message : 'Failed to load fines', 'error');
        } finally {
            setLoading(false);
        }
    };

    const showMessage = (msg: string, type: 'success' | 'error') => {
        setMessage(msg);
        setMessageType(type);
        setTimeout(() => setMessage(''), 4000);
    };

    const openDeleteModal = (fine: IFine) => {
        setSelectedFine(fine);
        setDeletionReason('');
        setIsDeletingModalOpen(true);
    };

    const handleDeleteFine = async () => {
        if (!selectedFine || !deletionReason.trim()) {
            showMessage('Please provide a deletion reason', 'error');
            return;
        }

        setIsDeleting(true);

        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`/api/admin/fines/${selectedFine._id}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    deletion_reason: deletionReason.trim(),
                }),
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.message || 'Failed to delete fine');
            }

            setFines(fines.filter(f => f._id !== selectedFine._id));
            setSelectedFine(null);
            setIsDeletingModalOpen(false);
            setDeletionReason('');
            showMessage('Fine record deleted successfully', 'success');
        } catch (error) {
            showMessage(error instanceof Error ? error.message : 'Failed to delete fine', 'error');
        } finally {
            setIsDeleting(false);
        }
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('en-US', { year: 'numeric', month: '2-digit', day: '2-digit' });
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

    useEffect(() => {
        console.log('Fines state updated:', fines);
        console.log('Filtered fines:', filteredFines);
    }, [fines, filteredFines]);

    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'paid':
                return 'bg-green-100 text-green-700';
            case 'pending':
            case 'issued':
                return 'bg-yellow-100 text-yellow-700';
            case 'appealed':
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
            case 'issued':
                return 'Pending';
            case 'appealed':
                return 'Appealed';
            default:
                return status;
        }
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-blue-50/50">
                <div className="text-center">
                    <div className="w-16 h-16 border-4 border-blue-950 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-blue-950 font-semibold">Loading fines...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-blue-50/50">
            {/* Sidebar */}
            <aside className={`fixed inset-y-0 left-0 w-72 bg-gradient-to-b from-blue-950 to-blue-900 transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 transition-transform duration-300 z-50 shadow-2xl`}>
                <div className="flex flex-col h-full">
                    <div className="p-6 border-b border-white/10">
                        <Link href="/" className="flex items-center space-x-3 group">
                            <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center overflow-hidden group-hover:scale-110 transition-transform"><img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" /></div>
                            <div>
                                <span className="text-white font-bold text-xl block">ATPMS</span>
                                <span className="text-blue-200/60 text-xs">Admin Panel</span>
                            </div>
                        </Link>
                    </div>

                    <div className="p-6 border-b border-white/10">
                        <div className="flex items-center space-x-3">
                            <div className="w-12 h-12 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full flex items-center justify-center">
                                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                </svg>
                            </div>
                            <div>
                                <div className="text-white font-semibold">{user?.name}</div>
                                <div className="text-blue-200/60 text-sm">Administrator</div>
                            </div>
                        </div>
                    </div>

                    <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
                        {menuItems.map((item) => (
                            <Link
                                key={item.name}
                                href={item.href}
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
                </div>
            </aside>

            {/* Main Content */}
            <main className="lg:ml-72">
                <header className="sticky top-0 z-30 bg-white border-b border-blue-200 shadow-sm">
                    <div className="flex items-center justify-between px-6 py-4">
                        <div>
                            <h2 className="text-2xl font-black text-blue-950">Fine Records</h2>
                            <p className="text-blue-800/60 text-sm">Manage all traffic fines</p>
                        </div>
                        <button
                            onClick={() => setSidebarOpen(!sidebarOpen)}
                            className="lg:hidden p-2 hover:bg-blue-50 rounded-lg"
                        >
                            <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                            </svg>
                        </button>
                    </div>
                </header>

                {message && (
                    <div className={`mx-6 mt-4 p-4 rounded-lg ${messageType === 'success' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                        {message}
                    </div>
                )}

                <div className="p-6">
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
                            <div className="text-2xl font-black text-blue-950">{fines.length}</div>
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
                            <div className="text-2xl font-black text-yellow-600">{fines.filter(f => f.status === 'pending' || f.status === 'issued').length}</div>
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
                            <div className="text-2xl font-black text-green-600">{fines.filter(f => f.status === 'paid').length}</div>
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
                            <div className="text-2xl font-black text-red-600">{fines.filter(f => f.status === 'appealed').length}</div>
                            <div className="text-sm text-blue-800/60">Court Cases</div>
                        </div>

                        <div className="bg-gradient-to-r from-blue-950 to-blue-900 rounded-2xl p-5 col-span-2 lg:col-span-1">
                            <div className="text-blue-200/60 text-sm mb-1">Total Amount</div>
                            <div className="text-2xl font-black text-white">Rs. {fines.reduce((sum, f) => sum + f.fine_amount, 0).toLocaleString()}</div>
                        </div>
                    </div>
                </div>

                <div className="p-6">
                    {/* Search and Filters */}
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
                                        <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Officer</th>
                                        <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Violation</th>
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
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="font-semibold text-blue-950">{fine.officer?.name || 'Unknown'}</div>
                                                    <div className="text-sm text-blue-800/60">{fine.officer?.police_station || ''}</div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className="text-xs px-2 py-1 bg-blue-100 text-blue-950 rounded-full">
                                                        {fine.violation_name}
                                                    </span>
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
                                                <td className="px-6 py-4 text-right space-x-2 flex justify-end">
                                                    <button
                                                        onClick={() => setSelectedFine(fine)}
                                                        className="inline-flex items-center space-x-1 text-blue-950 hover:text-blue-800 font-semibold text-sm"
                                                    >
                                                        <span>View</span>
                                                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                                                        </svg>
                                                    </button>
                                                    <button
                                                        onClick={() => openDeleteModal(fine)}
                                                        className="px-3 py-1 bg-red-600 text-white rounded-lg hover:bg-red-700 transition text-sm font-medium"
                                                    >
                                                        Delete
                                                    </button>
                                                </td>
                                            </tr>
                                        ))
                                    ) : (
                                        <tr>
                                            <td colSpan={9} className="px-6 py-8 text-center text-blue-800/60">
                                                {loading ? 'Loading records...' : 'No records found'}
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>

                        <div className="flex items-center justify-between px-6 py-4 border-t border-blue-100">
                            <div className="text-sm text-blue-800/60">
                                Showing {filteredFines.length} of {fines.length} records
                            </div>
                        </div>
                    </div>
                </div>
            </main>

            {/* Fine Detail Modal */}
            {selectedFine && !isDeletingModalOpen && (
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
                            <div className="flex items-center justify-between">
                                <span className={`px-4 py-2 text-sm font-bold rounded-full ${getStatusBadge(selectedFine.status)}`}>
                                    {getStatusText(selectedFine.status)}
                                </span>
                                <span className="text-2xl font-black text-blue-950">Rs. {selectedFine.fine_amount.toLocaleString()}</span>
                            </div>

                            <div className="bg-blue-50 rounded-xl p-5">
                                <h3 className="font-bold text-blue-950 mb-4">Driver Information</h3>
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div>
                                        <span className="text-blue-800/60">NIC</span>
                                        <div className="font-semibold text-blue-950">{selectedFine.nic}</div>
                                    </div>
                                    <div>
                                        <span className="text-blue-800/60">Name</span>
                                        <div className="font-semibold text-blue-950">{selectedFine.driver_name}</div>
                                    </div>
                                    <div>
                                        <span className="text-blue-800/60">Phone</span>
                                        <div className="font-semibold text-blue-950">{selectedFine.phone}</div>
                                    </div>
                                    <div>
                                        <span className="text-blue-800/60">Vehicle</span>
                                        <div className="font-semibold text-blue-950">{selectedFine.vehicle_number}</div>
                                    </div>
                                </div>
                            </div>

                            <div className="bg-blue-50 rounded-xl p-5">
                                <h3 className="font-bold text-blue-950 mb-4">Officer Information</h3>
                                <div className="grid grid-cols-2 gap-4 text-sm">
                                    <div>
                                        <span className="text-blue-800/60">Officer Name</span>
                                        <div className="font-semibold text-blue-950">{selectedFine.officer?.name || 'Unknown'}</div>
                                    </div>
                                    <div>
                                        <span className="text-blue-800/60">Station</span>
                                        <div className="font-semibold text-blue-950">{selectedFine.officer?.police_station || 'N/A'}</div>
                                    </div>
                                </div>
                            </div>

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

                            <div className="flex gap-3 pt-4">
                                <button onClick={() => window.print()} className="flex-1 py-3 border-2 border-blue-950 text-blue-950 font-semibold rounded-xl hover:bg-blue-50 transition-colors flex items-center justify-center space-x-2">
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                                    </svg>
                                    <span>Print</span>
                                </button>
                                <button
                                    onClick={() => {
                                        setSelectedFine(null);
                                        openDeleteModal(selectedFine);
                                    }}
                                    className="flex-1 py-3 border-2 border-red-600 text-red-600 font-semibold rounded-xl hover:bg-red-50 transition-colors"
                                >
                                    Delete Record
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Delete Modal */}
            {isDeletingModalOpen && selectedFine && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-lg max-w-md w-full">
                        <div className="p-6 border-b border-red-200 flex items-center space-x-4">
                            <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center">
                                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                </svg>
                            </div>
                            <div>
                                <h2 className="text-xl font-bold text-red-900">Delete Fine Record</h2>
                                <p className="text-sm text-red-700">This action cannot be undone</p>
                            </div>
                        </div>

                        <div className="p-6 space-y-4">
                            <div className="bg-red-50 p-4 rounded-lg">
                                <div className="grid grid-cols-2 gap-3 text-sm">
                                    <div>
                                        <p className="text-red-800/60">Driver</p>
                                        <p className="font-semibold text-red-950">{selectedFine.driver_name}</p>
                                    </div>
                                    <div>
                                        <p className="text-red-800/60">Vehicle</p>
                                        <p className="font-semibold text-red-950">{selectedFine.vehicle_number}</p>
                                    </div>
                                    <div>
                                        <p className="text-red-800/60">Fine Amount</p>
                                        <p className="font-semibold text-red-950">Rs. {selectedFine.fine_amount.toLocaleString()}</p>
                                    </div>
                                    <div>
                                        <p className="text-red-800/60">Status</p>
                                        <p className="font-semibold text-red-950 capitalize">{selectedFine.status}</p>
                                    </div>
                                </div>
                            </div>

                            <div>
                                <label className="block text-sm font-semibold text-gray-900 mb-2">Reason for Deletion *</label>
                                <textarea
                                    value={deletionReason}
                                    onChange={(e) => setDeletionReason(e.target.value)}
                                    placeholder="Please provide a detailed reason for deleting this record..."
                                    className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-600 focus:border-transparent resize-none"
                                    rows={4}
                                />
                                <p className="text-xs text-gray-600 mt-1">This reason will be recorded for audit purposes.</p>
                            </div>
                        </div>

                        <div className="p-6 border-t border-gray-200 flex gap-3">
                            <button
                                onClick={handleDeleteFine}
                                disabled={isDeleting || !deletionReason.trim()}
                                className="flex-1 px-4 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                                {isDeleting ? 'Deleting...' : 'Delete Record'}
                            </button>
                            <button
                                onClick={() => {
                                    setIsDeletingModalOpen(false);
                                    setSelectedFine(null);
                                    setDeletionReason('');
                                }}
                                disabled={isDeleting}
                                className="flex-1 px-4 py-3 bg-gray-200 text-gray-900 rounded-lg hover:bg-gray-300 transition font-semibold disabled:opacity-50"
                            >
                                Cancel
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
