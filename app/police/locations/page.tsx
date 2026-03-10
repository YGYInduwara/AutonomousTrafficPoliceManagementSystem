'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import LocationMap from '@/components/LocationMap';
import {
    generateFineHeatmapData,
    isAuthorizedForLocationAnalysis,
    getDensityColor,
    getDensityIcon,
    type FineLocation,
    type FineHeatmapData,
} from '@/lib/fineLocationAnalysis';

export default function LocationsPage() {
    const router = useRouter();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [user, setUser] = useState<any>(null);
    const [pageLoading, setPageLoading] = useState(true);
    const [selectedFineLocation, setSelectedFineLocation] = useState<FineLocation | null>(null);
    const [fineLocations, setFineLocations] = useState<FineLocation[]>([]);
    const [heatmapData, setHeatmapData] = useState<FineHeatmapData | null>(null);
    const [loadingFineData, setLoadingFineData] = useState(false);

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

                // Fetch fine location data after auth is confirmed
                const officerId = parsedUser.id || parsedUser._id;
                fetchFineLocationData(token, officerId);
            } catch (error) {
                router.push('/login');
            } finally {
                setPageLoading(false);
            }
        };

        checkAuth();
    }, [router]);

    const fetchFineLocationData = async (token: string, officerId?: string) => {
        if (!isAuthorizedForLocationAnalysis('police')) {
            return;
        }

        try {
            setLoadingFineData(true);
            const url = officerId
                ? `/api/police/fines?officerId=${encodeURIComponent(officerId)}`
                : '/api/police/fines';
            const response = await fetch(url, {
                method: 'GET',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
            });

            if (response.ok) {
                const data = await response.json();
                const fines = data.fines || [];

                // Generate heatmap data from fine locations
                const heatmap = generateFineHeatmapData(fines);
                setHeatmapData(heatmap);
                setFineLocations(heatmap.locations);
            }
        } catch (error) {
            console.error('Error fetching fine location data:', error);
        } finally {
            setLoadingFineData(false);
        }
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        router.push('/login');
    };

    if (pageLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-blue-50/50">
                <div className="text-center">
                    <div className="w-16 h-16 border-4 border-blue-950 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                    <p className="text-blue-950 font-semibold">Loading locations...</p>
                </div>
            </div>
        );
    }

    const menuItems = [
        { name: 'Dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
        { name: 'My Duty', icon: 'M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l5.447 2.724A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7', href: '/police/my-duty' },
        { name: 'Add Fine', icon: 'M12 4v16m8-8H4', href: '/police/add-fine' },
        { name: 'My Records', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2', href: '/police/records' },
        { name: 'Verify License', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z', href: '/police/verify' },
        { name: 'Locations', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z', href: '/police/locations', active: true },
        { name: 'My Profile', icon: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z', href: '/police/profile' },
    ];

    // Fine location statistics
    const highDensityLocations = fineLocations.filter(l => l.density === 'high').length;
    const mediumDensityLocations = fineLocations.filter(l => l.density === 'medium').length;
    const lowDensityLocations = fineLocations.filter(l => l.density === 'low').length;
    const totalFineCount = fineLocations.reduce((acc, l) => acc + l.fineCount, 0);
    const totalFineAmount = fineLocations.reduce((acc, l) => acc + l.totalFineAmount, 0);

    return (
        <div className="min-h-screen bg-blue-50/50">
            {/* Sidebar */}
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

            {sidebarOpen && (
                <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)}></div>
            )}

            {/* Main Content */}
            <main className="lg:ml-72">
                {/* Top Bar */}
                <header className="sticky top-0 z-30 bg-white border-b border-blue-100">
                    <div className="flex items-center justify-between px-4 sm:px-6 lg:px-8 py-4">
                        <div className="flex items-center space-x-4">
                            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-blue-50">
                                <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                                </svg>
                            </button>
                            <div>
                                <h1 className="text-xl font-bold text-blue-950">Fine Locations</h1>
                                <p className="text-sm text-blue-800/60">Density heatmap of recorded fines</p>
                            </div>
                        </div>
                    </div>
                </header>

                <div className="p-4 sm:p-6 lg:p-8">
                    {/* Stats Row */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                        <div className="bg-white rounded-2xl shadow-sm p-4">
                            <div className="flex items-center justify-between mb-2">
                                <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
                                    <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                    </svg>
                                </div>
                                <span className="text-xs text-blue-600 font-medium px-2 py-1 bg-blue-50 rounded-full">Total</span>
                            </div>
                            <h3 className="text-2xl font-black text-blue-950">{fineLocations.length}</h3>
                            <p className="text-blue-800/60 text-sm">Fine Locations</p>
                        </div>

                        <div className="bg-white rounded-2xl shadow-sm p-4">
                            <div className="flex items-center justify-between mb-2">
                                <div className="w-10 h-10 bg-red-100 rounded-xl flex items-center justify-center">
                                    <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                    </svg>
                                </div>
                                <span className="text-xs text-red-600 font-medium px-2 py-1 bg-red-50 rounded-full">Hotspot</span>
                            </div>
                            <h3 className="text-2xl font-black text-blue-950">{highDensityLocations}</h3>
                            <p className="text-blue-800/60 text-sm">High Density Areas</p>
                        </div>

                        <div className="bg-white rounded-2xl shadow-sm p-4">
                            <div className="flex items-center justify-between mb-2">
                                <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center">
                                    <svg className="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                                    </svg>
                                </div>
                                <span className="text-xs text-amber-600 font-medium px-2 py-1 bg-amber-50 rounded-full">Total</span>
                            </div>
                            <h3 className="text-2xl font-black text-blue-950">{totalFineCount}</h3>
                            <p className="text-blue-800/60 text-sm">Fines Recorded</p>
                        </div>

                        <div className="bg-white rounded-2xl shadow-sm p-4">
                            <div className="flex items-center justify-between mb-2">
                                <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
                                    <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                </div>
                                <span className="text-xs text-green-600 font-medium px-2 py-1 bg-green-50 rounded-full">Revenue</span>
                            </div>
                            <h3 className="text-2xl font-black text-blue-950">Rs. {totalFineAmount > 0 ? (totalFineAmount / 1000).toFixed(0) + 'K' : '0'}</h3>
                            <p className="text-blue-800/60 text-sm">Total Fine Amount</p>
                        </div>
                    </div>

                    <div className="grid lg:grid-cols-3 gap-6">
                        {/* Map View */}
                        <div className="lg:col-span-2">
                            <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                                <div className="p-4 border-b border-blue-100 flex items-center justify-between">
                                    <div>
                                        <h3 className="font-bold text-blue-950">Fine Density Heatmap</h3>
                                        <p className="text-sm text-blue-800/60">
                                            {loadingFineData
                                                ? 'Loading fine locations...'
                                                : `${fineLocations.length} location${fineLocations.length !== 1 ? 's' : ''} mapped`
                                            }
                                        </p>
                                    </div>
                                    {loadingFineData && (
                                        <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-950"></div>
                                    )}
                                </div>

                                <div className="aspect-[16/10]">
                                    <LocationMap
                                        markers={
                                            fineLocations.map((location) => ({
                                                id: location.id,
                                                lat: location.latitude,
                                                lng: location.longitude,
                                                title: location.address,
                                                type: 'incident' as const,
                                                color: getDensityColor(location.density),
                                                radius: location.density === 'high' ? 800 : location.density === 'medium' ? 500 : 300,
                                                onClick: () => setSelectedFineLocation(location),
                                            }))
                                        }
                                        selectedMarker={
                                            selectedFineLocation ? {
                                                id: selectedFineLocation.id,
                                                lat: selectedFineLocation.latitude,
                                                lng: selectedFineLocation.longitude,
                                                title: selectedFineLocation.address,
                                                type: 'incident' as const,
                                            } : undefined
                                        }
                                        heatmapMode={true}
                                        onMarkerClick={(marker) => {
                                            const selectedFine = fineLocations.find(loc => loc.id === marker.id);
                                            if (selectedFine) {
                                                setSelectedFineLocation(selectedFine);
                                            }
                                        }}
                                        zoom={12}
                                        center={[6.9271, 79.8612]}
                                    />
                                </div>

                                {/* Map Legend */}
                                <div className="p-4 border-t border-blue-100">
                                    <div className="flex items-center space-x-6 text-sm">
                                        <div className="flex items-center space-x-2">
                                            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: getDensityColor('high') }}></span>
                                            <span className="text-blue-800/60">High Density ({highDensityLocations})</span>
                                        </div>
                                        <div className="flex items-center space-x-2">
                                            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: getDensityColor('medium') }}></span>
                                            <span className="text-blue-800/60">Medium ({mediumDensityLocations})</span>
                                        </div>
                                        <div className="flex items-center space-x-2">
                                            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: getDensityColor('low') }}></span>
                                            <span className="text-blue-800/60">Low ({lowDensityLocations})</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Right Sidebar — Fine Location Details */}
                        <div className="space-y-6">
                            {selectedFineLocation ? (
                                <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                                    <div
                                        className="p-4 text-white"
                                        style={{
                                            backgroundColor: getDensityColor(selectedFineLocation.density),
                                        }}
                                    >
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center space-x-3">
                                                <span className="text-3xl">{getDensityIcon(selectedFineLocation.density)}</span>
                                                <div>
                                                    <h3 className="font-bold">{selectedFineLocation.address}</h3>
                                                    <p className="text-white/80 text-sm">{selectedFineLocation.id}</p>
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => setSelectedFineLocation(null)}
                                                className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                                            >
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                                </svg>
                                            </button>
                                        </div>
                                    </div>

                                    <div className="p-4 space-y-4">
                                        <div className="grid grid-cols-3 gap-4">
                                            <div className="text-center p-3 bg-blue-50 rounded-xl">
                                                <p className="text-2xl font-black text-blue-950">{selectedFineLocation.fineCount}</p>
                                                <p className="text-xs text-blue-800/60">Total Fines</p>
                                            </div>
                                            <div className="text-center p-3 bg-green-50 rounded-xl">
                                                <p className="text-lg font-black text-green-700">Rs.{(selectedFineLocation.totalFineAmount / 1000).toFixed(0)}K</p>
                                                <p className="text-xs text-green-800/60">Amount</p>
                                            </div>
                                            <div className="text-center p-3 bg-amber-50 rounded-xl">
                                                <p className="text-xl font-black text-amber-700">{(selectedFineLocation.totalFineAmount / selectedFineLocation.fineCount).toLocaleString('en-US', { maximumFractionDigits: 0 })}</p>
                                                <p className="text-xs text-amber-800/60">Avg Fine</p>
                                            </div>
                                        </div>

                                        <div>
                                            <p className="text-sm text-blue-800/60 mb-2">Density Level</p>
                                            <div className="flex items-center space-x-2">
                                                <div
                                                    className="w-4 h-4 rounded-full"
                                                    style={{
                                                        backgroundColor: getDensityColor(selectedFineLocation.density),
                                                    }}
                                                ></div>
                                                <span className="font-bold text-blue-950 capitalize">{selectedFineLocation.density}</span>
                                            </div>
                                        </div>

                                        <div>
                                            <div className="flex items-center justify-between mb-2">
                                                <p className="text-sm text-blue-800/60">Coordinates</p>
                                            </div>
                                            <p className="font-mono text-sm text-blue-950 bg-blue-50 p-2 rounded-lg">
                                                {selectedFineLocation.latitude.toFixed(4)}, {selectedFineLocation.longitude.toFixed(4)}
                                            </p>
                                        </div>

                                        <div className="border-t border-blue-100 pt-4">
                                            <p className="text-sm text-blue-800/60 mb-3">Recent Fines ({selectedFineLocation.recentFines.length})</p>
                                            <div className="space-y-2 max-h-96 overflow-y-auto">
                                                {selectedFineLocation.recentFines.map((fine) => (
                                                    <div key={fine.id} className="p-3 bg-blue-50 rounded-lg text-sm">
                                                        <div className="flex items-start justify-between mb-1">
                                                            <span className="font-semibold text-blue-950">{fine.vehicleNumber}</span>
                                                            <span className="text-xs text-blue-800/60">Rs. {fine.amount.toLocaleString()}</span>
                                                        </div>
                                                        <p className="text-xs text-blue-800/60">{fine.violationType}</p>
                                                        <p className="text-xs text-blue-800/40 mt-1">
                                                            {new Date(fine.date).toLocaleDateString('en-US', {
                                                                month: 'short',
                                                                day: 'numeric',
                                                                hour: '2-digit',
                                                                minute: '2-digit',
                                                            })}
                                                        </p>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                <div className="bg-white rounded-2xl shadow-sm p-6 text-center">
                                    <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
                                        <svg className="w-8 h-8 text-blue-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                        </svg>
                                    </div>
                                    <p className="text-blue-800/60 font-medium">Select a location</p>
                                    <p className="text-blue-800/40 text-sm mt-1">Click on a heatmap marker to view fine details for that area</p>
                                </div>
                            )}

                            {/* Fine Locations List */}
                            {fineLocations.length > 0 && (
                                <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                                    <div className="p-4 border-b border-blue-100">
                                        <h4 className="font-bold text-blue-950">Top Fine Locations</h4>
                                        <p className="text-xs text-blue-800/60 mt-1">Sorted by fine count</p>
                                    </div>
                                    <div className="divide-y divide-blue-50 max-h-80 overflow-y-auto">
                                        {[...fineLocations]
                                            .sort((a, b) => b.fineCount - a.fineCount)
                                            .slice(0, 10)
                                            .map((loc) => (
                                                <div
                                                    key={loc.id}
                                                    onClick={() => setSelectedFineLocation(loc)}
                                                    className={`p-4 hover:bg-blue-50/50 transition-colors cursor-pointer ${selectedFineLocation?.id === loc.id ? 'bg-blue-50' : ''}`}
                                                >
                                                    <div className="flex items-center justify-between">
                                                        <div className="flex items-center space-x-3">
                                                            <div
                                                                className="w-3 h-3 rounded-full flex-shrink-0"
                                                                style={{ backgroundColor: getDensityColor(loc.density) }}
                                                            ></div>
                                                            <div>
                                                                <p className="font-medium text-blue-950 text-sm">{loc.address}</p>
                                                                <p className="text-xs text-blue-800/40">{loc.fineCount} fines • Rs. {(loc.totalFineAmount / 1000).toFixed(0)}K</p>
                                                            </div>
                                                        </div>
                                                        <span className={`text-xs px-2 py-0.5 rounded-full capitalize font-medium ${loc.density === 'high'
                                                            ? 'bg-red-100 text-red-700'
                                                            : loc.density === 'medium'
                                                                ? 'bg-amber-100 text-amber-700'
                                                                : 'bg-green-100 text-green-700'
                                                            }`}>
                                                            {loc.density}
                                                        </span>
                                                    </div>
                                                </div>
                                            ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}