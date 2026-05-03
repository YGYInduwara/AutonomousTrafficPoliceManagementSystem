'use client';
export const dynamic = 'force-dynamic';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import dynamicImport from 'next/dynamic';
import AdminSidebar from '@/components/AdminSidebar';

const LocationMap = dynamicImport(() => import('@/components/LocationMap'), {
  ssr: false,
});

interface Violation {
  _id: string;
  nic: string;
  driver_name: string;
  phone: string;
  vehicle_number: string;
  violation_code?: string;
  violation_name?: string;
  fine_amount: number;
  officer_id?: string;
  status: string;
  recorded_at: string;
  location_address?: string;
  latitude?: string;
  longitude?: string;
  description?: string;
}

interface LocationMarker {
  id: string;
  lat: number;
  lng: number;
  title: string;
  type: 'checkpoint' | 'patrol' | 'speed-trap' | 'incident';
  color?: string;
}

export default function AdminLocationsPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [violations, setViolations] = useState<Violation[]>([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedViolation, setSelectedViolation] = useState<Violation | null>(null);
  const [filterStatus, setFilterStatus] = useState('all');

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
      fetchViolations(token);
    } catch (error) {
      router.push('/login');
    }
  };

  const fetchViolations = async (token: string) => {
    try {
      setLoading(true);
      const response = await fetch('/api/admin/fines', {
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        setViolations(data.fines || []);
      } else {
        console.error('Failed to fetch violations');
      }
    } catch (error) {
      console.error('Error fetching violations:', error);
    } finally {
      setLoading(false);
    }
  };

  const getViolationsWithLocation = () => {
    return violations.filter((v) => v.latitude && v.longitude);
  };

  const getFilteredViolations = () => {
    let filtered = getViolationsWithLocation();
    if (filterStatus !== 'all') {
      filtered = filtered.filter((v) => v.status === filterStatus);
    }
    return filtered;
  };

  const getMapMarkers = (): LocationMarker[] => {
    return getFilteredViolations().map((violation) => ({
      id: violation._id,
      lat: parseFloat(violation.latitude || '0'),
      lng: parseFloat(violation.longitude || '0'),
      title: `${violation.vehicle_number} - ${violation.violation_name || 'Violation'}`,
      type: 'incident' as const,
      color: getStatusColor(violation.status),
    }));
  };

  const getStatusColor = (status: string): string => {
    switch (status) {
      case 'paid':
        return '#10b981'; // green
      case 'issued':
        return '#3b82f6'; // blue
      case 'pending':
        return '#f59e0b'; // amber
      case 'appealed':
        return '#ef4444'; // red
      case 'cancelled':
        return '#6b7280'; // gray
      default:
        return '#3b82f6';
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
          <p className="text-blue-950 font-semibold">Loading map...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50">
      <AdminSidebar
        user={user}
        sidebarOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onLogout={handleLogout}
      />

      {/* Main Content */}
      <main className="flex-1 overflow-auto bg-gray-50 lg:ml-64">
        <div className="h-full flex flex-col">
          {/* Header */}
          <div className="bg-white shadow-sm border-b border-gray-200 p-4 md:p-8 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="lg:hidden p-2 rounded-lg bg-gray-100 hover:bg-gray-200"
              >
                <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <div>
                <h1 className="text-3xl md:text-4xl font-bold text-blue-950">Violation Locations Map</h1>
                <p className="text-gray-600 text-sm mt-1">View all traffic violations on the map</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition font-semibold whitespace-nowrap"
            >
              Logout
            </button>
          </div>

          {/* Content */}
          <div className="flex-1 overflow-hidden p-4 md:p-8">
            <div className="h-full grid grid-cols-1 lg:grid-cols-4 gap-6">
              {/* Map */}
              <div className="lg:col-span-3 bg-white rounded-lg shadow-lg overflow-hidden h-full">
                <LocationMap
                  markers={getMapMarkers()}
                  zoom={13}
                  center={[6.9271, 79.8612]}
                />
              </div>

              {/* Sidebar */}
              <div className="lg:col-span-1 bg-white rounded-lg shadow-lg overflow-hidden flex flex-col">
                {/* Filter */}
                <div className="p-4 border-b border-gray-200">
                  <label className="block text-sm font-semibold text-blue-950 mb-2">Filter by Status</label>
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-950 focus:border-transparent text-sm"
                  >
                    <option value="all">All Violations</option>
                    <option value="issued">Issued</option>
                    <option value="pending">Pending</option>
                    <option value="paid">Paid</option>
                    <option value="appealed">Appealed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>

                {/* Violations List */}
                <div className="flex-1 overflow-y-auto p-4">
                  <h2 className="text-lg font-bold text-blue-950 mb-4">
                    Violations ({getFilteredViolations().length})
                  </h2>

                  {getFilteredViolations().length === 0 ? (
                    <p className="text-gray-500 text-sm">No violations with location data</p>
                  ) : (
                    <div className="space-y-2">
                      {getFilteredViolations().map((violation) => (
                        <div
                          key={violation._id}
                          onClick={() => setSelectedViolation(violation)}
                          className={`p-3 rounded-lg cursor-pointer transition ${
                            selectedViolation?._id === violation._id
                              ? 'bg-blue-950 text-white'
                              : 'bg-gray-50 hover:bg-gray-100 text-gray-800'
                          }`}
                        >
                          <p className="font-semibold text-sm">{violation.vehicle_number}</p>
                          <p className="text-xs opacity-75">{violation.violation_name || 'Unknown'}</p>
                          <p className="text-xs mt-1 font-mono opacity-75">{violation.nic}</p>
                          <p className="text-xs mt-1">
                            <span className={`inline-block px-2 py-0.5 rounded text-xs font-semibold ${
                              violation.status === 'paid'
                                ? 'bg-green-100 text-green-800'
                                : violation.status === 'issued'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-yellow-100 text-yellow-800'
                            }`}>
                              {violation.status}
                            </span>
                          </p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Detail Modal */}
      {selectedViolation && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg p-8 max-w-md w-full max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-2xl font-bold text-blue-950">Violation Details</h2>
              <button
                onClick={() => setSelectedViolation(null)}
                className="text-gray-500 hover:text-gray-700 text-2xl"
              >
                ×
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <p className="text-sm text-gray-600 font-semibold">Vehicle Number</p>
                <p className="font-semibold text-blue-950 mt-1">{selectedViolation.vehicle_number}</p>
              </div>

              <div>
                <p className="text-sm text-gray-600 font-semibold">Driver NIC</p>
                <p className="font-mono text-sm text-blue-950 mt-1">{selectedViolation.nic}</p>
              </div>

              <div>
                <p className="text-sm text-gray-600 font-semibold">Driver Name</p>
                <p className="text-sm text-blue-950 mt-1">{selectedViolation.driver_name}</p>
              </div>

              <div>
                <p className="text-sm text-gray-600 font-semibold">Driver Phone</p>
                <p className="text-sm text-blue-950 mt-1">{selectedViolation.phone}</p>
              </div>

              <div>
                <p className="text-sm text-gray-600 font-semibold">Violation</p>
                <p className="text-sm text-blue-950 mt-1">{selectedViolation.violation_name || 'N/A'}</p>
              </div>

              <div>
                <p className="text-sm text-gray-600 font-semibold">Violation Code</p>
                <p className="text-sm text-blue-950 mt-1">{selectedViolation.violation_code || 'N/A'}</p>
              </div>

              <div>
                <p className="text-sm text-gray-600 font-semibold">Fine Amount</p>
                <p className="font-bold text-lg text-green-600 mt-1">Rs. {selectedViolation.fine_amount.toLocaleString()}</p>
              </div>

              <div>
                <p className="text-sm text-gray-600 font-semibold">Status</p>
                <div className="mt-1">
                  <span
                    className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${
                      selectedViolation.status === 'paid'
                        ? 'bg-green-100 text-green-800'
                        : selectedViolation.status === 'issued'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-yellow-100 text-yellow-800'
                    }`}
                  >
                    {selectedViolation.status.charAt(0).toUpperCase() + selectedViolation.status.slice(1)}
                  </span>
                </div>
              </div>

              <div>
                <p className="text-sm text-gray-600 font-semibold">Location</p>
                <p className="text-sm text-blue-950 mt-1">{selectedViolation.location_address || 'N/A'}</p>
              </div>

              <div>
                <p className="text-sm text-gray-600 font-semibold">Coordinates</p>
                <p className="text-sm font-mono text-blue-950 mt-1">
                  {selectedViolation.latitude}, {selectedViolation.longitude}
                </p>
              </div>

              <div>
                <p className="text-sm text-gray-600 font-semibold">Date & Time</p>
                <p className="text-sm text-blue-950 mt-1">
                  {new Date(selectedViolation.recorded_at).toLocaleString()}
                </p>
              </div>

              {selectedViolation.description && (
                <div>
                  <p className="text-sm text-gray-600 font-semibold">Description</p>
                  <p className="text-sm text-blue-950 mt-1">{selectedViolation.description}</p>
                </div>
              )}
            </div>

            <button
              onClick={() => setSelectedViolation(null)}
              className="w-full mt-6 bg-blue-950 hover:bg-blue-800 text-white font-semibold py-2 rounded-lg transition"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
