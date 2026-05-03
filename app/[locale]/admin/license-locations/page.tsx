'use client';
export const dynamic = 'force-dynamic';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { default as dynamicImport } from 'next/dynamic';
import AdminSidebar from '@/components/AdminSidebar';

const LocationMap = dynamicImport(() => import('@/components/LocationMap'), {
  ssr: false,
});

interface LicenseLocation {
  id: string;
  nic: string;
  name: string;
  license_number: string;
  latitude: number;
  longitude: number;
  location_address: string;
  check_date: string;
  check_type: 'renewal' | 'verification' | 'suspension' | 'inspection';
  status: 'completed' | 'pending' | 'failed';
}

export default function LicenseLocationsPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [locations, setLocations] = useState<LicenseLocation[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLocation, setSelectedLocation] = useState<LicenseLocation | null>(null);
  const [filterType, setFilterType] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/login');
  };

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }

    const stored = localStorage.getItem('user');
    if (stored) {
      const userData = JSON.parse(stored);
      if (userData.role !== 'admin') {
        router.push('/');
        return;
      }
      setUser(userData);
    }

    fetchLocations();
  }, []);

  const fetchLocations = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('/api/license-locations', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      setLocations(response.data.locations || []);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getCheckTypeColor = (type: string) => {
    switch (type) {
      case 'renewal':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'verification':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'suspension':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'inspection':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getCheckTypeIcon = (type: string) => {
    switch (type) {
      case 'renewal':
        return (
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
        );
      case 'verification':
        return (
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
        );
      case 'suspension':
        return (
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        );
      case 'inspection':
        return (
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
        );
      default:
        return null;
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'completed':
        return 'bg-green-500';
      case 'pending':
        return 'bg-yellow-500';
      case 'failed':
        return 'bg-red-500';
      default:
        return 'bg-gray-500';
    }
  };

  const filteredLocations = locations.filter((location) => {
    const matchesType = filterType === 'all' || location.check_type === filterType;
    const matchesSearch =
      location.nic.toLowerCase().includes(searchTerm.toLowerCase()) ||
      location.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      location.location_address.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesType && matchesSearch;
  });

  const locationsWithCoords = filteredLocations.filter((l) => l.latitude && l.longitude);
  const renewalCount = locations.filter((l) => l.check_type === 'renewal').length;
  const verificationCount = locations.filter((l) => l.check_type === 'verification').length;
  const completedCount = locations.filter((l) => l.status === 'completed').length;

  // Convert locations to LocationMarker format for map
  const markers = locationsWithCoords.map((location) => ({
    id: location.id,
    lat: location.latitude,
    lng: location.longitude,
    title: location.name,
    type: (location.check_type === 'suspension' ? 'incident' : location.check_type === 'renewal' ? 'checkpoint' : 'patrol') as 'checkpoint' | 'patrol' | 'speed-trap' | 'incident',
    color: getStatusColor(location.status),
  }));

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-white flex">
      <AdminSidebar
        user={user}
        sidebarOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onLogout={handleLogout}
      />
      <main className="flex-1 lg:ml-64 py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Page Header */}
          <div className="mb-8">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-12 h-12 bg-gradient-to-br from-blue-950 to-blue-900 rounded-2xl flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
              </div>
              <div>
                <h1 className="text-4xl font-black text-blue-950">License Locations Map</h1>
                <p className="text-blue-600 mt-1">Track and monitor license check locations across the region</p>
              </div>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
            <div className="bg-white rounded-2xl p-6 shadow-lg border-l-4 border-blue-950">
              <div className="text-sm font-semibold text-blue-600 uppercase tracking-wide">Total Locations</div>
              <div className="text-3xl font-black text-blue-950 mt-2">{locations.length}</div>
            </div>
            <div className="bg-white rounded-2xl p-6 shadow-lg border-l-4 border-green-500">
              <div className="text-sm font-semibold text-blue-600 uppercase tracking-wide">Completed Checks</div>
              <div className="text-3xl font-black text-blue-950 mt-2">{completedCount}</div>
            </div>
            <div className="bg-white rounded-2xl p-6 shadow-lg border-l-4 border-blue-500">
              <div className="text-sm font-semibold text-blue-600 uppercase tracking-wide">Renewals</div>
              <div className="text-3xl font-black text-blue-950 mt-2">{renewalCount}</div>
            </div>
            <div className="bg-white rounded-2xl p-6 shadow-lg border-l-4 border-purple-500">
              <div className="text-sm font-semibold text-blue-600 uppercase tracking-wide">Verifications</div>
              <div className="text-3xl font-black text-blue-950 mt-2">{verificationCount}</div>
            </div>
          </div>

          {loading ? (
            <div className="bg-white rounded-3xl shadow-xl p-8 text-center">
              <div className="inline-block">
                <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-950 rounded-full animate-spin"></div>
                <p className="text-blue-600 mt-4 font-semibold">Loading map data...</p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              {/* Map Section */}
              <div className="lg:col-span-3">
                <div className="bg-white rounded-3xl shadow-xl overflow-hidden h-96 lg:h-[600px]">
                  {locationsWithCoords.length > 0 ? (
                    <LocationMap markers={markers} />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-blue-50">
                      <div className="text-center">
                        <svg className="w-16 h-16 text-blue-200 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        </svg>
                        <p className="text-blue-600 font-semibold">No location data available</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Sidebar */}
              <div className="lg:col-span-1">
                <div className="bg-white rounded-3xl shadow-xl p-6 h-96 lg:h-[600px] flex flex-col">
                  <h2 className="text-xl font-black text-blue-950 mb-2">
                    License Checks
                  </h2>
                  <p className="text-sm text-blue-600 mb-4">
                    ({locationsWithCoords.length})
                  </p>

                  {/* Filters */}
                  <div className="mb-4 space-y-2">
                    {['all', 'renewal', 'verification', 'suspension', 'inspection'].map((type) => (
                      <button
                        key={type}
                        onClick={() => setFilterType(type)}
                        className={`w-full text-left px-3 py-2 rounded-lg text-sm font-semibold transition ${
                          filterType === type
                            ? 'bg-blue-950 text-white'
                            : 'bg-blue-50 text-blue-950 hover:bg-blue-100'
                        }`}
                      >
                        {type.charAt(0).toUpperCase() + type.slice(1)}
                      </button>
                    ))}
                  </div>

                  {/* List */}
                  <div className="flex-1 overflow-y-auto space-y-2">
                    {locationsWithCoords.length === 0 ? (
                      <p className="text-blue-600 text-sm text-center py-4">No locations found</p>
                    ) : (
                      locationsWithCoords.map((location, idx) => (
                        <div
                          key={idx}
                          onClick={() => setSelectedLocation(location)}
                          className={`p-3 rounded-xl cursor-pointer transition transform hover:scale-105 ${
                            selectedLocation?.id === location.id
                              ? 'bg-blue-950 text-white shadow-lg'
                              : 'bg-blue-50 hover:bg-blue-100 text-blue-950'
                          }`}
                        >
                          <p className="font-bold text-sm">{location.name}</p>
                          <p className="text-xs opacity-75">{location.location_address}</p>
                          <div className="flex items-center space-x-2 mt-2">
                            <span className={`inline-flex items-center px-2 py-1 rounded-full text-xs font-bold border ${getCheckTypeColor(location.check_type)}`}>
                              {location.check_type}
                            </span>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Search Section */}
          <div className="mt-8 bg-white rounded-3xl shadow-xl p-8">
            <h2 className="text-2xl font-black text-blue-950 mb-6">All License Checks</h2>

            <div className="mb-6 space-y-4">
              <div className="relative">
                <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  placeholder="Search by name, NIC, or location..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 border-2 border-blue-100 rounded-xl focus:border-blue-950 focus:outline-none transition"
                />
              </div>
            </div>

            {loading ? (
              <div className="text-center py-12">
                <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-950 rounded-full animate-spin mx-auto"></div>
              </div>
            ) : filteredLocations.length === 0 ? (
              <div className="text-center py-12">
                <svg className="w-12 h-12 text-blue-200 mx-auto mb-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                </svg>
                <p className="text-blue-600 text-lg font-semibold">No license checks found</p>
              </div>
            ) : (
              <>
                {/* Desktop View */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b-2 border-blue-100">
                        <th className="px-4 py-4 text-left text-sm font-bold text-blue-950 uppercase tracking-wider">Name</th>
                        <th className="px-4 py-4 text-left text-sm font-bold text-blue-950 uppercase tracking-wider">NIC</th>
                        <th className="px-4 py-4 text-left text-sm font-bold text-blue-950 uppercase tracking-wider">Location</th>
                        <th className="px-4 py-4 text-left text-sm font-bold text-blue-950 uppercase tracking-wider">Check Type</th>
                        <th className="px-4 py-4 text-left text-sm font-bold text-blue-950 uppercase tracking-wider">Status</th>
                        <th className="px-4 py-4 text-left text-sm font-bold text-blue-950 uppercase tracking-wider">Date</th>
                        <th className="px-4 py-4 text-center text-sm font-bold text-blue-950 uppercase tracking-wider">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredLocations.map((location, idx) => (
                        <tr key={idx} className="border-b border-blue-50 hover:bg-blue-50/50 transition">
                          <td className="px-4 py-4 font-semibold text-blue-950">{location.name}</td>
                          <td className="px-4 py-4 font-mono text-sm text-blue-950">{location.nic}</td>
                          <td className="px-4 py-4 text-sm text-blue-800">{location.location_address}</td>
                          <td className="px-4 py-4">
                            <span className={`inline-flex items-center space-x-1 px-3 py-1 rounded-lg text-xs font-bold border ${getCheckTypeColor(location.check_type)}`}>
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                {getCheckTypeIcon(location.check_type)}
                              </svg>
                              <span>{location.check_type}</span>
                            </span>
                          </td>
                          <td className="px-4 py-4">
                            <div className="flex items-center space-x-2">
                              <span className={`w-2 h-2 rounded-full ${getStatusColor(location.status)}`}></span>
                              <span className="text-sm font-semibold text-blue-950 capitalize">{location.status}</span>
                            </div>
                          </td>
                          <td className="px-4 py-4 text-sm text-blue-800">
                            {new Date(location.check_date).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-4 text-center">
                            <button
                              onClick={() => setSelectedLocation(location)}
                              className="px-4 py-2 bg-blue-950 hover:bg-blue-900 text-white text-sm font-semibold rounded-lg transition"
                            >
                              View
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile View */}
                <div className="md:hidden space-y-3">
                  {filteredLocations.map((location, idx) => (
                    <div
                      key={idx}
                      onClick={() => setSelectedLocation(location)}
                      className="bg-blue-50 rounded-2xl p-4 border-2 border-blue-100 cursor-pointer hover:shadow-lg transition"
                    >
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <p className="font-bold text-blue-950">{location.name}</p>
                          <p className="text-xs font-mono text-blue-700">{location.nic}</p>
                        </div>
                        <div className="flex items-center space-x-1">
                          <span className={`w-3 h-3 rounded-full ${getStatusColor(location.status)}`}></span>
                          <span className="text-xs font-semibold text-blue-950 capitalize">{location.status}</span>
                        </div>
                      </div>
                      <p className="text-xs text-blue-700 mb-2">{location.location_address}</p>
                      <div className="flex justify-between items-center">
                        <span className={`inline-flex items-center space-x-1 px-2 py-1 rounded-lg text-xs font-bold border ${getCheckTypeColor(location.check_type)}`}>
                          <span>{location.check_type}</span>
                        </span>
                        <span className="text-xs text-blue-700">{new Date(location.check_date).toLocaleDateString()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Detail Modal */}
        {selectedLocation && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl">
              <div className="flex items-center space-x-3 mb-6">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-950 to-blue-900 rounded-2xl flex items-center justify-center">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                  </svg>
                </div>
                <h2 className="text-2xl font-black text-blue-950">Check Details</h2>
              </div>

              <div className="space-y-4 mb-6">
                <div className="bg-blue-50 rounded-xl p-4">
                  <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">Name</p>
                  <p className="text-xl font-bold text-blue-950 mt-1">{selectedLocation.name}</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-blue-50 rounded-xl p-4">
                    <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">NIC</p>
                    <p className="font-mono text-sm font-bold text-blue-950 mt-1">{selectedLocation.nic}</p>
                  </div>
                  <div className="bg-blue-50 rounded-xl p-4">
                    <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">License</p>
                    <p className="font-mono text-sm font-bold text-blue-950 mt-1">{selectedLocation.license_number}</p>
                  </div>
                </div>

                <div className="bg-blue-50 rounded-xl p-4">
                  <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">Location</p>
                  <p className="text-sm font-semibold text-blue-950 mt-1">{selectedLocation.location_address}</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-blue-50 rounded-xl p-4">
                    <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">Check Type</p>
                    <span className={`inline-flex items-center space-x-1 px-2 py-1 mt-1 rounded-lg text-xs font-bold border ${getCheckTypeColor(selectedLocation.check_type)}`}>
                      <span>{selectedLocation.check_type}</span>
                    </span>
                  </div>
                  <div className="bg-blue-50 rounded-xl p-4">
                    <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">Status</p>
                    <div className="flex items-center space-x-2 mt-1">
                      <span className={`w-3 h-3 rounded-full ${getStatusColor(selectedLocation.status)}`}></span>
                      <span className="text-sm font-bold text-blue-950 capitalize">{selectedLocation.status}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-blue-50 rounded-xl p-4">
                    <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">Coordinates</p>
                    <p className="font-mono text-xs font-semibold text-blue-950 mt-1">
                      {selectedLocation.latitude.toFixed(4)}, {selectedLocation.longitude.toFixed(4)}
                    </p>
                  </div>
                  <div className="bg-blue-50 rounded-xl p-4">
                    <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">Check Date</p>
                    <p className="text-sm font-semibold text-blue-950 mt-1">
                      {new Date(selectedLocation.check_date).toLocaleDateString()}
                    </p>
                  </div>
                </div>
              </div>

              <button
                onClick={() => setSelectedLocation(null)}
                className="w-full bg-gradient-to-r from-blue-950 to-blue-900 hover:from-blue-900 hover:to-blue-800 text-white font-bold py-3 rounded-xl transition transform hover:scale-105"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
