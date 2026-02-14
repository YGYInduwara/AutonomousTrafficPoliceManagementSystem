'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface Vault {
  _id: string;
  vault_id: string;
  fine_id: {
    driver_name: string;
    vehicle_number: string;
    violation_name: string;
    fine_amount: number;
    recorded_at: string;
  };
  status: 'open' | 'under_review' | 'escalated_to_court' | 'closed' | 'archived';
  citizen_decision: 'pending' | 'accept' | 'dispute';
  opened_at: string;
}

export default function CitizenDashboard() {
  const router = useRouter();
  const [vaults, setVaults] = useState<Vault[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [user, setUser] = useState<any>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const checkAuth = () => {
      const token = localStorage.getItem('citizen_token') || localStorage.getItem('token');
      const userData = localStorage.getItem('user');

      if (!token || !userData) {
        router.push('/login');
        return;
      }

      try {
        const parsedUser = JSON.parse(userData);
        if (parsedUser.role !== 'user') {
          router.push('/login');
          return;
        }
        setUser(parsedUser);
        fetchVaults(token);
      } catch {
        router.push('/login');
      }
    };

    checkAuth();
  }, [router]);

  const fetchVaults = async (token: string) => {
    try {
      const res = await fetch('/api/vaults', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
      });

      const data = await res.json();
      if (data.success) {
        setVaults(data.vaults || []);
      } else {
        setError(data.message || 'Failed to fetch vaults');
      }
    } catch {
      setError('Failed to load vaults');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('citizen_token');
    localStorage.removeItem('citizen_nic');
    localStorage.removeItem('current_vault_id');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/login');
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'open':
        return 'bg-blue-100 text-blue-700';
      case 'under_review':
        return 'bg-yellow-100 text-yellow-700';
      case 'escalated_to_court':
        return 'bg-orange-100 text-orange-700';
      case 'closed':
        return 'bg-gray-100 text-gray-700';
      case 'archived':
        return 'bg-slate-100 text-slate-700';
      default:
        return 'bg-blue-100 text-blue-700';
    }
  };

  const getDecisionColor = (decision: string) => {
    switch (decision) {
      case 'accept':
        return 'bg-green-100 text-green-700';
      case 'dispute':
        return 'bg-red-100 text-red-700';
      case 'pending':
        return 'bg-gray-100 text-gray-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-LK', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  return (
    <div className="min-h-screen bg-blue-50/50">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 w-72 bg-blue-950 transform ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 transition-transform duration-300 z-50`}
      >
        <div className="flex flex-col h-full">
          <div className="p-6 border-b border-white/10">
            <Link href="/citizen/dashboard" className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center">
                <span className="text-blue-950 font-black text-lg">A</span>
              </div>
              <div>
                <span className="text-white font-bold text-xl block">ATPMS</span>
                <span className="text-blue-200/60 text-xs">Citizen Portal</span>
              </div>
            </Link>
          </div>

          <div className="p-6 border-b border-white/10">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 bg-blue-800 rounded-full flex items-center justify-center">
                <svg
                  className="w-6 h-6 text-white"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                  />
                </svg>
              </div>
              <div>
                <div className="text-white font-semibold">{user?.name || 'Citizen'}</div>
                <div className="text-blue-200/60 text-sm">{user?.nic || 'NIC'}</div>
              </div>
            </div>
          </div>

          <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
            <Link
              href="/citizen/dashboard"
              className="flex items-center space-x-3 px-4 py-3 rounded-xl bg-white text-blue-950 font-medium"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"
                />
              </svg>
              <span>My Vaults</span>
            </Link>

            <Link
              href="/citizen/profile"
              className="flex items-center space-x-3 px-4 py-3 rounded-xl text-blue-200/70 hover:bg-white/10 hover:text-white transition-all"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <span>Profile</span>
            </Link>
          </nav>

          <div className="p-4 border-t border-white/10">
            <button
              onClick={handleLogout}
              className="w-full flex items-center space-x-2 px-4 py-3 bg-red-600/20 hover:bg-red-600/40 text-red-200 rounded-xl transition-colors"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                />
              </svg>
              <span className="font-medium">Logout</span>
            </button>
          </div>
        </div>
      </aside>

      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        ></div>
      )}

      {/* Main Content */}
      <main className="lg:ml-72">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-blue-100">
          <div className="flex items-center justify-between px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg hover:bg-blue-50"
              >
                <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                </svg>
              </button>
              <div>
                <h1 className="text-xl font-bold text-blue-950">My Evidence Vaults</h1>
                <p className="text-sm text-blue-800/60">Review and respond to traffic violations</p>
              </div>
            </div>
          </div>
        </header>

        <div className="p-4 sm:p-6 lg:p-8">
          {error && (
            <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 mb-6">
              <div className="flex items-start space-x-3">
                <svg className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <p className="text-red-800 text-sm">{error}</p>
              </div>
            </div>
          )}

          {loading ? (
            <div className="flex items-center justify-center py-12">
              <div className="text-center">
                <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-950 rounded-full animate-spin mx-auto mb-4"></div>
                <p className="text-blue-800/60">Loading your vaults...</p>
              </div>
            </div>
          ) : vaults.length === 0 ? (
            <div className="bg-white rounded-2xl p-12 text-center shadow-sm">
              <svg
                className="w-16 h-16 text-blue-200 mx-auto mb-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                />
              </svg>
              <h3 className="text-xl font-bold text-blue-950 mb-2">No Vaults Yet</h3>
              <p className="text-blue-800/60 mb-6">
                You don't have any evidence vaults yet. When fines are issued, they will appear here.
              </p>
              <button
                onClick={() => router.push('/login')}
                className="inline-flex items-center space-x-2 px-6 py-3 bg-blue-950 text-white font-semibold rounded-xl hover:bg-blue-900 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M15 19l-7-7 7-7"
                  />
                </svg>
                <span>Go Back</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {vaults.map((vault) => (
                <Link
                  key={vault._id}
                  href={`/citizen/vault/${vault.vault_id}`}
                  className="block bg-white rounded-2xl p-6 shadow-sm hover:shadow-lg transition-shadow border-2 border-transparent hover:border-blue-200"
                >
                  <div className="flex items-start justify-between mb-4">
                    <div>
                      <h3 className="font-bold text-blue-950 mb-1">
                        {vault.fine_id.driver_name}
                      </h3>
                      <p className="text-sm text-blue-800/60">{vault.fine_id.vehicle_number}</p>
                    </div>
                    <span className={`px-2 py-1 rounded text-xs font-medium ${getStatusColor(vault.status)}`}>
                      {vault.status.replace(/_/g, ' ')}
                    </span>
                  </div>

                  <div className="bg-blue-50 rounded-xl p-4 mb-4">
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <span className="text-blue-800/60">Violation</span>
                        <p className="font-semibold text-blue-950">{vault.fine_id.violation_name}</p>
                      </div>
                      <div>
                        <span className="text-blue-800/60">Fine Amount</span>
                        <p className="font-bold text-red-600">
                          LKR {vault.fine_id.fine_amount.toLocaleString()}
                        </p>
                      </div>
                      <div>
                        <span className="text-blue-800/60">Date Issued</span>
                        <p className="font-semibold text-blue-950">
                          {formatDate(vault.fine_id.recorded_at)}
                        </p>
                      </div>
                      <div>
                        <span className="text-blue-800/60">Your Decision</span>
                        <p
                          className={`font-semibold px-2 py-1 rounded text-xs inline-block mt-1 ${getDecisionColor(
                            vault.citizen_decision
                          )}`}
                        >
                          {vault.citizen_decision}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center space-x-2 text-blue-600 font-semibold">
                    <span>{vault.citizen_decision === 'pending' ? 'Review & Decide' : 'View Details'}</span>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M9 5l7 7-7 7"
                      />
                    </svg>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
