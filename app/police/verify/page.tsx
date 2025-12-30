'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface LicenseData {
  licenseNumber: string;
  nic: string;
  fullName: string;
  dateOfBirth: string;
  address: string;
  bloodGroup: string;
  issueDate: string;
  expiryDate: string;
  vehicleClasses: { class: string; description: string; issueDate: string }[];
  status: 'valid' | 'expired' | 'suspended' | 'revoked';
  restrictions: string[];
  photo: string;
  points: number;
  maxPoints: number;
  violations: { date: string; type: string; fine: number; status: string }[];
}

export default function VerifyLicensePage() {
   const router = useRouter();
   const [sidebarOpen, setSidebarOpen] = useState(false);
   const [user, setUser] = useState<any>(null);
   const [pageLoading, setPageLoading] = useState(true);
   const [searchQuery, setSearchQuery] = useState('');
   const [searchType, setSearchType] = useState<'license' | 'nic'>('license');
   const [isSearching, setIsSearching] = useState(false);
   const [searchResult, setSearchResult] = useState<LicenseData | null>(null);
   const [notFound, setNotFound] = useState(false);
   const [recentSearches, setRecentSearches] = useState<string[]>([
     'B1234567',
     'B7654321',
     'B9876543',
   ]);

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
           <p className="text-blue-950 font-semibold">Loading verify license...</p>
         </div>
       </div>
     );
   }

  const menuItems = [
    { name: 'Dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6', href: '/police' },
    { name: 'Add Fine', icon: 'M12 4v16m8-8H4', href: '/police/add-fine' },
    { name: 'My Records', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2', href: '/police/records' },
    { name: 'Fine Calculator', icon: 'M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z', href: '/police/calculator' },
    { name: 'Verify License', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z', href: '/police/verify', active: true },
    { name: 'Locations', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z', href: '/police/locations' },
  ];

  // Mock license data
  const mockLicenseData: LicenseData = {
    licenseNumber: 'B1234567',
    nic: '199012345678',
    fullName: 'Kamal Perera',
    dateOfBirth: '1990-05-15',
    address: '123, Main Street, Colombo 07',
    bloodGroup: 'O+',
    issueDate: '2020-03-15',
    expiryDate: '2028-03-14',
    vehicleClasses: [
      { class: 'A1', description: 'Motorcycle up to 100cc', issueDate: '2015-06-20' },
      { class: 'A', description: 'Motorcycle above 100cc', issueDate: '2016-08-10' },
      { class: 'B', description: 'Light Motor Vehicle', issueDate: '2018-03-15' },
      { class: 'B1', description: 'Motor Tricycle', issueDate: '2020-03-15' },
    ],
    status: 'valid',
    restrictions: ['Corrective Lenses Required'],
    photo: '/api/placeholder/150/180',
    points: 4,
    maxPoints: 12,
    violations: [
      { date: '2024-01-15', type: 'Speeding (20-30 km/h over)', fine: 5000, status: 'paid' },
      { date: '2023-08-22', type: 'Using Mobile Phone', fine: 3000, status: 'paid' },
      { date: '2023-03-10', type: 'Illegal Parking', fine: 1500, status: 'paid' },
    ],
  };

  const suspendedLicenseData: LicenseData = {
    ...mockLicenseData,
    licenseNumber: 'B7654321',
    fullName: 'Nimal Fernando',
    status: 'suspended',
    points: 12,
    violations: [
      { date: '2024-02-01', type: 'Drunk Driving', fine: 25000, status: 'court' },
      { date: '2024-01-15', type: 'Reckless Driving', fine: 15000, status: 'unpaid' },
      { date: '2023-12-20', type: 'Speeding (30+ km/h over)', fine: 10000, status: 'paid' },
    ],
  };

  const handleSearch = () => {
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    setNotFound(false);
    setSearchResult(null);

    // Simulate API call
    setTimeout(() => {
      if (searchQuery.toUpperCase() === 'B1234567' || searchQuery === '199012345678') {
        setSearchResult(mockLicenseData);
        if (!recentSearches.includes(searchQuery.toUpperCase())) {
          setRecentSearches(prev => [searchQuery.toUpperCase(), ...prev.slice(0, 4)]);
        }
      } else if (searchQuery.toUpperCase() === 'B7654321') {
        setSearchResult(suspendedLicenseData);
        if (!recentSearches.includes(searchQuery.toUpperCase())) {
          setRecentSearches(prev => [searchQuery.toUpperCase(), ...prev.slice(0, 4)]);
        }
      } else {
        setNotFound(true);
      }
      setIsSearching(false);
    }, 1500);
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'valid':
        return 'bg-green-100 text-green-700 border-green-200';
      case 'expired':
        return 'bg-amber-100 text-amber-700 border-amber-200';
      case 'suspended':
        return 'bg-red-100 text-red-700 border-red-200';
      case 'revoked':
        return 'bg-gray-100 text-gray-700 border-gray-200';
      default:
        return 'bg-blue-100 text-blue-700 border-blue-200';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'valid':
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        );
      case 'expired':
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        );
      case 'suspended':
      case 'revoked':
        return (
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
          </svg>
        );
      default:
        return null;
    }
  };

  const calculateAge = (dob: string) => {
    const birthDate = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const monthDiff = today.getMonth() - birthDate.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    return age;
  };

  const getDaysUntilExpiry = (expiryDate: string) => {
    const expiry = new Date(expiryDate);
    const today = new Date();
    const diffTime = expiry.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    return diffDays;
  };

  return (
    <div className="min-h-screen bg-blue-50/50">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 w-72 bg-blue-950 transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 transition-transform duration-300 z-50`}>
        <div className="flex flex-col h-full">
          <div className="p-6 border-b border-white/10">
            <Link href="/" className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center">
                <span className="text-blue-950 font-black text-lg">A</span>
              </div>
              <div>
                <span className="text-white font-bold text-xl block">ATPMS</span>
                <span className="text-blue-200/60 text-xs">Police Portal</span>
              </div>
            </Link>
          </div>

          <div className="p-6 border-b border-white/10">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 bg-blue-800 rounded-full flex items-center justify-center">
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

          <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
            {menuItems.map((item, index) => (
              <Link
                key={index}
                href={item.href || '#'}
                className={`flex items-center space-x-3 px-4 py-3 rounded-xl transition-all ${
                  item.active
                    ? 'bg-white text-blue-950'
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

          <div className="p-4 border-t border-white/10">
            <div className="bg-white/10 rounded-xl p-4 mb-4">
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
                <h1 className="text-xl font-bold text-blue-950">Verify License</h1>
                <p className="text-sm text-blue-800/60">Check driving license validity and status</p>
              </div>
            </div>

            <button className="flex items-center space-x-2 px-4 py-2 bg-blue-950 text-white rounded-xl font-semibold hover:bg-blue-900 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v1m6 11h2m-6 0h-2v4m0-11v3m0 0h.01M12 12h4.01M16 20h4M4 12h4m12 0h.01M5 8h2a1 1 0 001-1V5a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1zm12 0h2a1 1 0 001-1V5a1 1 0 00-1-1h-2a1 1 0 00-1 1v2a1 1 0 001 1zM5 20h2a1 1 0 001-1v-2a1 1 0 00-1-1H5a1 1 0 00-1 1v2a1 1 0 001 1z" />
              </svg>
              <span>Scan QR</span>
            </button>
          </div>
        </header>

        <div className="p-4 sm:p-6 lg:p-8">
          {/* Search Section */}
          <div className="bg-white rounded-2xl shadow-sm p-6 mb-6">
            <div className="max-w-3xl mx-auto">
              <div className="text-center mb-6">
                <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center mx-auto mb-4">
                  <svg className="w-8 h-8 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                  </svg>
                </div>
                <h2 className="text-xl font-bold text-blue-950 mb-2">License Verification</h2>
                <p className="text-blue-800/60">Enter license number or NIC to verify driver details</p>
              </div>

              {/* Search Type Toggle */}
              <div className="flex justify-center mb-4">
                <div className="bg-blue-50 rounded-xl p-1 inline-flex">
                  <button
                    onClick={() => setSearchType('license')}
                    className={`px-4 py-2 rounded-lg font-medium transition-all ${
                      searchType === 'license'
                        ? 'bg-white text-blue-950 shadow-sm'
                        : 'text-blue-800/60 hover:text-blue-950'
                    }`}
                  >
                    License Number
                  </button>
                  <button
                    onClick={() => setSearchType('nic')}
                    className={`px-4 py-2 rounded-lg font-medium transition-all ${
                      searchType === 'nic'
                        ? 'bg-white text-blue-950 shadow-sm'
                        : 'text-blue-800/60 hover:text-blue-950'
                    }`}
                  >
                    NIC Number
                  </button>
                </div>
              </div>

              {/* Search Input */}
              <div className="flex space-x-3">
                <div className="flex-1 relative">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
                    placeholder={searchType === 'license' ? 'Enter license number (e.g., B1234567)' : 'Enter NIC number (e.g., 199012345678)'}
                    className="w-full px-4 py-4 pl-12 border-2 border-blue-100 rounded-xl focus:outline-none focus:border-blue-500 text-blue-950 font-medium"
                  />
                  <svg className="w-5 h-5 text-blue-400 absolute left-4 top-1/2 -translate-y-1/2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                </div>
                <button
                  onClick={handleSearch}
                  disabled={isSearching || !searchQuery.trim()}
                  className="px-8 bg-blue-950 text-white rounded-xl font-bold hover:bg-blue-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
                >
                  {isSearching ? (
                    <>
                      <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      <span>Searching...</span>
                    </>
                  ) : (
                    <>
                      <span>Verify</span>
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </>
                  )}
                </button>
              </div>

              {/* Recent Searches */}
              {recentSearches.length > 0 && !searchResult && !notFound && (
                <div className="mt-4">
                  <p className="text-sm text-blue-800/60 mb-2">Recent searches:</p>
                  <div className="flex flex-wrap gap-2">
                    {recentSearches.map((search, index) => (
                      <button
                        key={index}
                        onClick={() => {
                          setSearchQuery(search);
                          setSearchType('license');
                        }}
                        className="px-3 py-1.5 bg-blue-50 text-blue-700 rounded-lg text-sm font-medium hover:bg-blue-100 transition-colors"
                      >
                        {search}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Demo Hint */}
              <div className="mt-4 p-3 bg-amber-50 rounded-xl border border-amber-100">
                <p className="text-sm text-amber-700">
                  <span className="font-semibold">Demo:</span> Try searching for <button onClick={() => setSearchQuery('B1234567')} className="font-bold underline">B1234567</button> (valid) or <button onClick={() => setSearchQuery('B7654321')} className="font-bold underline">B7654321</button> (suspended)
                </p>
              </div>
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
              <h3 className="text-xl font-bold text-blue-950 mb-2">License Not Found</h3>
              <p className="text-blue-800/60 mb-4">No records found for "{searchQuery}". Please check the number and try again.</p>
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
                      <span className="font-bold text-lg capitalize">License {searchResult.status}</span>
                      {searchResult.status === 'suspended' && (
                        <p className="text-sm">This license is currently suspended due to violations</p>
                      )}
                    </div>
                  </div>
                  <button
                    onClick={() => setSearchResult(null)}
                    className="p-2 hover:bg-black/5 rounded-lg transition-colors"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>

              <div className="grid lg:grid-cols-3 gap-6">
                {/* License Card */}
                <div className="lg:col-span-2">
                  <div className="bg-gradient-to-br from-blue-900 to-blue-950 rounded-2xl p-6 text-white">
                    <div className="flex justify-between items-start mb-6">
                      <div>
                        <p className="text-blue-200/60 text-sm">Democratic Socialist Republic of Sri Lanka</p>
                        <h3 className="text-xl font-bold">Driving License</h3>
                      </div>
                      <div className="w-12 h-12 bg-white/10 rounded-xl flex items-center justify-center">
                        <span className="text-2xl">🇱🇰</span>
                      </div>
                    </div>

                    <div className="flex space-x-6">
                      <div className="w-28 h-36 bg-white/20 rounded-xl flex items-center justify-center">
                        <svg className="w-16 h-16 text-white/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                        </svg>
                      </div>
                      <div className="flex-1 space-y-3">
                        <div>
                          <p className="text-blue-200/60 text-xs">Full Name</p>
                          <p className="font-bold text-lg">{searchResult.fullName}</p>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <p className="text-blue-200/60 text-xs">License No.</p>
                            <p className="font-semibold">{searchResult.licenseNumber}</p>
                          </div>
                          <div>
                            <p className="text-blue-200/60 text-xs">NIC</p>
                            <p className="font-semibold">{searchResult.nic}</p>
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <p className="text-blue-200/60 text-xs">Date of Birth</p>
                            <p className="font-semibold">{new Date(searchResult.dateOfBirth).toLocaleDateString()} ({calculateAge(searchResult.dateOfBirth)} yrs)</p>
                          </div>
                          <div>
                            <p className="text-blue-200/60 text-xs">Blood Group</p>
                            <p className="font-semibold">{searchResult.bloodGroup}</p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="mt-6 pt-4 border-t border-white/10">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-blue-200/60 text-xs">Issue Date</p>
                          <p className="font-semibold">{new Date(searchResult.issueDate).toLocaleDateString()}</p>
                        </div>
                        <div>
                          <p className="text-blue-200/60 text-xs">Expiry Date</p>
                          <p className={`font-semibold ${getDaysUntilExpiry(searchResult.expiryDate) < 90 ? 'text-amber-400' : ''}`}>
                            {new Date(searchResult.expiryDate).toLocaleDateString()}
                            {getDaysUntilExpiry(searchResult.expiryDate) < 90 && getDaysUntilExpiry(searchResult.expiryDate) > 0 && (
                              <span className="text-xs ml-2">({getDaysUntilExpiry(searchResult.expiryDate)} days left)</span>
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Penalty Points */}
                <div className="bg-white rounded-2xl shadow-sm p-6">
                  <h4 className="font-bold text-blue-950 mb-4">Penalty Points</h4>
                  <div className="relative pt-1">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-2xl font-black text-blue-950">{searchResult.points}</span>
                      <span className="text-sm text-blue-800/60">/ {searchResult.maxPoints} max</span>
                    </div>
                    <div className="w-full bg-blue-100 rounded-full h-4">
                      <div
                        className={`h-4 rounded-full transition-all ${
                          searchResult.points >= 10 ? 'bg-red-500' : searchResult.points >= 6 ? 'bg-amber-500' : 'bg-green-500'
                        }`}
                        style={{ width: `${(searchResult.points / searchResult.maxPoints) * 100}%` }}
                      ></div>
                    </div>
                    <p className={`text-sm mt-2 ${
                      searchResult.points >= 10 ? 'text-red-600' : searchResult.points >= 6 ? 'text-amber-600' : 'text-green-600'
                    }`}>
                      {searchResult.points >= 10
                        ? '⚠️ License at risk of suspension'
                        : searchResult.points >= 6
                        ? '⚠️ Moderate violations'
                        : '✓ Good standing'}
                    </p>
                  </div>

                  {searchResult.restrictions.length > 0 && (
                    <div className="mt-6 pt-4 border-t border-blue-100">
                      <h5 className="font-semibold text-blue-950 mb-2">Restrictions</h5>
                      {searchResult.restrictions.map((restriction, index) => (
                        <div key={index} className="flex items-center space-x-2 text-sm text-blue-800/70">
                          <span className="w-2 h-2 bg-amber-400 rounded-full"></span>
                          <span>{restriction}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Vehicle Classes */}
              <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                <div className="p-4 bg-blue-50 border-b border-blue-100">
                  <h4 className="font-bold text-blue-950">Authorized Vehicle Classes</h4>
                </div>
                <div className="p-4">
                  <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {searchResult.vehicleClasses.map((vc, index) => (
                      <div key={index} className="p-4 bg-blue-50 rounded-xl">
                        <div className="flex items-center space-x-3 mb-2">
                          <div className="w-10 h-10 bg-blue-950 text-white rounded-lg flex items-center justify-center font-bold">
                            {vc.class}
                          </div>
                          <div>
                            <p className="font-semibold text-blue-950 text-sm">{vc.description}</p>
                          </div>
                        </div>
                        <p className="text-xs text-blue-800/60">Since {new Date(vc.issueDate).toLocaleDateString()}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Violation History */}
              <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
                <div className="p-4 bg-blue-50 border-b border-blue-100 flex items-center justify-between">
                  <h4 className="font-bold text-blue-950">Violation History</h4>
                  <span className="text-sm text-blue-800/60">{searchResult.violations.length} records</span>
                </div>
                <div className="divide-y divide-blue-50">
                  {searchResult.violations.map((violation, index) => (
                    <div key={index} className="p-4 flex items-center justify-between">
                      <div className="flex items-center space-x-4">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                          violation.status === 'paid' ? 'bg-green-100' : violation.status === 'unpaid' ? 'bg-red-100' : 'bg-amber-100'
                        }`}>
                          {violation.status === 'paid' ? (
                            <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                            </svg>
                          ) : violation.status === 'unpaid' ? (
                            <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          ) : (
                            <svg className="w-5 h-5 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
                            </svg>
                          )}
                        </div>
                        <div>
                          <p className="font-semibold text-blue-950">{violation.type}</p>
                          <p className="text-sm text-blue-800/60">{new Date(violation.date).toLocaleDateString()}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-blue-950">Rs. {violation.fine.toLocaleString()}</p>
                        <span className={`text-xs px-2 py-0.5 rounded-full ${
                          violation.status === 'paid' ? 'bg-green-100 text-green-700' : violation.status === 'unpaid' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-700'
                        }`}>
                          {violation.status.charAt(0).toUpperCase() + violation.status.slice(1)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap gap-4">
                <Link
                  href={{
                    pathname: '/police/add-fine',
                    query: {
                      licenseNumber: searchResult.licenseNumber,
                      name: searchResult.fullName,
                      nic: searchResult.nic,
                    },
                  }}
                  className="flex-1 sm:flex-none px-6 py-3 bg-blue-950 text-white rounded-xl font-bold hover:bg-blue-900 transition-colors flex items-center justify-center space-x-2"
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                  </svg>
                  <span>Issue New Fine</span>
                </Link>
                <button className="flex-1 sm:flex-none px-6 py-3 bg-white border-2 border-blue-950 text-blue-950 rounded-xl font-bold hover:bg-blue-50 transition-colors flex items-center justify-center space-x-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                  </svg>
                  <span>Print Report</span>
                </button>
                <button className="flex-1 sm:flex-none px-6 py-3 bg-white border-2 border-blue-200 text-blue-800 rounded-xl font-bold hover:bg-blue-50 transition-colors flex items-center justify-center space-x-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
                  </svg>
                  <span>Share</span>
                </button>
              </div>
            </div>
          )}

          {/* Stats Section - Show when no search result */}
          {!searchResult && !notFound && (
            <div className="grid md:grid-cols-3 gap-6">
              <div className="bg-white rounded-2xl shadow-sm p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
                    <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <span className="text-xs text-green-600 font-medium px-2 py-1 bg-green-50 rounded-full">Today</span>
                </div>
                <h3 className="text-3xl font-black text-blue-950">48</h3>
                <p className="text-blue-800/60">Licenses Verified</p>
              </div>

              <div className="bg-white rounded-2xl shadow-sm p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-red-100 rounded-xl flex items-center justify-center">
                    <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                    </svg>
                  </div>
                  <span className="text-xs text-red-600 font-medium px-2 py-1 bg-red-50 rounded-full">Today</span>
                </div>
                <h3 className="text-3xl font-black text-blue-950">7</h3>
                <p className="text-blue-800/60">Suspended/Revoked Found</p>
              </div>

              <div className="bg-white rounded-2xl shadow-sm p-6">
                <div className="flex items-center justify-between mb-4">
                  <div className="w-12 h-12 bg-amber-100 rounded-xl flex items-center justify-center">
                    <svg className="w-6 h-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <span className="text-xs text-amber-600 font-medium px-2 py-1 bg-amber-50 rounded-full">Today</span>
                </div>
                <h3 className="text-3xl font-black text-blue-950">12</h3>
                <p className="text-blue-800/60">Expired Licenses Found</p>
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}