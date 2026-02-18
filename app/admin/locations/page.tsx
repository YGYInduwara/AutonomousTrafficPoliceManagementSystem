'use client';
export const dynamic = 'force-dynamic';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import { default as dynamicImport } from 'next/dynamic';

const LocationMap = dynamicImport(() => import('@/components/LocationMap'), {
  ssr: false,
});

export default function LocationsPage() {
  const router = useRouter();
  const [fines, setFines] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFine, setSelectedFine] = useState<any>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      router.push('/login');
      return;
    }

    const user = localStorage.getItem('user');
    if (user) {
      const userData = JSON.parse(user);
      if (userData.role !== 'admin') {
        router.push('/');
        return;
      }
    }

    fetchFines();
  }, []);

  const fetchFines = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('/api/fines', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      setFines(response.data.fines);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getFinesWithLocation = () => {
    return fines.filter((f) => f.latitude && f.longitude);
  };

  

  const getLocationMarkers = () => {
    return getFinesWithLocation().map((fine) => ({
      id: fine._id || fine.id || '',
      lat: fine.latitude,
      lng: fine.longitude,
      title: fine.vehicle_number || 'Violation',
      type: 'incident' as const,
      color: '#ef4444',
    }));
  };

  return (
    <>
      <Header />
      <main className="min-h-screen bg-gray-100 py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold text-blue-900 mb-6">
            Violation Locations Map
          </h1>

          {loading ? (
            <div className="bg-white rounded-lg shadow-lg p-8 text-center">
              <p className="text-gray-500">Loading map...</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              {/* Map */}
              <div className="lg:col-span-3">
                <div className="bg-white rounded-lg shadow-lg overflow-hidden h-96 lg:h-96">
                  <LocationMap markers={getLocationMarkers()} />
                </div>
              </div>

              {/* Sidebar with Violations List */}
              <div className="lg:col-span-1">
                <div className="bg-white rounded-lg shadow-lg p-6 h-96 overflow-y-auto">
                  <h2 className="text-xl font-bold text-blue-900 mb-4">
                    Violations ({getFinesWithLocation().length})
                  </h2>

                  <div className="space-y-2">
                    {getFinesWithLocation().map((fine, idx) => (
                      <div
                        key={idx}
                        onClick={() => setSelectedFine(fine)}
                        className={`p-3 rounded-lg cursor-pointer transition ${
                          selectedFine?.id === fine.id
                            ? 'bg-blue-900 text-white'
                            : 'bg-gray-50 hover:bg-gray-100 text-gray-800'
                        }`}
                      >
                        <p className="font-semibold text-sm">
                          {fine.vehicle_number}
                        </p>
                        <p className="text-xs opacity-75">
                          {fine.violation}
                        </p>
                        <p className="text-xs mt-1 font-mono opacity-75">
                          {fine.nic}
                        </p>
                      </div>
                    ))}
                  </div>

                  {getFinesWithLocation().length === 0 && (
                    <p className="text-gray-500 text-sm">
                      No violations with location data
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Detail Modal */}
          {selectedFine && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
              <div className="bg-white rounded-lg p-8 max-w-md w-full">
                <h2 className="text-2xl font-bold text-blue-900 mb-4">
                  Violation Details
                </h2>

                <div className="space-y-3 mb-6">
                  <div>
                    <p className="text-sm text-gray-600">Vehicle</p>
                    <p className="font-semibold text-blue-900">
                      {selectedFine.vehicle_number}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">NIC</p>
                    <p className="font-mono text-sm text-blue-900">{selectedFine.nic}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Violation</p>
                    <p className="text-sm text-blue-900">{selectedFine.violation}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Fine Amount</p>
                    <p className="font-bold text-lg text-red-600">
                      LKR {parseFloat(selectedFine.fine_amount).toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Status</p>
                    <span className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${
                      selectedFine.status === 'paid'
                        ? 'bg-green-100 text-green-800'
                        : selectedFine.status === 'issued'
                        ? 'bg-blue-100 text-blue-800'
                        : 'bg-yellow-100 text-yellow-800'
                    }`}>
                      {selectedFine.status}
                    </span>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Location</p>
                    <p className="text-sm font-mono text-blue-900">
                      {selectedFine.latitude}, {selectedFine.longitude}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Date</p>
                    <p className="text-sm text-blue-900">
                      {new Date(selectedFine.recorded_at).toLocaleString()}
                    </p>
                  </div>
                </div>

                <button
                  onClick={() => setSelectedFine(null)}
                  className="w-full bg-blue-900 hover:bg-blue-800 text-white font-semibold py-2 rounded-lg transition"
                >
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
      </main>
      <Footer />
    </>
  );
}
