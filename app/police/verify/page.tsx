'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, useEffect, useCallback } from 'react';

interface Violation {
    _id: string;
    violation_name: string;
    violation_code: string;
    fine_amount: number;
    status: string;
    recorded_at: string;
}

interface LicenseVerificationData {
    nic: string;
    driver_name: string;
    phone: string;
    totalFines: number;
    finesIssued: number;
    finesPaid: number;
    finesUnpaid: number;
    totalAmount: number;
    penaltyPoints: number;
    status: 'good' | 'moderate' | 'risky' | 'suspended';
    violations: Violation[];
}

interface VerifyResponse {
    success: boolean;
    data?: LicenseVerificationData;
    error?: string;
    message?: string;
}

const MAX_PENALTY_POINTS = 12;
const SEARCH_DEBOUNCE_MS = 300;

export default function VerifyLicensePage() {
    const router = useRouter();
    const [pageLoading, setPageLoading] = useState(true);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchType, setSearchType] = useState<'nic' | 'license'>('nic');
    const [isSearching, setIsSearching] = useState(false);
    const [searchResult, setSearchResult] = useState<LicenseVerificationData | null>(null);
    const [notFound, setNotFound] = useState(false);
    const [error, setError] = useState('');
    const [userInfo, setUserInfo] = useState<any>(null);
    const [recentSearches, setRecentSearches] = useState<string[]>([]);
    const [user, setUser] = useState<any>(null);

    const menuItems = [
        { name: 'Dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6', href: '/police/dashboard' },
        { name: 'My Duty', icon: 'M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l5.447 2.724A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7', href: '/police/my-duty' },
        { name: 'Add Fine', icon: 'M12 4v16m8-8H4', href: '/police/add-fine' },
        { name: 'My Records', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2', href: '/police/records' },
        //{ name: 'Fine Calculator', icon: 'M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z', href: '/police/calculator' },
        { name: 'Verify License', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z', href: '/police/verify', active: true },
        { name: 'Locations', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z', href: '/police/locations' },
        { name: 'My Profile', icon: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z', href: '/police/profile' },
    ];

    // Load user info and recent searches
    useEffect(() => {
        const userStr = localStorage.getItem('user');
        if (userStr) {
            setUserInfo(JSON.parse(userStr));
        }

        const saved = localStorage.getItem('recentLicenseSearches');
        if (saved) {
            try {
                setRecentSearches(JSON.parse(saved));
            } catch {
                setRecentSearches([]);
            }
        }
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

    // Execute search with given query and type
    const executeSearch = useCallback(async (query: string, type: 'nic' | 'license') => {
        if (!query.trim()) return;

        setIsSearching(true);
        setNotFound(false);
        setSearchResult(null);
        setError('');

        try {
            const token = localStorage.getItem('token');
            if (!token) {
                setError('Authentication required. Please log in again.');
                setIsSearching(false);
                return;
            }

            const response = await fetch('/api/police/verify', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify({
                    searchType: type,
                    searchQuery: query.trim(),
                }),
            });

            const data: VerifyResponse = await response.json();

            if (!response.ok) {
                if (response.status === 404) {
                    setNotFound(true);
                } else {
                    setError(data.error || data.message || 'Failed to verify license');
                }
            } else if (data.success && data.data) {
                setSearchResult(data.data);

                // Add to recent searches
                const updatedSearches = [query.toUpperCase(), ...recentSearches.filter(s => s !== query.toUpperCase())].slice(0, 5);
                setRecentSearches(updatedSearches);
                localStorage.setItem('recentLicenseSearches', JSON.stringify(updatedSearches));
            } else {
                setNotFound(true);
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : 'An error occurred');
        } finally {
            setIsSearching(false);
        }
    }, [recentSearches]);

    // Perform search with current state
    const handleSearch = useCallback(async () => {
        await executeSearch(searchQuery, searchType);
    }, [searchQuery, searchType, executeSearch]);

    // Handle key press
    const handleKeyPress = (e: React.KeyboardEvent) => {
        if (e.key === 'Enter' && !isSearching) {
            handleSearch();
        }
    };

    // Quick search from recent - trigger search immediately
    const handleQuickSearch = useCallback((query: string) => {
        executeSearch(query, 'nic');
    }, [executeSearch]);

    // Get status styling
    const getStatusColor = (status: string) => {
        switch (status) {
            case 'good':
                return 'bg-green-100 text-green-700 border-green-200';
            case 'moderate':
                return 'bg-yellow-100 text-yellow-700 border-yellow-200';
            case 'risky':
                return 'bg-orange-100 text-orange-700 border-orange-200';
            case 'suspended':
                return 'bg-red-100 text-red-700 border-red-200';
            default:
                return 'bg-blue-100 text-blue-700 border-blue-200';
        }
    };
    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        router.push('/login');
    };

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'good':
                return (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                );
            case 'moderate':
                return (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                );
            case 'risky':
                return (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                );
            case 'suspended':
                return (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 5.636l-3.536 3.536m0 5.656l3.536 3.536M9.172 9.172L5.636 5.636m3.536 9.192l-3.536 3.536M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-5 0a4 4 0 11-8 0 4 4 0 018 0z" />
                    </svg>
                );
            default:
                return null;
        }
    };

    const getStatusDescription = (status: string): string => {
        switch (status) {
            case 'good':
                return 'Good standing. Safe driver with no major violations.';
            case 'moderate':
                return 'Moderate violations. Monitor closely for future compliance.';
            case 'risky':
                return 'Elevated risk. Multiple violations or unpaid fines detected.';
            case 'suspended':
                return 'License suspended. Critical violations or excessive unpaid fines.';
            default:
                return 'Unknown status';
        }
    };

    const formatDate = (dateString: string) => {
        return new Date(dateString).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        });
    };

    const formatTime = (dateString: string) => {
        return new Date(dateString).toLocaleTimeString('en-US', {
            hour: '2-digit',
            minute: '2-digit',
        });
    };

    const getViolationStatusBadge = (status: string) => {
        switch (status) {
            case 'paid':
                return 'bg-green-100 text-green-700';
            case 'issued':
            case 'pending':
                return 'bg-yellow-100 text-yellow-700';
            case 'appealed':
                return 'bg-orange-100 text-orange-700';
            case 'cancelled':
                return 'bg-gray-100 text-gray-700';
            default:
                return 'bg-blue-100 text-blue-700';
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
                                <h1 className="text-xl font-bold text-blue-950">Verify License</h1>
                                <p className="text-sm text-blue-800/60">Check driver record and violation history</p>
                            </div>
                        </div>
                    </div>
                </header>

                {/* Main Content */}
                <div className="p-4 sm:p-6 lg:p-8">
                    {/* Search Section */}
                    <div className="bg-white rounded-2xl shadow-sm p-6 mb-6">
                        <h2 className="text-lg font-bold text-blue-950 mb-4">Search Driver License</h2>

                        {error && (
                            <div className="mb-4 p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
                                {error}
                            </div>
                        )}

                        <div className="space-y-4">
                            {/* Search Type Selection */}
                            <div className="flex gap-2">
                                {(['nic', 'license'] as const).map((type) => (
                                    <button
                                        key={type}
                                        onClick={() => setSearchType(type)}
                                        className={`flex-1 px-4 py-2 rounded-xl font-semibold transition-all ${searchType === type
                                            ? 'bg-blue-950 text-white'
                                            : 'bg-blue-50 text-blue-950 hover:bg-blue-100'
                                            }`}
                                    >
                                        {type === 'nic' ? 'Search by NIC' : 'Search by License'}
                                    </button>
                                ))}
                            </div>

                            {/* Search Input */}
                            <div className="relative">
                                <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-800/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                </svg>
                                <input
                                    type="text"
                                    placeholder={searchType === 'nic' ? 'Enter NIC (e.g., 199012345678)' : 'Enter License Number (e.g., B1234567)'}
                                    value={searchQuery}
                                    onChange={(e) => setSearchQuery(e.target.value)}
                                    onKeyPress={handleKeyPress}
                                    className="w-full pl-10 pr-4 py-3 bg-blue-50 border-0 rounded-xl text-blue-950 placeholder-blue-800/40 focus:ring-2 focus:ring-blue-950"
                                />
                            </div>

                            {/* Search Button */}
                            <button
                                onClick={handleSearch}
                                disabled={isSearching || !searchQuery.trim()}
                                className="w-full px-4 py-3 bg-blue-950 text-white rounded-xl font-bold hover:bg-blue-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
                            >
                                {isSearching ? (
                                    <>
                                        <svg className="w-5 h-5 animate-spin" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                                        </svg>
                                        <span>Searching...</span>
                                    </>
                                ) : (
                                    <>
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                        </svg>
                                        <span>Search</span>
                                    </>
                                )}
                            </button>

                            {/* Recent Searches */}
                            {recentSearches.length > 0 && !searchResult && (
                                <div>
                                    <p className="text-sm text-blue-800/60 mb-2">Recent Searches</p>
                                    <div className="flex flex-wrap gap-2">
                                        {recentSearches.map((search) => (
                                            <button
                                                key={search}
                                                onClick={() => {
                                                    setSearchQuery(search);
                                                    setSearchType('nic');
                                                }}
                                                className="px-3 py-1.5 bg-blue-100 text-blue-950 rounded-lg text-sm hover:bg-blue-200 transition-colors"
                                            >
                                                {search}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Not Found State */}
                    {notFound && (
                        <div className="bg-white rounded-2xl shadow-sm p-8 text-center mb-6">
                            <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                <svg className="w-10 h-10 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                            </div>
                            <h3 className="text-xl font-bold text-blue-950 mb-2">No Records Found</h3>
                            <p className="text-blue-800/60 mb-6">No driver records found for "{searchQuery}". Please verify the details and try again.</p>
                            <button
                                onClick={() => {
                                    setNotFound(false);
                                    setSearchQuery('');
                                }}
                                className="px-6 py-2 bg-blue-950 text-white rounded-xl font-semibold hover:bg-blue-900 transition-colors"
                            >
                                Try Again
                            </button>
                        </div>
                    )}

                    {/* Search Result */}
                    {searchResult && (
                        <div className="space-y-6">
                            {/* Status Banner */}
                            <div className={`rounded-2xl p-4 border-2 ${getStatusColor(searchResult.status)}`}>
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center space-x-3">
                                        {getStatusIcon(searchResult.status)}
                                        <div>
                                            <span className="font-bold text-lg capitalize">Driver Status: {searchResult.status}</span>
                                            <p className="text-sm mt-1">{getStatusDescription(searchResult.status)}</p>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() => {
                                            setSearchResult(null);
                                            setSearchQuery('');
                                        }}
                                        className="p-2 hover:bg-black/10 rounded-lg transition-colors"
                                    >
                                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                        </svg>
                                    </button>
                                </div>
                            </div>

                            {/* Driver Info Cards */}
                            <div className="grid md:grid-cols-3 gap-4">
                                {/* Penalty Points */}
                                <div className="bg-white rounded-2xl shadow-sm p-6">
                                    <h4 className="font-bold text-blue-950 mb-4">Penalty Points</h4>
                                    <div className="relative mb-6">
                                        <div className="flex items-center justify-between mb-2">
                                            <span className="text-4xl font-black text-blue-950">{searchResult.penaltyPoints}</span>
                                            <span className="text-sm text-blue-800/60">/ {MAX_PENALTY_POINTS} max</span>
                                        </div>
                                        <div className="w-full bg-blue-100 rounded-full h-3">
                                            <div
                                                className={`h-3 rounded-full transition-all ${searchResult.penaltyPoints >= 10
                                                    ? 'bg-red-500'
                                                    : searchResult.penaltyPoints >= 6
                                                        ? 'bg-orange-500'
                                                        : 'bg-green-500'
                                                    }`}
                                                style={{ width: `${(searchResult.penaltyPoints / MAX_PENALTY_POINTS) * 100}%` }}
                                            ></div>
                                        </div>
                                        <p className={`text-sm mt-3 font-semibold ${searchResult.penaltyPoints >= 10
                                            ? 'text-red-600'
                                            : searchResult.penaltyPoints >= 6
                                                ? 'text-orange-600'
                                                : 'text-green-600'
                                            }`}>
                                            {searchResult.penaltyPoints >= 10
                                                ? '⚠️ License at risk'
                                                : searchResult.penaltyPoints >= 6
                                                    ? '⚠️ Elevated risk'
                                                    : '✓ Good standing'}
                                        </p>
                                    </div>
                                </div>

                                {/* Fine Statistics */}
                                <div className="bg-white rounded-2xl shadow-sm p-6">
                                    <h4 className="font-bold text-blue-950 mb-4">Fine Statistics</h4>
                                    <div className="space-y-3">
                                        <div className="flex justify-between items-center">
                                            <span className="text-blue-800/60">Total Fines</span>
                                            <span className="font-bold text-blue-950">{searchResult.totalFines}</span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-blue-800/60">Paid</span>
                                            <span className="font-bold text-green-600">{searchResult.finesPaid}</span>
                                        </div>
                                        <div className="flex justify-between items-center">
                                            <span className="text-blue-800/60">Unpaid</span>
                                            <span className="font-bold text-red-600">{searchResult.finesUnpaid}</span>
                                        </div>
                                        <div className="pt-3 border-t border-blue-100">
                                            <div className="flex justify-between items-center">
                                                <span className="text-blue-800/60">Total Amount</span>
                                                <span className="font-bold text-blue-950">Rs. {searchResult.totalAmount.toLocaleString()}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Driver Information */}
                                <div className="bg-white rounded-2xl shadow-sm p-6">
                                    <h4 className="font-bold text-blue-950 mb-4">Driver Details</h4>
                                    <div className="space-y-3 text-sm">
                                        <div>
                                            <span className="text-blue-800/60">Name</span>
                                            <p className="font-semibold text-blue-950">{searchResult.driver_name}</p>
                                        </div>
                                        <div>
                                            <span className="text-blue-800/60">NIC</span>
                                            <p className="font-semibold text-blue-950">{searchResult.nic}</p>
                                        </div>
                                        <div>
                                            <span className="text-blue-800/60">Phone</span>
                                            <p className="font-semibold text-blue-950">{searchResult.phone}</p>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {/* Violation History */}
                            {searchResult.violations && searchResult.violations.length > 0 && (
                                <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                                    <div className="p-4 bg-blue-50 border-b border-blue-100 flex items-center justify-between">
                                        <h4 className="font-bold text-blue-950">Violation History</h4>
                                        <span className="text-sm text-blue-800/60">{searchResult.violations.length} records</span>
                                    </div>
                                    <div className="divide-y divide-blue-50">
                                        {searchResult.violations.map((violation, index) => (
                                            <div key={violation._id || index} className="p-4 flex items-center justify-between hover:bg-blue-50/50 transition-colors">
                                                <div className="flex items-center space-x-4 flex-1">
                                                    <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center flex-shrink-0">
                                                        <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4v2m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                        </svg>
                                                    </div>
                                                    <div className="flex-1 min-w-0">
                                                        <p className="font-semibold text-blue-950 text-sm">{violation.violation_name}</p>
                                                        <p className="text-xs text-blue-800/60">{violation.violation_code} • {formatDate(violation.recorded_at)} {formatTime(violation.recorded_at)}</p>
                                                    </div>
                                                </div>
                                                <div className="text-right flex items-center space-x-4">
                                                    <div>
                                                        <p className="font-bold text-blue-950">Rs. {violation.fine_amount.toLocaleString()}</p>
                                                        <span className={`text-xs px-2 py-0.5 rounded-full ${getViolationStatusBadge(violation.status)}`}>
                                                            {violation.status.charAt(0).toUpperCase() + violation.status.slice(1)}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Actions */}
                            <div className="flex flex-col sm:flex-row gap-3">
                                <Link
                                    href={{
                                        pathname: '/police/add-fine',
                                        query: {
                                            nic: searchResult.nic,
                                            driver_name: searchResult.driver_name,
                                            phone: searchResult.phone,
                                        },
                                    }}
                                    className="flex-1 px-6 py-3 bg-blue-950 text-white rounded-xl font-bold hover:bg-blue-900 transition-colors flex items-center justify-center space-x-2"
                                >
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                    </svg>
                                    <span>Issue New Fine</span>
                                </Link>
                                <button
                                    onClick={() => window.print()}
                                    className="flex-1 px-6 py-3 bg-white border-2 border-blue-950 text-blue-950 rounded-xl font-bold hover:bg-blue-50 transition-colors flex items-center justify-center space-x-2"
                                >
                                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                                    </svg>
                                    <span>Print Report</span>
                                </button>
                            </div>
                        </div>
                    )}

                    {/* Empty State */}
                    {!searchResult && !notFound && !error && (
                        <div className="bg-white rounded-2xl shadow-sm p-12 text-center">
                            <div className="w-20 h-20 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                <svg className="w-10 h-10 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                </svg>
                            </div>
                            <h3 className="text-lg font-bold text-blue-950 mb-2">Ready to Verify</h3>
                            <p className="text-blue-800/60">Enter a driver's NIC or license number to view their record, violations, and penalty points.</p>
                        </div>
                    )}
                </div>
            </main>
        </div>
    );
}
