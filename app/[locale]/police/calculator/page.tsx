'use client';

import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import axios from 'axios';
import Link from 'next/link';

interface Fine {
  _id: string;
  nic: string;
  violation_name: string;
  violation_code?: string;
  fine_amount: number;
  status: 'issued' | 'pending' | 'paid' | 'appealed' | 'cancelled';
  recorded_at: string;
  vehicle_number: string;
  location_address?: string;
}

const statusColors: Record<string, string> = {
  issued: 'bg-blue-100 text-blue-800 border-blue-300',
  pending: 'bg-yellow-100 text-yellow-800 border-yellow-300',
  paid: 'bg-green-100 text-green-800 border-green-300',
  appealed: 'bg-purple-100 text-purple-800 border-purple-300',
  cancelled: 'bg-gray-100 text-gray-800 border-gray-300',
};

const statusIcons: Record<string, string> = {
  issued: 'ðŸ“‹',
  pending: 'â³',
  paid: 'âœ“',
  appealed: 'ðŸ”„',
  cancelled: 'âœ•',
};

export default function CalculatorPage() {
  const router = useRouter();
  const pathname = usePathname();
  const locale = pathname?.split('/')[1] || 'en';
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [nicInput, setNicInput] = useState('');
  const [fines, setFines] = useState<Fine[]>([]);
  const [loading, setLoading] = useState(false);
  const [pageLoading, setPageLoading] = useState(true);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      } catch (error) {
        router.push(`/${locale}/login`);
      } finally {
        setPageLoading(false);
      }
    };

    checkAuth();
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push(`/${locale}/login`);
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!nicInput.trim()) {
      setError('Please enter a NIC number');
      return;
    }

    setLoading(true);
    setError(null);
    setSearched(true);

    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(`/api/fines/search?nic=${nicInput}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      setFines(response.data.fines || []);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch fines');
      setFines([]);
    } finally {
      setLoading(false);
    }
  };

  const totalFines = fines.reduce((sum, fine) => sum + fine.fine_amount, 0);
  const paidFines = fines.filter((f) => f.status === 'paid');
  const pendingFines = fines.filter((f) => f.status === 'issued' || f.status === 'pending');
  const totalPaid = paidFines.reduce((sum, fine) => sum + fine.fine_amount, 0);
  const totalPending = pendingFines.reduce((sum, fine) => sum + fine.fine_amount, 0);

  const menuItems = [
        { name: 'Dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6', active: true },
        { name: 'Add Fine', icon: 'M12 4v16m8-8H4', href: '/police/add-fine' },
        { name: 'My Records', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2', href: '/police/records' },
        { name: 'Fine Calculator', icon: 'M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z', href: '/police/calculator' },
        { name: 'Verify License', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z', href: '/police/verify' },
        { name: 'Locations', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z', href: '/police/locations' },
        { name: 'My Profile', icon: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z', href: '/police/profile' },
    ];

  if (pageLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-blue-50/50">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-950 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-blue-950 font-semibold">Loading calculator...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-blue-50/50">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 w-72 bg-blue-950 transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 transition-transform duration-300 z-50`}>
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="p-6 border-b border-white/10">
            <Link href={`/${locale}`} className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center overflow-hidden"><img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" /></div>
              <div>
                <span className="text-white font-bold text-xl block">ATPMS</span>
                <span className="text-blue-200/60 text-xs">Police Portal</span>
              </div>
            </Link>
          </div>

          {/* Officer Info */}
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

          {/* Navigation */}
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

          {/* Shift Info */}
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

      {/* Mobile Sidebar Overlay */}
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
                <h1 className="text-xl font-bold text-blue-950">Fine Summary Calculator</h1>
                <p className="text-sm text-blue-800/60">Search and view driver fines</p>
              </div>
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="p-4 sm:p-6 lg:p-8">
          {/* Search Section */}
          <div className="bg-white rounded-2xl shadow-sm border border-blue-100 p-6 mb-8">
            <form onSubmit={handleSearch} className="flex gap-4">
              <div className="flex-1">
                <label className="block text-gray-700 font-semibold mb-2">
                  <span className="flex items-center">
                    <svg
                      className="w-5 h-5 text-blue-950 mr-2"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M10 6H5a2 2 0 00-2 2v10a2 2 0 002 2h5m0 0h5a2 2 0 002-2V8a2 2 0 00-2-2h-5m0 0V5a2 2 0 012-2h.217a2 2 0 011.97 2.25l-.375 2.25H19"
                      />
                    </svg>
                    Enter NIC Number
                  </span>
                </label>
                <input
                  type="text"
                  value={nicInput}
                  onChange={(e) => setNicInput(e.target.value.toUpperCase())}
                  placeholder="e.g., 123456789V"
                  className="w-full px-4 py-3 border-2 border-gray-300 rounded-lg focus:outline-none focus:border-blue-950 focus:ring-2 focus:ring-blue-100 text-lg"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="px-8 py-3 bg-blue-950 text-white rounded-lg font-semibold hover:bg-blue-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed self-end"
              >
                {loading ? 'Searching...' : 'Search'}
              </button>
            </form>
          </div>

          {/* Error Message */}
          {error && searched && (
            <div className="bg-red-50 border-2 border-red-300 text-red-800 px-6 py-4 rounded-xl mb-8 flex items-start gap-3">
              <svg className="w-6 h-6 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4v2m0 0H9m3 0h3m-6-11h6a2 2 0 012 2v14a2 2 0 01-2 2H9a2 2 0 01-2-2V7a2 2 0 012-2z"
                />
              </svg>
              <div>
                <p className="font-semibold">No Results Found</p>
                <p className="text-sm text-red-700">{error}</p>
              </div>
            </div>
          )}

          {/* Results Section */}
          {searched && !error && (
            <>
              {/* Summary Cards */}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
                <div className="bg-white rounded-xl border-2 border-blue-300 p-6 shadow-sm">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm text-gray-600 font-semibold">Total Fines</p>
                    <svg className="w-5 h-5 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                      />
                    </svg>
                  </div>
                  <p className="text-3xl font-bold text-blue-950">
                    {fines.length}
                  </p>
                  <p className="text-xs text-gray-500 mt-2">record(s) found</p>
                </div>

                <div className="bg-white rounded-xl border-2 border-red-300 p-6 shadow-sm">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm text-gray-600 font-semibold">Total Amount</p>
                    <svg className="w-5 h-5 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                  </div>
                  <p className="text-3xl font-bold text-red-600">
                    LKR {totalFines.toLocaleString()}
                  </p>
                  <p className="text-xs text-gray-500 mt-2">total outstanding</p>
                </div>

                <div className="bg-white rounded-xl border-2 border-orange-300 p-6 shadow-sm">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm text-gray-600 font-semibold">Pending</p>
                    <svg className="w-5 h-5 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                  </div>
                  <p className="text-3xl font-bold text-orange-600">
                    LKR {totalPending.toLocaleString()}
                  </p>
                  <p className="text-xs text-gray-500 mt-2">{pendingFines.length} pending fines</p>
                </div>

                <div className="bg-white rounded-xl border-2 border-green-300 p-6 shadow-sm">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm text-gray-600 font-semibold">Paid</p>
                    <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                  </div>
                  <p className="text-3xl font-bold text-green-600">
                    LKR {totalPaid.toLocaleString()}
                  </p>
                  <p className="text-xs text-gray-500 mt-2">{paidFines.length} paid fines</p>
                </div>
              </div>

              {/* Fines List */}
              {fines.length > 0 ? (
                <div className="bg-white rounded-2xl shadow-sm overflow-hidden border border-blue-100">
                  <div className="px-6 py-6 bg-gradient-to-r from-blue-950 to-blue-900">
                    <h2 className="text-xl font-bold text-white flex items-center space-x-2">
                      <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                        />
                      </svg>
                      <span>Fine Records ({fines.length})</span>
                    </h2>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="bg-gray-50 border-b border-gray-200">
                          <th className="px-6 py-4 text-left text-sm font-bold text-gray-900">Violation Code</th>
                          <th className="px-6 py-4 text-left text-sm font-bold text-gray-900">Violation</th>
                          <th className="px-6 py-4 text-left text-sm font-bold text-gray-900">Vehicle</th>
                          <th className="px-6 py-4 text-left text-sm font-bold text-gray-900">Amount</th>
                          <th className="px-6 py-4 text-left text-sm font-bold text-gray-900">Status</th>
                          <th className="px-6 py-4 text-left text-sm font-bold text-gray-900">Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {fines.map((fine, index) => (
                          <tr key={fine._id} className={index % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                            <td className="px-6 py-4 text-sm font-semibold text-gray-900">
                              <span className="bg-gray-100 px-3 py-1 rounded text-xs">
                                {fine.violation_code || 'N/A'}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-sm text-gray-700">
                              {fine.violation_name || 'Unknown Violation'}
                            </td>
                            <td className="px-6 py-4 text-sm font-semibold text-gray-900">
                              {fine.vehicle_number}
                            </td>
                            <td className="px-6 py-4 text-sm font-bold text-red-600">
                              LKR {fine.fine_amount.toLocaleString()}
                            </td>
                            <td className="px-6 py-4 text-sm">
                              <span
                                className={`inline-flex items-center gap-1 px-3 py-1 rounded-full border font-semibold text-xs ${
                                  statusColors[fine.status]
                                }`}
                              >
                                <span>{statusIcons[fine.status]}</span>
                                {fine.status.charAt(0).toUpperCase() + fine.status.slice(1)}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-sm text-gray-600">
                              {new Date(fine.recorded_at).toLocaleDateString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="bg-white rounded-2xl shadow-sm border border-blue-100 p-12 text-center">
                  <svg className="w-20 h-20 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                    />
                  </svg>
                  <h3 className="text-xl font-bold text-gray-900 mb-2">No Fines Found</h3>
                  <p className="text-gray-600">This driver has no recorded fines in the system.</p>
                </div>
              )}
            </>
          )}

          {/* Initial State */}
          {!searched && (
            <div className="bg-white rounded-2xl shadow-sm border border-blue-100 p-12 text-center">
              <svg
                className="w-24 h-24 mx-auto text-gray-300 mb-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <h3 className="text-2xl font-bold text-gray-900 mb-2">Search for Driver Fines</h3>
              <p className="text-gray-600 text-lg">
                Enter a NIC number in the search field above to view all associated traffic fines, payment status, and summary information.
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
