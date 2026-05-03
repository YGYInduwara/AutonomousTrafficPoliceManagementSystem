'use client';
export const dynamic = 'force-dynamic';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import AdminSidebar from '@/components/AdminSidebar';

interface LicenseAccess {
  id: string;
  nic: string;
  name: string;
  license_number: string;
  license_class: string;
  expiry_date: string;
  status: 'active' | 'expired' | 'suspended' | 'revoked';
  access_level: string;
  last_accessed: string;
  access_count: number;
}

export default function LicenseAccessPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [licenses, setLicenses] = useState<LicenseAccess[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLicense, setSelectedLicense] = useState<LicenseAccess | null>(null);
  const [filterStatus, setFilterStatus] = useState('all');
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

    fetchLicenses();
  }, []);

  const fetchLicenses = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('/api/licenses', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      setLicenses(response.data.licenses || []);
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-100 text-green-800 border-green-200';
      case 'expired':
        return 'bg-red-100 text-red-800 border-red-200';
      case 'suspended':
        return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'revoked':
        return 'bg-purple-100 text-purple-800 border-purple-200';
      default:
        return 'bg-gray-100 text-gray-800 border-gray-200';
    }
  };

  const getStatusBadgeColor = (status: string) => {
    switch (status) {
      case 'active':
        return 'bg-green-500';
      case 'expired':
        return 'bg-red-500';
      case 'suspended':
        return 'bg-yellow-500';
      case 'revoked':
        return 'bg-purple-500';
      default:
        return 'bg-gray-500';
    }
  };

  const filteredLicenses = licenses.filter((license) => {
    const matchesStatus = filterStatus === 'all' || license.status === filterStatus;
    const matchesSearch =
      license.nic.toLowerCase().includes(searchTerm.toLowerCase()) ||
      license.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      license.license_number.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  const activeCount = licenses.filter((l) => l.status === 'active').length;
  const expiredCount = licenses.filter((l) => l.status === 'expired').length;
  const suspendedCount = licenses.filter((l) => l.status === 'suspended').length;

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
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <div>
                <h1 className="text-4xl font-black text-blue-950">License Access Control</h1>
                <p className="text-blue-600 mt-1">Manage and monitor driver license access permissions</p>
              </div>
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
            <div className="bg-white rounded-2xl p-6 shadow-lg border-l-4 border-green-500">
              <div className="text-sm font-semibold text-blue-600 uppercase tracking-wide">Active Licenses</div>
              <div className="text-3xl font-black text-blue-950 mt-2">{activeCount}</div>
            </div>
            <div className="bg-white rounded-2xl p-6 shadow-lg border-l-4 border-red-500">
              <div className="text-sm font-semibold text-blue-600 uppercase tracking-wide">Expired</div>
              <div className="text-3xl font-black text-blue-950 mt-2">{expiredCount}</div>
            </div>
            <div className="bg-white rounded-2xl p-6 shadow-lg border-l-4 border-yellow-500">
              <div className="text-sm font-semibold text-blue-600 uppercase tracking-wide">Suspended</div>
              <div className="text-3xl font-black text-blue-950 mt-2">{suspendedCount}</div>
            </div>
            <div className="bg-white rounded-2xl p-6 shadow-lg border-l-4 border-blue-950">
              <div className="text-sm font-semibold text-blue-600 uppercase tracking-wide">Total Records</div>
              <div className="text-3xl font-black text-blue-950 mt-2">{licenses.length}</div>
            </div>
          </div>

          {/* Main Content Card */}
          <div className="bg-white rounded-3xl shadow-xl p-8">
            {/* Search and Filters */}
            <div className="mb-8 space-y-4">
              <div className="relative">
                <svg className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                <input
                  type="text"
                  placeholder="Search by NIC, Name, or License Number..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-12 pr-4 py-3 border-2 border-blue-100 rounded-xl focus:border-blue-950 focus:outline-none transition"
                />
              </div>

              <div className="flex gap-2 flex-wrap">
                {['all', 'active', 'expired', 'suspended', 'revoked'].map((status) => (
                  <button
                    key={status}
                    onClick={() => setFilterStatus(status)}
                    className={`px-4 py-2 rounded-lg font-semibold transition ${
                      filterStatus === status
                        ? 'bg-blue-950 text-white shadow-lg'
                        : 'bg-blue-100 text-blue-950 hover:bg-blue-200'
                    }`}
                  >
                    {status.charAt(0).toUpperCase() + status.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="text-center py-16">
                <div className="inline-block">
                  <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-950 rounded-full animate-spin"></div>
                  <p className="text-blue-600 mt-4 font-semibold">Loading license data...</p>
                </div>
              </div>
            ) : filteredLicenses.length === 0 ? (
              <div className="text-center py-16">
                <svg className="w-16 h-16 text-blue-200 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
                <p className="text-blue-600 text-lg font-semibold">No license records found</p>
              </div>
            ) : (
              <>
                {/* Desktop View */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b-2 border-blue-100">
                        <th className="px-4 py-4 text-left text-sm font-bold text-blue-950 uppercase tracking-wider">NIC</th>
                        <th className="px-4 py-4 text-left text-sm font-bold text-blue-950 uppercase tracking-wider">Name</th>
                        <th className="px-4 py-4 text-left text-sm font-bold text-blue-950 uppercase tracking-wider">License Number</th>
                        <th className="px-4 py-4 text-left text-sm font-bold text-blue-950 uppercase tracking-wider">Class</th>
                        <th className="px-4 py-4 text-left text-sm font-bold text-blue-950 uppercase tracking-wider">Expiry Date</th>
                        <th className="px-4 py-4 text-left text-sm font-bold text-blue-950 uppercase tracking-wider">Status</th>
                        <th className="px-4 py-4 text-center text-sm font-bold text-blue-950 uppercase tracking-wider">Access Count</th>
                        <th className="px-4 py-4 text-center text-sm font-bold text-blue-950 uppercase tracking-wider">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredLicenses.map((license, idx) => (
                        <tr key={idx} className="border-b border-blue-50 hover:bg-blue-50/50 transition">
                          <td className="px-4 py-4 font-mono text-sm text-blue-950">{license.nic}</td>
                          <td className="px-4 py-4 font-semibold text-blue-950">{license.name}</td>
                          <td className="px-4 py-4 text-sm text-blue-800">{license.license_number}</td>
                          <td className="px-4 py-4 text-sm text-blue-800 font-medium">{license.license_class}</td>
                          <td className="px-4 py-4 text-sm text-blue-800">
                            {new Date(license.expiry_date).toLocaleDateString()}
                          </td>
                          <td className="px-4 py-4">
                            <span className={`inline-flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-bold border ${getStatusColor(license.status)}`}>
                              <span className={`w-2 h-2 rounded-full ${getStatusBadgeColor(license.status)}`}></span>
                              <span>{license.status}</span>
                            </span>
                          </td>
                          <td className="px-4 py-4 text-center text-sm font-semibold text-blue-950">{license.access_count}</td>
                          <td className="px-4 py-4 text-center">
                            <button
                              onClick={() => setSelectedLicense(license)}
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
                  {filteredLicenses.map((license, idx) => (
                    <div
                      key={idx}
                      onClick={() => setSelectedLicense(license)}
                      className="bg-blue-50 rounded-2xl p-4 border-2 border-blue-100 cursor-pointer hover:shadow-lg transition transform hover:scale-105"
                    >
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <p className="font-bold text-blue-950">{license.name}</p>
                          <p className="text-xs font-mono text-blue-700">{license.nic}</p>
                        </div>
                        <span className={`inline-flex items-center space-x-1 px-2 py-1 rounded-full text-xs font-bold border ${getStatusColor(license.status)}`}>
                          <span className={`w-2 h-2 rounded-full ${getStatusBadgeColor(license.status)}`}></span>
                          <span>{license.status}</span>
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-sm">
                        <div>
                          <p className="text-blue-700/70 text-xs">License</p>
                          <p className="font-semibold text-blue-950">{license.license_number}</p>
                        </div>
                        <div>
                          <p className="text-blue-700/70 text-xs">Expiry</p>
                          <p className="font-semibold text-blue-950">{new Date(license.expiry_date).toLocaleDateString()}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        {/* Detail Modal */}
        {selectedLicense && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-3xl p-8 max-w-md w-full shadow-2xl">
              <div className="flex items-center space-x-3 mb-6">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-950 to-blue-900 rounded-2xl flex items-center justify-center">
                  <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                  </svg>
                </div>
                <h2 className="text-2xl font-black text-blue-950">License Details</h2>
              </div>

              <div className="space-y-4 mb-6">
                <div className="bg-blue-50 rounded-xl p-4">
                  <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">Full Name</p>
                  <p className="text-xl font-bold text-blue-950 mt-1">{selectedLicense.name}</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-blue-50 rounded-xl p-4">
                    <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">NIC</p>
                    <p className="font-mono text-sm font-bold text-blue-950 mt-1">{selectedLicense.nic}</p>
                  </div>
                  <div className="bg-blue-50 rounded-xl p-4">
                    <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">License No</p>
                    <p className="font-mono text-sm font-bold text-blue-950 mt-1">{selectedLicense.license_number}</p>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-blue-50 rounded-xl p-4">
                    <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">License Class</p>
                    <p className="font-bold text-blue-950 mt-1">{selectedLicense.license_class}</p>
                  </div>
                  <div className="bg-blue-50 rounded-xl p-4">
                    <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">Status</p>
                    <span className={`inline-flex items-center space-x-1 mt-1 px-3 py-1 rounded-lg text-xs font-bold border ${getStatusColor(selectedLicense.status)}`}>
                      <span className={`w-2 h-2 rounded-full ${getStatusBadgeColor(selectedLicense.status)}`}></span>
                      <span>{selectedLicense.status}</span>
                    </span>
                  </div>
                </div>

                <div className="bg-blue-50 rounded-xl p-4">
                  <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">Expiry Date</p>
                  <p className="text-lg font-bold text-blue-950 mt-1">{new Date(selectedLicense.expiry_date).toLocaleDateString()}</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="bg-blue-50 rounded-xl p-4">
                    <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">Access Count</p>
                    <p className="text-2xl font-black text-blue-950 mt-1">{selectedLicense.access_count}</p>
                  </div>
                  <div className="bg-blue-50 rounded-xl p-4">
                    <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">Last Accessed</p>
                    <p className="text-sm font-semibold text-blue-950 mt-1">
                      {new Date(selectedLicense.last_accessed).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                <div className="bg-blue-50 rounded-xl p-4">
                  <p className="text-xs font-bold text-blue-600 uppercase tracking-wider">Access Level</p>
                  <p className="font-semibold text-blue-950 mt-1">{selectedLicense.access_level}</p>
                </div>
              </div>

              <button
                onClick={() => setSelectedLicense(null)}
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
