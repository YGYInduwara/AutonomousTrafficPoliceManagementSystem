'use client';
export const dynamic = 'force-dynamic';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface OfficerInfo {
    _id: string;
    name: string;
    email: string;
}

interface FineRecord {
    _id: string;
    nic: string;
    driver_name: string;
    phone: string;
    vehicle_number: string;
    violation_code?: string;
    violation_name?: string;
    fine_amount: number;
    officer_id: string;
    officer?: OfficerInfo;
    status: 'issued' | 'pending' | 'paid' | 'appealed' | 'cancelled';
    recorded_at: string;
    location_address?: string;
    latitude?: string;
    longitude?: string;
    description?: string;
}

export default function AdminFinesPage() {
    const router = useRouter();
    const [user, setUser] = useState<any>(null);
    const [fines, setFines] = useState<FineRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [selectedFine, setSelectedFine] = useState<FineRecord | null>(null);
    const [isEditing, setIsEditing] = useState(false);
    const [isSaving, setIsSaving] = useState(false);
    const [isDeleting, setIsDeleting] = useState(false);
    const [message, setMessage] = useState('');
    const [messageType, setMessageType] = useState<'success' | 'error' | ''>('');

    const [editData, setEditData] = useState({
        nic: '',
        vehicle_number: '',
    });

    const [sidebarOpen, setSidebarOpen] = useState(false);

    const menuItems = [
        { name: 'Dashboard', href: '/admin/dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
        { name: 'Manage Officers', href: '/admin/policemans', icon: 'M12 4.354a4 4 0 110 5.292M15 21H3a6 6 0 010-12h12a6 6 0 010 12z' },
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

    const openEditModal = (fine: FineRecord) => {
        setSelectedFine(fine);
        setEditData({
            nic: fine.nic,
            vehicle_number: fine.vehicle_number,
        });
        setIsEditing(true);
    };

    const handleSaveChanges = async () => {
        if (!selectedFine) return;

        // Validate
        if (!editData.nic.trim() || !editData.vehicle_number.trim()) {
            showMessage('NIC and Vehicle Number are required', 'error');
            return;
        }

        setIsSaving(true);

        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`/api/admin/fines/${selectedFine._id}`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                    nic: editData.nic.trim(),
                    vehicle_number: editData.vehicle_number.trim(),
                }),
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.message || 'Failed to update fine');
            }

            const data = await response.json();
            
            // Update local state
            setFines(fines.map(f => f._id === selectedFine._id ? data.fine : f));
            
            setIsEditing(false);
            setSelectedFine(null);
            showMessage('Fine updated successfully', 'success');
        } catch (error) {
            showMessage(error instanceof Error ? error.message : 'Failed to update fine', 'error');
        } finally {
            setIsSaving(false);
        }
    };

    const handleDeleteFine = async () => {
        if (!selectedFine) return;

        if (!confirm('Are you sure you want to delete this fine record? This action cannot be undone.')) {
            return;
        }

        setIsDeleting(true);

        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`/api/admin/fines/${selectedFine._id}`, {
                method: 'DELETE',
                headers: {
                    'Authorization': `Bearer ${token}`,
                },
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.message || 'Failed to delete fine');
            }

            // Update local state
            setFines(fines.filter(f => f._id !== selectedFine._id));
            
            setSelectedFine(null);
            setIsEditing(false);
            showMessage('Fine record deleted successfully', 'success');
        } catch (error) {
            showMessage(error instanceof Error ? error.message : 'Failed to delete fine', 'error');
        } finally {
            setIsDeleting(false);
        }
    };

    const filteredFines = fines.filter(fine => {
        const matchesSearch = 
            fine.nic.toLowerCase().includes(searchQuery.toLowerCase()) ||
            fine.driver_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
            fine.vehicle_number.toLowerCase().includes(searchQuery.toLowerCase());
        
        const matchesStatus = statusFilter === 'all' || fine.status === statusFilter;

        return matchesSearch && matchesStatus;
    });

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    };

    const getStatusBadgeClass = (status: string) => {
        switch (status) {
            case 'paid':
                return 'bg-green-100 text-green-800';
            case 'pending':
            case 'issued':
                return 'bg-yellow-100 text-yellow-800';
            case 'appealed':
                return 'bg-red-100 text-red-800';
            case 'cancelled':
                return 'bg-gray-100 text-gray-800';
            default:
                return 'bg-blue-100 text-blue-800';
        }
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        router.push('/login');
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-gray-100">
                <div className="text-center">
                    <div className="w-16 h-16 border-4 border-blue-950 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-blue-950 font-semibold">Loading fines...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gray-100">
            {/* Sidebar */}
            <aside className={`fixed inset-y-0 left-0 w-64 bg-blue-950 transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 transition-transform duration-300 z-40`}>
                <div className="flex flex-col h-full">
                    <div className="p-6 border-b border-blue-800">
                        <Link href="/" className="flex items-center space-x-3">
                            <div className="w-10 h-10 bg-white rounded-lg flex items-center justify-center">
                                <span className="text-blue-950 font-black">A</span>
                            </div>
                            <div>
                                <span className="text-white font-bold block">ATPMS</span>
                                <span className="text-blue-200/60 text-xs">Admin Panel</span>
                            </div>
                        </Link>
                    </div>

                    <nav className="flex-1 p-4 space-y-2">
                        {menuItems.map((item, idx) => (
                            <Link
                                key={idx}
                                href={item.href}
                                className={`flex items-center space-x-3 px-4 py-3 rounded-lg transition-all ${
                                    item.active
                                        ? 'bg-white text-blue-950'
                                        : 'text-blue-200 hover:bg-blue-800'
                                }`}
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                                </svg>
                                <span className="font-medium">{item.name}</span>
                            </Link>
                        ))}
                    </nav>

                    <div className="p-4 border-t border-blue-800">
                        <button
                            onClick={handleLogout}
                            className="w-full px-4 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition font-medium"
                        >
                            Logout
                        </button>
                    </div>
                </div>
            </aside>

            {/* Mobile Toggle */}
            <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="fixed top-6 left-6 z-50 lg:hidden p-2 bg-blue-950 text-white rounded-lg"
            >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
            </button>

            {/* Main Content */}
            <main className="lg:ml-64">
                <div className="p-4 sm:p-6 lg:p-8">
                    {/* Header */}
                    <div className="flex justify-between items-start mb-8">
                        <div>
                            <h1 className="text-4xl font-bold text-blue-950">Manage Fines</h1>
                            <p className="text-gray-600 mt-2">Edit and delete fine records, view officer details</p>
                        </div>
                        <button
                            onClick={handleLogout}
                            className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
                        >
                            Logout
                        </button>
                    </div>

                    {/* Message Alert */}
                    {message && (
                        <div className={`mb-6 p-4 rounded-lg border-l-4 ${
                            messageType === 'success'
                                ? 'bg-green-50 border-green-500 text-green-700'
                                : 'bg-red-50 border-red-500 text-red-700'
                        }`}>
                            {message}
                        </div>
                    )}

                    {/* Filters */}
                    <div className="bg-white rounded-lg shadow-lg p-6 mb-8">
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            <div>
                                <label className="block text-sm font-semibold text-blue-950 mb-2">Search by NIC, Name or Vehicle</label>
                                <input
                                    type="text"
                                    placeholder="Enter search term..."
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-950 focus:border-transparent"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-blue-950 mb-2">Filter by Status</label>
                                <select
                                    value={statusFilter}
                                    onChange={(e) => setStatusFilter(e.target.value)}
                                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-950 focus:border-transparent"
                                >
                                    <option value="all">All Status</option>
                                    <option value="issued">Issued</option>
                                    <option value="pending">Pending</option>
                                    <option value="paid">Paid</option>
                                    <option value="appealed">Appealed</option>
                                    <option value="cancelled">Cancelled</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-semibold text-blue-950 mb-2">Results</label>
                                <div className="px-4 py-2 bg-blue-50 rounded-lg text-blue-950 font-semibold">
                                    {filteredFines.length} of {fines.length} records
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Fines Table */}
                    <div className="bg-white rounded-lg shadow-lg overflow-hidden">
                        {filteredFines.length === 0 ? (
                            <div className="p-8 text-center">
                                <p className="text-gray-600 text-lg">No fine records found matching your criteria</p>
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead className="bg-blue-950 text-white">
                                        <tr>
                                            <th className="px-6 py-4 text-left font-semibold">Driver Info</th>
                                            <th className="px-6 py-4 text-left font-semibold">Vehicle</th>
                                            <th className="px-6 py-4 text-left font-semibold">Violation</th>
                                            <th className="px-6 py-4 text-left font-semibold">Officer</th>
                                            <th className="px-6 py-4 text-left font-semibold">Amount</th>
                                            <th className="px-6 py-4 text-left font-semibold">Status</th>
                                            <th className="px-6 py-4 text-left font-semibold">Date</th>
                                            <th className="px-6 py-4 text-center font-semibold">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200">
                                        {filteredFines.map((fine) => (
                                            <tr key={fine._id} className="hover:bg-gray-50 transition">
                                                <td className="px-6 py-4">
                                                    <div>
                                                        <p className="font-semibold text-blue-950">{fine.driver_name}</p>
                                                        <p className="text-sm text-gray-600">{fine.nic}</p>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <p className="font-semibold text-blue-950">{fine.vehicle_number}</p>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div>
                                                        <p className="font-semibold text-blue-950">{fine.violation_name || 'N/A'}</p>
                                                        <p className="text-sm text-gray-600">{fine.violation_code || ''}</p>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div>
                                                        <p className="font-semibold text-blue-950">{fine.officer?.name || 'Unknown'}</p>
                                                        <p className="text-sm text-gray-600">{fine.officer?.email || ''}</p>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <p className="font-semibold text-green-600">Rs. {fine.fine_amount.toLocaleString()}</p>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${getStatusBadgeClass(fine.status)}`}>
                                                        {fine.status.charAt(0).toUpperCase() + fine.status.slice(1)}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4 text-sm text-gray-600">
                                                    {formatDate(fine.recorded_at)}
                                                </td>
                                                <td className="px-6 py-4 text-center">
                                                    <button
                                                        onClick={() => openEditModal(fine)}
                                                        className="px-4 py-2 bg-blue-950 text-white rounded-lg hover:bg-blue-800 transition text-sm font-medium"
                                                    >
                                                        Edit
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            </main>

            {/* Edit Modal */}
            {isEditing && selectedFine && (
                <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
                    <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
                        <div className="p-6 border-b border-gray-200 flex justify-between items-center">
                            <h2 className="text-2xl font-bold text-blue-950">Edit Fine Record</h2>
                            <button
                                onClick={() => {
                                    setIsEditing(false);
                                    setSelectedFine(null);
                                }}
                                className="text-gray-500 hover:text-gray-700 text-2xl"
                            >
                                ×
                            </button>
                        </div>

                        <div className="p-6 space-y-6">
                            {/* Read-only Information */}
                            <div className="grid grid-cols-2 gap-4">
                                <div className="bg-gray-50 p-4 rounded-lg">
                                    <label className="text-sm font-semibold text-gray-600">Driver Name</label>
                                    <p className="text-lg font-bold text-blue-950 mt-1">{selectedFine.driver_name}</p>
                                </div>
                                <div className="bg-gray-50 p-4 rounded-lg">
                                    <label className="text-sm font-semibold text-gray-600">Phone</label>
                                    <p className="text-lg font-bold text-blue-950 mt-1">{selectedFine.phone}</p>
                                </div>
                                <div className="bg-gray-50 p-4 rounded-lg">
                                    <label className="text-sm font-semibold text-gray-600">Violation</label>
                                    <p className="text-lg font-bold text-blue-950 mt-1">{selectedFine.violation_name || 'N/A'}</p>
                                </div>
                                <div className="bg-gray-50 p-4 rounded-lg">
                                    <label className="text-sm font-semibold text-gray-600">Fine Amount</label>
                                    <p className="text-lg font-bold text-green-600 mt-1">Rs. {selectedFine.fine_amount.toLocaleString()}</p>
                                </div>
                            </div>

                            {/* Officer Information */}
                            <div className="bg-blue-50 border border-blue-200 p-4 rounded-lg">
                                <h3 className="font-semibold text-blue-950 mb-3">Issued By</h3>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="text-sm font-semibold text-blue-800">Officer Name</label>
                                        <p className="text-blue-950 mt-1">{selectedFine.officer?.name || 'Unknown'}</p>
                                    </div>
                                    <div>
                                        <label className="text-sm font-semibold text-blue-800">Officer Email</label>
                                        <p className="text-blue-950 mt-1">{selectedFine.officer?.email || 'N/A'}</p>
                                    </div>
                                </div>
                            </div>

                            {/* Editable Fields */}
                            <div className="border-t border-gray-200 pt-6">
                                <h3 className="text-lg font-bold text-blue-950 mb-4">Editable Fields</h3>
                                <div className="space-y-4">
                                    <div>
                                        <label className="block text-sm font-semibold text-blue-950 mb-2">NIC Number</label>
                                        <input
                                            type="text"
                                            value={editData.nic}
                                            onChange={(e) => setEditData({ ...editData, nic: e.target.value })}
                                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-950 focus:border-transparent"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-blue-950 mb-2">Vehicle Number</label>
                                        <input
                                            type="text"
                                            value={editData.vehicle_number}
                                            onChange={(e) => setEditData({ ...editData, vehicle_number: e.target.value.toUpperCase() })}
                                            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-950 focus:border-transparent uppercase"
                                        />
                                    </div>
                                </div>
                            </div>

                            {/* Location Info */}
                            {selectedFine.location_address && (
                                <div className="bg-gray-50 p-4 rounded-lg">
                                    <label className="text-sm font-semibold text-gray-600">Location</label>
                                    <p className="text-blue-950 mt-1">{selectedFine.location_address}</p>
                                </div>
                            )}

                            {/* Actions */}
                            <div className="border-t border-gray-200 pt-6 flex gap-3">
                                <button
                                    onClick={handleSaveChanges}
                                    disabled={isSaving}
                                    className="flex-1 px-4 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition font-semibold disabled:opacity-50"
                                >
                                    {isSaving ? 'Saving...' : 'Save Changes'}
                                </button>
                                <button
                                    onClick={handleDeleteFine}
                                    disabled={isDeleting}
                                    className="flex-1 px-4 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition font-semibold disabled:opacity-50"
                                >
                                    {isDeleting ? 'Deleting...' : 'Delete Record'}
                                </button>
                                <button
                                    onClick={() => {
                                        setIsEditing(false);
                                        setSelectedFine(null);
                                    }}
                                    className="flex-1 px-4 py-3 bg-gray-400 text-white rounded-lg hover:bg-gray-500 transition font-semibold"
                                >
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
