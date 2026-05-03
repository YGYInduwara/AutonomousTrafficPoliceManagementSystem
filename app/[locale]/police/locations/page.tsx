'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import dynamic from 'next/dynamic';

const LocationMap = dynamic(() => import('@/components/LocationMap'), { ssr: false });
import {
    aggregateFinesByLocation,
    generateFineHeatmapData,
    isAuthorizedForLocationAnalysis,
    getDensityColor,
    getDensityIcon,
    type FineLocation,
    type FineHeatmapData,
} from '@/lib/fineLocationAnalysis';

interface Checkpoint {
    id: string;
    name: string;
    location: string;
    coordinates: { lat: number; lng: number };
    status: 'active' | 'inactive' | 'scheduled';
    officers: { name: string; badge: string }[];
    startTime: string;
    endTime: string;
    violationsToday: number;
    finesCollected: number;
    type: 'checkpoint' | 'patrol' | 'speed-trap' | 'accident';
}

interface Incident {
    id: string;
    type: string;
    location: string;
    time: string;
    status: 'active' | 'resolved' | 'pending';
    priority: 'high' | 'medium' | 'low';
}

export default function LocationsPage() {
    const router = useRouter();
    const pathname = usePathname();
    const locale = pathname?.split('/')[1] || 'en';
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [user, setUser] = useState<any>(null);
    const [pageLoading, setPageLoading] = useState(true);
    const [selectedLocation, setSelectedLocation] = useState<Checkpoint | null>(null);
    const [selectedFineLocation, setSelectedFineLocation] = useState<FineLocation | null>(null);
    const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
    const [filterType, setFilterType] = useState<string>('all');
    const [fineLocations, setFineLocations] = useState<FineLocation[]>([]);
    const [heatmapData, setHeatmapData] = useState<FineHeatmapData | null>(null);
    const [loadingFineData, setLoadingFineData] = useState(false);
    const [showFineHeatmap, setShowFineHeatmap] = useState(false);

    useEffect(() => {
        const checkAuth = () => {
            const token = localStorage.getItem('token');
            const userData = localStorage.getItem('user');

            if (!token || !userData) {
                router.push(`/${locale}/login`);
                return;
            }

            try {
                const parsedUser = JSON.parse(userData);
                if (parsedUser.role !== 'police') {
                    router.push(`/${locale}/login`);
                    return;
                }
                setUser(parsedUser);

                // Fetch fine location data after auth is confirmed
                fetchFineLocationData(token);
            } catch (error) {
                router.push(`/${locale}/login`);
            } finally {
                setPageLoading(false);
            }
        };

        checkAuth();
    }, [router]);

    const fetchFineLocationData = async (token: string) => {
        if (!isAuthorizedForLocationAnalysis('police')) {
            return;
        }

        try {
            setLoadingFineData(true);
            const response = await fetch('/api/police/fines', {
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
        router.push(`/${locale}/login`);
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
        { name: 'Dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6'},
        { name: 'Add Fine', icon: 'M12 4v16m8-8H4', href: '/police/add-fine' },
        { name: 'My Records', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2', href: '/police/records' },
        //{ name: 'Fine Calculator', icon: 'M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z', href: '/police/calculator' },
        { name: 'Verify License', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z', href: '/police/verify' },
        { name: 'Locations', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z', href: '/police/locations', active: true  },
        { name: 'My Profile', icon: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z', href: '/police/profile' },
    ];

    const checkpoints: Checkpoint[] = [
        {
            id: 'CP001',
            name: 'Colombo Fort Checkpoint',
            location: 'Main Street Junction, Colombo 01',
            coordinates: { lat: 6.9344, lng: 79.8428 },
            status: 'active',
            officers: [
                { name: 'Sgt. Perera', badge: '#11234' },
                { name: 'Const. Silva', badge: '#11456' },
                { name: 'Const. Fernando', badge: '#11678' },
            ],
            startTime: '06:00',
            endTime: '18:00',
            violationsToday: 45,
            finesCollected: 157500,
            type: 'checkpoint',
        },
        {
            id: 'CP002',
            name: 'Galle Road Speed Check',
            location: 'Galle Road, near Bambalapitiya',
            coordinates: { lat: 6.8936, lng: 79.8566 },
            status: 'active',
            officers: [
                { name: 'Sgt. Jayawardena', badge: '#12234' },
                { name: 'Const. Bandara', badge: '#12456' },
            ],
            startTime: '00:00',
            endTime: '23:59',
            violationsToday: 78,
            finesCollected: 390000,
            type: 'speed-trap',
        },
        {
            id: 'CP003',
            name: 'Kandy Road Patrol',
            location: 'Kandy Road, Kadawatha',
            coordinates: { lat: 6.9908, lng: 79.9531 },
            status: 'active',
            officers: [
                { name: 'Insp. Wijesinghe', badge: '#10123' },
                { name: 'Sgt. Karunaratne', badge: '#11789' },
            ],
            startTime: '06:00',
            endTime: '22:00',
            violationsToday: 32,
            finesCollected: 96000,
            type: 'patrol',
        },
        {
            id: 'CP004',
            name: 'Negombo Junction',
            location: 'Negombo Road, Wattala',
            coordinates: { lat: 6.9883, lng: 79.8906 },
            status: 'scheduled',
            officers: [
                { name: 'Const. Mendis', badge: '#13234' },
                { name: 'Const. Rajapaksa', badge: '#13456' },
            ],
            startTime: '14:00',
            endTime: '22:00',
            violationsToday: 0,
            finesCollected: 0,
            type: 'checkpoint',
        },
        {
            id: 'CP005',
            name: 'A2 Highway Monitor',
            location: 'Southern Expressway, Kottawa Exit',
            coordinates: { lat: 6.8407, lng: 79.9654 },
            status: 'active',
            officers: [
                { name: 'Sgt. Dissanayake', badge: '#14234' },
                { name: 'Const. Gamage', badge: '#14456' },
                { name: 'Const. Ranasinghe', badge: '#14678' },
                { name: 'Const. Herath', badge: '#14890' },
            ],
            startTime: '00:00',
            endTime: '23:59',
            violationsToday: 124,
            finesCollected: 620000,
            type: 'speed-trap',
        },
        {
            id: 'CP006',
            name: 'Town Hall Area',
            location: 'Viharamahadevi Park, Colombo 07',
            coordinates: { lat: 6.9147, lng: 79.8627 },
            status: 'inactive',
            officers: [],
            startTime: '08:00',
            endTime: '16:00',
            violationsToday: 15,
            finesCollected: 45000,
            type: 'patrol',
        },
    ];

    const recentIncidents: Incident[] = [
        { id: 'INC001', type: 'Accident - Minor', location: 'Galle Road, Wellawatte', time: '10 mins ago', status: 'active', priority: 'high' },
        { id: 'INC002', type: 'Traffic Congestion', location: 'Baseline Road, Borella', time: '25 mins ago', status: 'active', priority: 'medium' },
        { id: 'INC003', type: 'Illegal Parking', location: 'Duplication Road, Kollupitiya', time: '45 mins ago', status: 'pending', priority: 'low' },
        { id: 'INC004', type: 'Drunk Driver Reported', location: 'High Level Road, Nugegoda', time: '1 hour ago', status: 'resolved', priority: 'high' },
    ];

    const getTypeIcon = (type: string) => {
        switch (type) {
            case 'checkpoint':
                return '🚧';
            case 'patrol':
                return '🚔';
            case 'speed-trap':
                return '📸';
            case 'accident':
                return '⚠️';
            default:
                return '📍';
        }
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'active':
                return 'bg-green-100 text-green-700';
            case 'inactive':
                return 'bg-gray-100 text-gray-700';
            case 'scheduled':
                return 'bg-blue-100 text-blue-700';
            default:
                return 'bg-gray-100 text-gray-700';
        }
    };

    const getPriorityColor = (priority: string) => {
        switch (priority) {
            case 'high':
                return 'bg-red-100 text-red-700 border-red-200';
            case 'medium':
                return 'bg-amber-100 text-amber-700 border-amber-200';
            case 'low':
                return 'bg-green-100 text-green-700 border-green-200';
            default:
                return 'bg-gray-100 text-gray-700 border-gray-200';
        }
    };

    const filteredCheckpoints = filterType === 'all'
        ? checkpoints
        : checkpoints.filter(cp => cp.type === filterType);

    const activeCheckpoints = checkpoints.filter(cp => cp.status === 'active').length;
    const totalOfficers = checkpoints.reduce((acc, cp) => acc + cp.officers.length, 0);
    const totalViolations = checkpoints.reduce((acc, cp) => acc + cp.violationsToday, 0);
    const totalFines = checkpoints.reduce((acc, cp) => acc + cp.finesCollected, 0);

    // Fine location statistics
    const highDensityLocations = fineLocations.filter(l => l.density === 'high').length;
    const mediumDensityLocations = fineLocations.filter(l => l.density === 'medium').length;

    return (
        <div className="min-h-screen bg-blue-50/50">
             {/* Sidebar */}
            <aside className={`fixed inset-y-0 left-0 w-72 bg-gradient-to-b from-blue-950 to-blue-900 transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 transition-transform duration-300 z-50 shadow-2xl`}>
                <div className="flex flex-col h-full">
                    {/* Logo */}
                    <div className="p-6 border-b border-white/10">
                        <Link href={`/${locale}`} className="flex items-center space-x-3 group">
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
                                <h1 className="text-xl font-bold text-blue-950">Patrol Locations</h1>
                                <p className="text-sm text-blue-800/60">Monitor checkpoints and patrol areas</p>
                            </div>
                        </div>

                        <div className="flex items-center space-x-3">
                            {/* View Toggle */}
                            <div className="bg-blue-50 rounded-xl p-1 hidden sm:flex">
                                <button
                                    onClick={() => setViewMode('map')}
                                    className={`px-3 py-2 rounded-lg font-medium transition-all flex items-center space-x-2 ${viewMode === 'map' ? 'bg-white text-blue-950 shadow-sm' : 'text-blue-800/60'
                                        }`}
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
                                    </svg>
                                    <span>Map</span>
                                </button>
                                <button
                                    onClick={() => setViewMode('list')}
                                    className={`px-3 py-2 rounded-lg font-medium transition-all flex items-center space-x-2 ${viewMode === 'list' ? 'bg-white text-blue-950 shadow-sm' : 'text-blue-800/60'
                                        }`}
                                >
                                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
                                    </svg>
                                    <span>List</span>
                                </button>
                            </div>

                            <button className="flex items-center space-x-2 px-4 py-2 bg-blue-950 text-white rounded-xl font-semibold hover:bg-blue-900 transition-colors">
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                                <span className="hidden sm:inline">Add Location</span>
                            </button>
                        </div>
                    </div>
                </header>

                <div className="p-4 sm:p-6 lg:p-8">
                    {/* Stats Row */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
                        <div className="bg-white rounded-2xl shadow-sm p-4">
                            <div className="flex items-center justify-between mb-2">
                                <div className="w-10 h-10 bg-green-100 rounded-xl flex items-center justify-center">
                                    <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                                    </svg>
                                </div>
                                <span className="text-xs text-green-600 font-medium px-2 py-1 bg-green-50 rounded-full">Active</span>
                            </div>
                            <h3 className="text-2xl font-black text-blue-950">{activeCheckpoints}</h3>
                            <p className="text-blue-800/60 text-sm">Active Checkpoints</p>
                        </div>

                        <div className="bg-white rounded-2xl shadow-sm p-4">
                            <div className="flex items-center justify-between mb-2">
                                <div className="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center">
                                    <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                                    </svg>
                                </div>
                                <span className="text-xs text-blue-600 font-medium px-2 py-1 bg-blue-50 rounded-full">On Duty</span>
                            </div>
                            <h3 className="text-2xl font-black text-blue-950">{totalOfficers}</h3>
                            <p className="text-blue-800/60 text-sm">Officers Deployed</p>
                        </div>

                        <div className="bg-white rounded-2xl shadow-sm p-4">
                            <div className="flex items-center justify-between mb-2">
                                <div className="w-10 h-10 bg-amber-100 rounded-xl flex items-center justify-center">
                                    <svg className="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                    </svg>
                                </div>
                                <span className="text-xs text-amber-600 font-medium px-2 py-1 bg-amber-50 rounded-full">Today</span>
                            </div>
                            <h3 className="text-2xl font-black text-blue-950">{totalViolations}</h3>
                            <p className="text-blue-800/60 text-sm">Violations Recorded</p>
                        </div>

                        <div className="bg-white rounded-2xl shadow-sm p-4">
                            <div className="flex items-center justify-between mb-2">
                                <div className="w-10 h-10 bg-purple-100 rounded-xl flex items-center justify-center">
                                    <svg className="w-5 h-5 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                    </svg>
                                </div>
                                <span className="text-xs text-purple-600 font-medium px-2 py-1 bg-purple-50 rounded-full">Today</span>
                            </div>
                            <h3 className="text-2xl font-black text-blue-950">Rs. {(totalFines / 1000).toFixed(0)}K</h3>
                            <p className="text-blue-800/60 text-sm">Fines Collected</p>
                        </div>

                        {/* Fine Density Stats */}
                        {fineLocations.length > 0 && (
                            <div className="bg-white rounded-2xl shadow-sm p-4">
                                <div className="flex items-center justify-between mb-2">
                                    <div className="w-10 h-10 bg-red-100 rounded-xl flex items-center justify-center">
                                        <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                                        </svg>
                                    </div>
                                    <span className="text-xs text-red-600 font-medium px-2 py-1 bg-red-50 rounded-full">Heatmap</span>
                                </div>
                                <h3 className="text-2xl font-black text-blue-950">{highDensityLocations}</h3>
                                <p className="text-blue-800/60 text-sm">High Density Areas</p>
                            </div>
                        )}
                    </div>

                    <div className="grid lg:grid-cols-3 gap-6">
                        {/* Map / List View */}
                        <div className="lg:col-span-2">
                            {/* Filter Bar */}
                            <div className="bg-white rounded-2xl shadow-sm p-4 mb-4">
                                <div className="flex items-center justify-between flex-wrap gap-4">
                                    <div className="flex items-center space-x-2">
                                        <span className="text-sm text-blue-800/60">Filter by:</span>
                                        <div className="flex space-x-2">
                                            {['all', 'checkpoint', 'patrol', 'speed-trap'].map((type) => (
                                                <button
                                                    key={type}
                                                    onClick={() => setFilterType(type)}
                                                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${filterType === type
                                                        ? 'bg-blue-950 text-white'
                                                        : 'bg-blue-50 text-blue-800/70 hover:bg-blue-100'
                                                        }`}
                                                >
                                                    {type === 'all' ? 'All' : type === 'speed-trap' ? '📸 Speed' : type === 'checkpoint' ? '🚧 Checkpoint' : '🚔 Patrol'}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="text-sm text-blue-800/60">
                                        Showing {filteredCheckpoints.length} of {checkpoints.length} locations
                                    </div>
                                </div>
                            </div>

                            {viewMode === 'map' ? (
                                /* Map View */
                                <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                                    {/* Heatmap Toggle */}
                                    <div className="p-4 border-b border-blue-100 flex items-center justify-between">
                                        <div>
                                            <h3 className="font-bold text-blue-950">Map View</h3>
                                            <p className="text-sm text-blue-800/60">
                                                {showFineHeatmap
                                                    ? `Fine Density Heatmap (${fineLocations.length} locations)`
                                                    : 'Checkpoint Locations'}
                                            </p>
                                        </div>
                                        <button
                                            onClick={() => setShowFineHeatmap(!showFineHeatmap)}
                                            className={`px-4 py-2 rounded-lg font-medium transition-all ${showFineHeatmap
                                                ? 'bg-red-100 text-red-700'
                                                : 'bg-blue-100 text-blue-700'
                                                }`}
                                        >
                                            {showFineHeatmap ? '📊 Heatmap' : '📍 Checkpoints'}
                                        </button>
                                    </div>

                                    <div className="aspect-[16/10]">
                                        <LocationMap
                                            markers={
                                                showFineHeatmap
                                                    ? fineLocations.map((location) => ({
                                                        id: location.id,
                                                        lat: location.latitude,
                                                        lng: location.longitude,
                                                        title: location.address,
                                                        type: 'incident' as const,
                                                        color: getDensityColor(location.density),
                                                        radius: location.density === 'high' ? 800 : location.density === 'medium' ? 500 : 300,
                                                        onClick: () => setSelectedFineLocation(location),
                                                    }))
                                                    : filteredCheckpoints.map((cp) => ({
                                                        id: cp.id,
                                                        lat: cp.coordinates.lat,
                                                        lng: cp.coordinates.lng,
                                                        title: cp.name,
                                                        type: (cp.type as 'checkpoint' | 'patrol' | 'speed-trap') || 'checkpoint',
                                                        onClick: () => setSelectedLocation(cp),
                                                    }))
                                            }
                                            selectedMarker={
                                                showFineHeatmap
                                                    ? (selectedFineLocation ? {
                                                        id: selectedFineLocation.id,
                                                        lat: selectedFineLocation.latitude,
                                                        lng: selectedFineLocation.longitude,
                                                        title: selectedFineLocation.address,
                                                        type: 'incident' as const,
                                                    } : undefined)
                                                    : (selectedLocation ? {
                                                        id: selectedLocation.id,
                                                        lat: selectedLocation.coordinates.lat,
                                                        lng: selectedLocation.coordinates.lng,
                                                        title: selectedLocation.name,
                                                        type: (selectedLocation.type as 'checkpoint' | 'patrol' | 'speed-trap') || 'checkpoint',
                                                    } : undefined)
                                            }
                                            heatmapMode={showFineHeatmap}
                                            onMarkerClick={(marker) => {
                                                if (showFineHeatmap) {
                                                    // Fine location clicked
                                                    const selectedFine = fineLocations.find(loc => loc.id === marker.id);
                                                    if (selectedFine) {
                                                        setSelectedFineLocation(selectedFine);
                                                    }
                                                } else {
                                                    // Checkpoint clicked
                                                    const selectedCheckpoint = filteredCheckpoints.find(cp => cp.id === marker.id);
                                                    if (selectedCheckpoint) {
                                                        setSelectedLocation(selectedCheckpoint);
                                                    }
                                                }
                                            }}
                                            zoom={12}
                                            center={[6.9271, 79.8612]}
                                        />
                                    </div>

                                    {/* Map Legend */}
                                    <div className="p-4 border-t border-blue-100">
                                        <div className="flex items-center justify-between flex-wrap gap-4">
                                            <div className="flex items-center space-x-4 text-sm flex-wrap">
                                                {showFineHeatmap ? (
                                                    <>
                                                        <div className="flex items-center space-x-2">
                                                            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: getDensityColor('high') }}></span>
                                                            <span className="text-blue-800/60">High Density</span>
                                                        </div>
                                                        <div className="flex items-center space-x-2">
                                                            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: getDensityColor('medium') }}></span>
                                                            <span className="text-blue-800/60">Medium Density</span>
                                                        </div>
                                                        <div className="flex items-center space-x-2">
                                                            <span className="w-3 h-3 rounded-full" style={{ backgroundColor: getDensityColor('low') }}></span>
                                                            <span className="text-blue-800/60">Low Density</span>
                                                        </div>
                                                    </>
                                                ) : (
                                                    <>
                                                        <div className="flex items-center space-x-2">
                                                            <span className="w-3 h-3 bg-green-500 rounded-full"></span>
                                                            <span className="text-blue-800/60">Active</span>
                                                        </div>
                                                        <div className="flex items-center space-x-2">
                                                            <span className="w-3 h-3 bg-blue-500 rounded-full"></span>
                                                            <span className="text-blue-800/60">Scheduled</span>
                                                        </div>
                                                        <div className="flex items-center space-x-2">
                                                            <span className="w-3 h-3 bg-gray-400 rounded-full"></span>
                                                            <span className="text-blue-800/60">Inactive</span>
                                                        </div>
                                                    </>
                                                )}
                                            </div>
                                            <button className="text-blue-600 font-medium text-sm hover:text-blue-800 transition-colors">
                                                Open Full Map →
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            ) : (
                                /* List View */
                                <div className="space-y-4">
                                    {filteredCheckpoints.map((cp) => (
                                        <div
                                            key={cp.id}
                                            onClick={() => setSelectedLocation(cp)}
                                            className={`bg-white rounded-2xl shadow-sm p-4 cursor-pointer transition-all hover:shadow-md ${selectedLocation?.id === cp.id ? 'ring-2 ring-blue-500' : ''
                                                }`}
                                        >
                                            <div className="flex items-start justify-between">
                                                <div className="flex items-start space-x-4">
                                                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${cp.status === 'active' ? 'bg-green-100' : cp.status === 'scheduled' ? 'bg-blue-100' : 'bg-gray-100'
                                                        }`}>
                                                        <span className="text-2xl">{getTypeIcon(cp.type)}</span>
                                                    </div>
                                                    <div>
                                                        <div className="flex items-center space-x-2">
                                                            <h3 className="font-bold text-blue-950">{cp.name}</h3>
                                                            <span className={`text-xs px-2 py-0.5 rounded-full capitalize ${getStatusColor(cp.status)}`}>
                                                                {cp.status}
                                                            </span>
                                                        </div>
                                                        <p className="text-sm text-blue-800/60 mt-1">{cp.location}</p>
                                                        <div className="flex items-center space-x-4 mt-2 text-sm">
                                                            <span className="flex items-center space-x-1 text-blue-800/60">
                                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                                                                </svg>
                                                                <span>{cp.startTime} - {cp.endTime}</span>
                                                            </span>
                                                            <span className="flex items-center space-x-1 text-blue-800/60">
                                                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                                                                </svg>
                                                                <span>{cp.officers.length} officers</span>
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                                <div className="text-right">
                                                    <p className="text-2xl font-black text-blue-950">{cp.violationsToday}</p>
                                                    <p className="text-xs text-blue-800/60">violations today</p>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Right Sidebar */}
                        <div className="space-y-6">
                            {/* Fine Location Details */}
                            {selectedFineLocation && showFineHeatmap ? (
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
                                                <button className="text-xs text-blue-600 hover:text-blue-800">Copy</button>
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
                            ) : selectedLocation ? (
                                <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                                    <div className="p-4 bg-blue-950 text-white">
                                        <div className="flex items-center justify-between">
                                            <div className="flex items-center space-x-3">
                                                <span className="text-2xl">{getTypeIcon(selectedLocation.type)}</span>
                                                <div>
                                                    <h3 className="font-bold">{selectedLocation.name}</h3>
                                                    <p className="text-blue-200/60 text-sm">{selectedLocation.id}</p>
                                                </div>
                                            </div>
                                            <button
                                                onClick={() => setSelectedLocation(null)}
                                                className="p-2 hover:bg-white/10 rounded-lg transition-colors"
                                            >
                                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                                                </svg>
                                            </button>
                                        </div>
                                    </div>

                                    <div className="p-4 space-y-4">
                                        <div>
                                            <p className="text-sm text-blue-800/60 mb-1">Location</p>
                                            <p className="font-medium text-blue-950">{selectedLocation.location}</p>
                                        </div>

                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="p-3 bg-blue-50 rounded-xl">
                                                <p className="text-xs text-blue-800/60">Start Time</p>
                                                <p className="font-bold text-blue-950">{selectedLocation.startTime}</p>
                                            </div>
                                            <div className="p-3 bg-blue-50 rounded-xl">
                                                <p className="text-xs text-blue-800/60">End Time</p>
                                                <p className="font-bold text-blue-950">{selectedLocation.endTime}</p>
                                            </div>
                                        </div>

                                        <div>
                                            <p className="text-sm text-blue-800/60 mb-2">Officers on Duty ({selectedLocation.officers.length})</p>
                                            <div className="space-y-2">
                                                {selectedLocation.officers.map((officer, index) => (
                                                    <div key={index} className="flex items-center justify-between p-2 bg-blue-50 rounded-lg">
                                                        <div className="flex items-center space-x-2">
                                                            <div className="w-8 h-8 bg-blue-200 rounded-full flex items-center justify-center">
                                                                <span className="text-blue-800 font-bold text-xs">{officer.name.split(' ').map(n => n[0]).join('')}</span>
                                                            </div>
                                                            <span className="font-medium text-blue-950 text-sm">{officer.name}</span>
                                                        </div>
                                                        <span className="text-xs text-blue-800/60">{officer.badge}</span>
                                                    </div>
                                                ))}
                                                {selectedLocation.officers.length === 0 && (
                                                    <p className="text-sm text-blue-800/40 text-center py-4">No officers assigned</p>
                                                )}
                                            </div>
                                        </div>

                                        <div className="border-t border-blue-100 pt-4">
                                            <div className="grid grid-cols-2 gap-4">
                                                <div className="text-center p-3 bg-amber-50 rounded-xl">
                                                    <p className="text-2xl font-black text-amber-700">{selectedLocation.violationsToday}</p>
                                                    <p className="text-xs text-amber-600">Violations</p>
                                                </div>
                                                <div className="text-center p-3 bg-green-50 rounded-xl">
                                                    <p className="text-2xl font-black text-green-700">Rs.{(selectedLocation.finesCollected / 1000).toFixed(0)}K</p>
                                                    <p className="text-xs text-green-600">Collected</p>
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex space-x-2">
                                            <button className="flex-1 py-2 bg-blue-950 text-white rounded-xl font-semibold hover:bg-blue-900 transition-colors text-sm">
                                                Navigate
                                            </button>
                                            <button className="flex-1 py-2 border-2 border-blue-950 text-blue-950 rounded-xl font-semibold hover:bg-blue-50 transition-colors text-sm">
                                                Edit
                                            </button>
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
                                    <p className="text-blue-800/40 text-sm mt-1">Click on a marker or list item to view details</p>
                                </div>
                            )}

                            {/* Recent Incidents */}
                            <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                                <div className="p-4 bg-red-50 border-b border-red-100 flex items-center justify-between">
                                    <div className="flex items-center space-x-2">
                                        <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
                                        <h4 className="font-bold text-red-900">Live Incidents</h4>
                                    </div>
                                    <span className="text-xs text-red-600 font-medium">
                                        {recentIncidents.filter(i => i.status === 'active').length} active
                                    </span>
                                </div>
                                <div className="divide-y divide-blue-50">
                                    {recentIncidents.map((incident) => (
                                        <div key={incident.id} className="p-4 hover:bg-blue-50/50 transition-colors cursor-pointer">
                                            <div className="flex items-start justify-between mb-2">
                                                <span className={`text-xs px-2 py-0.5 rounded-full border ${getPriorityColor(incident.priority)}`}>
                                                    {incident.priority.toUpperCase()}
                                                </span>
                                                <span className="text-xs text-blue-800/60">{incident.time}</span>
                                            </div>
                                            <h5 className="font-semibold text-blue-950 text-sm">{incident.type}</h5>
                                            <p className="text-xs text-blue-800/60 mt-1">{incident.location}</p>
                                            <div className="flex items-center justify-between mt-2">
                                                <span className={`text-xs capitalize ${incident.status === 'active' ? 'text-red-600' : incident.status === 'resolved' ? 'text-green-600' : 'text-amber-600'
                                                    }`}>
                                                    ● {incident.status}
                                                </span>
                                                <button className="text-xs text-blue-600 font-medium hover:text-blue-800">
                                                    View →
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                                <div className="p-4 border-t border-blue-100">
                                    <button className="w-full py-2 text-blue-600 font-semibold hover:bg-blue-50 rounded-xl transition-colors text-sm">
                                        View All Incidents
                                    </button>
                                </div>
                            </div>

                            {/* Quick Actions */}
                            <div className="bg-white rounded-2xl shadow-sm p-4">
                                <h4 className="font-bold text-blue-950 mb-4">Quick Actions</h4>
                                <div className="grid grid-cols-2 gap-3">
                                    <button className="p-4 bg-blue-50 rounded-xl hover:bg-blue-100 transition-colors text-center">
                                        <div className="w-10 h-10 bg-blue-200 rounded-lg flex items-center justify-center mx-auto mb-2">
                                            <svg className="w-5 h-5 text-blue-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                            </svg>
                                        </div>
                                        <span className="text-sm font-medium text-blue-950">New Checkpoint</span>
                                    </button>
                                    <button className="p-4 bg-red-50 rounded-xl hover:bg-red-100 transition-colors text-center">
                                        <div className="w-10 h-10 bg-red-200 rounded-lg flex items-center justify-center mx-auto mb-2">
                                            <svg className="w-5 h-5 text-red-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                            </svg>
                                        </div>
                                        <span className="text-sm font-medium text-blue-950">Report Incident</span>
                                    </button>
                                    <button className="p-4 bg-amber-50 rounded-xl hover:bg-amber-100 transition-colors text-center">
                                        <div className="w-10 h-10 bg-amber-200 rounded-lg flex items-center justify-center mx-auto mb-2">
                                            <svg className="w-5 h-5 text-amber-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                                            </svg>
                                        </div>
                                        <span className="text-sm font-medium text-blue-950">Request Backup</span>
                                    </button>
                                    <button className="p-4 bg-green-50 rounded-xl hover:bg-green-100 transition-colors text-center">
                                        <div className="w-10 h-10 bg-green-200 rounded-lg flex items-center justify-center mx-auto mb-2">
                                            <svg className="w-5 h-5 text-green-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                                            </svg>
                                        </div>
                                        <span className="text-sm font-medium text-blue-950">End Shift</span>
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}