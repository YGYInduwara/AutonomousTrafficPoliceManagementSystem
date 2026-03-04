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
  allowed_users?: string[];
  opened_at: string;
}

interface Recommendation {
  rank: number;
  name: string;
  match_score: number;
  within_budget: boolean;
  explanation: string;
  _id?: string;
  specialization?: string;
  rating?: number;
  hourlyRate?: number;
  phone?: string;
}

interface Lawyer {
  _id: string;
  name: string;
  specialization: string;
  rating: number;
  hourlyRate: number;
  casesHandled: number;
  experienceLevel: string;
  phone: string;
  email: string;
}

export default function CitizenDashboard() {
  const router = useRouter();
  const [vaults, setVaults] = useState<Vault[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [user, setUser] = useState<any>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // AI Lawyer Recommendation state
  const [aiVault, setAiVault] = useState<Vault | null>(null);
  const [aiBudget, setAiBudget] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiResults, setAiResults] = useState<Recommendation[]>([]);
  const [aiError, setAiError] = useState('');

  // Book Lawyer state
  const [bookingVault, setBookingVault] = useState<Vault | null>(null);
  const [lawyers, setLawyers] = useState<Lawyer[]>([]);
  const [lawyersLoading, setLawyersLoading] = useState(false);
  const [selectedLawyerId, setSelectedLawyerId] = useState('');
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState('');
  const [bookingError, setBookingError] = useState('');
  const [lawyerSearch, setLawyerSearch] = useState('');

  useEffect(() => {
    const checkAuth = () => {
      const token = localStorage.getItem('citizen_token') || localStorage.getItem('token');
      const userData = localStorage.getItem('user') || localStorage.getItem('citizen_user');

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

  const openAiModal = (e: React.MouseEvent, vault: Vault) => {
    e.preventDefault();
    e.stopPropagation();
    setAiVault(vault);
    setAiBudget('');
    setAiResults([]);
    setAiError('');
  };

  const closeAiModal = () => {
    setAiVault(null);
    setAiBudget('');
    setAiResults([]);
    setAiError('');
    setAiLoading(false);
  };

  // â”€â”€ Book Lawyer handlers â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const openBookingModal = async (e: React.MouseEvent, vault: Vault) => {
    e.preventDefault();
    e.stopPropagation();
    setBookingVault(vault);
    setSelectedLawyerId('');
    setBookingSuccess('');
    setBookingError('');
    setLawyerSearch('');
    setLawyersLoading(true);
    try {
      const token = localStorage.getItem('citizen_token') || localStorage.getItem('token');
      const res = await fetch('/api/lawyers?limit=50', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setLawyers(data.data || []);
    } catch {
      setBookingError('Failed to load lawyers. Please try again.');
    } finally {
      setLawyersLoading(false);
    }
  };

  const closeBookingModal = () => {
    setBookingVault(null);
    setSelectedLawyerId('');
    setBookingSuccess('');
    setBookingError('');
    setLawyerSearch('');
  };

  const handleBookLawyer = async () => {
    if (!bookingVault || !selectedLawyerId) return;
    setBookingLoading(true);
    setBookingError('');
    try {
      const token = localStorage.getItem('citizen_token') || localStorage.getItem('token');
      const res = await fetch(`/api/vaults/${bookingVault.vault_id}/lawyer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ lawyer_id: selectedLawyerId }),
      });
      const data = await res.json();
      if (!data.success) {
        setBookingError(data.message || 'Failed to book lawyer');
      } else {
        setBookingSuccess('Lawyer booked! Opening chat...');
        setTimeout(() => {
          closeBookingModal();
          router.push(`/citizen/chat/${bookingVault.vault_id}`);
        }, 1500);
      }
    } catch {
      setBookingError('Network error. Please try again.');
    } finally {
      setBookingLoading(false);
    }
  };

  const getAiRecommendations = async () => {
    if (!aiVault) return;
    const budgetNum = Number(aiBudget);
    if (!budgetNum || budgetNum <= 0) {
      setAiError('Please enter a valid hourly budget (greater than 0).');
      return;
    }

    setAiLoading(true);
    setAiError('');
    setAiResults([]);

    try {
      const token = localStorage.getItem('citizen_token') || localStorage.getItem('token');
      const res = await fetch('/api/ai/recommend-lawyer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          violation_name: aiVault.fine_id.violation_name,
          fine_amount: aiVault.fine_id.fine_amount,
          case_status: aiVault.status,
          budget: budgetNum,
          case_severity: aiVault.fine_id.fine_amount >= 15000 ? 'high' : aiVault.fine_id.fine_amount >= 5000 ? 'medium' : 'low',
        }),
      });

      const data = await res.json();

      if (!data.success) {
        setAiError(data.message || 'Failed to get recommendations.');
      } else {
        setAiResults(data.recommendations || []);
      }
    } catch {
      setAiError('Network error. Please check your connection and try again.');
    } finally {
      setAiLoading(false);
    }
  };

  const renderStars = (rating: number) => (
    <div className="flex items-center space-x-0.5">
      {[1, 2, 3, 4, 5].map((star) => (
        <svg
          key={star}
          className={`w-3.5 h-3.5 ${star <= Math.round(rating) ? 'text-yellow-400' : 'text-gray-300'}`}
          fill="currentColor"
          viewBox="0 0 20 20"
        >
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      ))}
    </div>
  );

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
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center overflow-hidden"><img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" /></div>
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

            <Link
              href="/lawyer/marketplace"
              className="flex items-center space-x-3 px-4 py-3 rounded-xl text-blue-200/70 hover:bg-white/10 hover:text-white transition-all"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z"
                />
              </svg>
              <span>Find Lawyer</span>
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
                You dont have any evidence vaults yet. When fines are issued, they will appear here.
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

                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2 text-blue-600 font-semibold">
                      <span>{vault.citizen_decision === 'pending' ? 'Review & Decide' : 'View Details'}</span>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Book Lawyer â€” only when no lawyer assigned yet */}
                      {(!vault.allowed_users || vault.allowed_users.length <= 2) && !['closed', 'archived'].includes(vault.status) && (
                        <button
                          onClick={(e) => openBookingModal(e, vault)}
                          className="flex items-center space-x-1 px-3 py-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold rounded-lg transition-all shadow-sm"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                          </svg>
                          <span>Book Lawyer</span>
                        </button>
                      )}
                      {/* Chat â€” always visible, label changes based on lawyer assignment */}
                      <button
                        onClick={(e) => { e.preventDefault(); router.push(`/citizen/chat/${vault.vault_id}`); }}
                        className={`flex items-center space-x-1 px-3 py-1.5 text-white text-xs font-bold rounded-lg transition-all shadow-sm ${vault.allowed_users && vault.allowed_users.length > 2 ? 'bg-green-600 hover:bg-green-700' : 'bg-gray-400 hover:bg-gray-500'}`}
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                        </svg>
                        <span>{vault.allowed_users && vault.allowed_users.length > 2 ? 'Chat with Lawyer' : 'Chat'}</span>
                      </button>
                      {/* AI Lawyer recommendation */}
                      {!['closed', 'archived'].includes(vault.status) && (
                        <button
                          onClick={(e) => openAiModal(e, vault)}
                          className="flex items-center space-x-1 px-3 py-1.5 bg-gradient-to-r from-indigo-600 to-purple-600 text-white text-xs font-bold rounded-lg hover:from-indigo-700 hover:to-purple-700 transition-all shadow-sm"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
                          </svg>
                          <span>AI Match</span>
                        </button>
                      )}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </main>

            {/* ═══════════ LAWYER MATCHING MODAL ═══════════ */}
      {aiVault && (
        <div
          className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4"
          onClick={closeAiModal}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="sticky top-0 bg-blue-950 px-6 py-4 rounded-t-2xl flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-9 h-9 bg-white/10 rounded-xl flex items-center justify-center">
                  <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-white font-bold text-base">Lawyer Matching</h2>
                  <p className="text-blue-200/70 text-xs">Matched by budget, severity &amp; rating</p>
                </div>
              </div>
              <button onClick={closeAiModal} className="text-white/60 hover:text-white text-2xl font-light leading-none">&times;</button>
            </div>

            <div className="p-6 space-y-4">
              {/* Case summary */}
              <div className="bg-blue-50 rounded-xl p-4">
                <p className="text-xs font-semibold text-blue-800/60 uppercase tracking-wider mb-3">Case Details</p>
                <div className="grid grid-cols-2 gap-y-3 gap-x-4 text-sm">
                  <div>
                    <p className="text-blue-800/50 text-xs mb-0.5">Violation</p>
                    <p className="font-semibold text-blue-950">{aiVault.fine_id.violation_name}</p>
                  </div>
                  <div>
                    <p className="text-blue-800/50 text-xs mb-0.5">Fine Amount</p>
                    <p className="font-bold text-red-600">LKR {aiVault.fine_id.fine_amount.toLocaleString()}</p>
                  </div>
                  <div>
                    <p className="text-blue-800/50 text-xs mb-0.5">Status</p>
                    <p className="font-semibold text-blue-950 capitalize">{aiVault.status.replace(/_/g, ' ')}</p>
                  </div>
                  <div>
                    <p className="text-blue-800/50 text-xs mb-0.5">Case Severity</p>
                    <span className={
                      `inline-block px-2 py-0.5 rounded-full text-xs font-semibold ${
                        aiVault.fine_id.fine_amount >= 15000
                          ? 'bg-red-100 text-red-700'
                          : aiVault.fine_id.fine_amount >= 5000
                          ? 'bg-yellow-100 text-yellow-700'
                          : 'bg-green-100 text-green-700'
                      }`
                    }>
                      {aiVault.fine_id.fine_amount >= 15000 ? 'High' : aiVault.fine_id.fine_amount >= 5000 ? 'Medium' : 'Low'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Budget input */}
              {aiResults.length === 0 && !aiLoading && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-sm font-semibold text-blue-950 mb-2">
                      Your Hourly Budget
                      <span className="text-red-500 ml-1">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-blue-800/50 font-semibold text-sm">LKR</span>
                      <input
                        type="number"
                        value={aiBudget}
                        onChange={(e) => { setAiBudget(e.target.value); setAiError(''); }}
                        placeholder="e.g. 5000"
                        min="1"
                        className="w-full pl-14 pr-16 py-3 bg-blue-50/60 border-2 border-blue-100 rounded-xl text-blue-950 placeholder-blue-300 focus:border-blue-950 focus:bg-white focus:outline-none font-semibold"
                      />
                      <span className="absolute right-4 top-1/2 -translate-y-1/2 text-blue-800/40 text-sm">/hr</span>
                    </div>
                    <p className="text-xs text-blue-800/50 mt-1.5">Lawyers within your budget are ranked higher.</p>
                  </div>

                  {aiError && (
                    <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-red-700 text-sm">
                      {aiError}
                    </div>
                  )}

                  <button
                    onClick={getAiRecommendations}
                    disabled={!aiBudget}
                    className="w-full py-3 bg-blue-950 hover:bg-blue-900 text-white font-semibold rounded-xl transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <span>Find Best Match</span>
                  </button>
                </div>
              )}

              {/* Loading */}
              {aiLoading && (
                <div className="flex flex-col items-center py-10 space-y-4">
                  <div className="w-12 h-12 border-4 border-blue-100 border-t-blue-950 rounded-full animate-spin" />
                  <p className="text-blue-950 font-semibold">Finding the best lawyers for your case...</p>
                  <p className="text-blue-800/50 text-sm">Scored by budget, severity, rating &amp; preference</p>
                </div>
              )}

              {/* Results */}
              {aiResults.length > 0 && !aiLoading && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-blue-950">Top Matches</h3>
                    <button
                      onClick={() => { setAiResults([]); setAiBudget(''); setAiError(''); }}
                      className="text-xs text-blue-700 hover:underline font-semibold"
                    >
                      &larr; Search Again
                    </button>
                  </div>

                  {aiError && (
                    <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-red-700 text-sm">
                      {aiError}
                    </div>
                  )}

                  {aiResults.map((rec) => (
                    <div
                      key={rec.rank}
                      className="border-2 border-blue-100 rounded-2xl p-4 hover:border-blue-300 transition-colors"
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center space-x-3">
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center font-bold text-sm ${
                            rec.rank === 1 ? 'bg-yellow-400 text-yellow-900' :
                            rec.rank === 2 ? 'bg-blue-100 text-blue-800' :
                            'bg-blue-50 text-blue-600'
                          }`}>
                            #{rec.rank}
                          </div>
                          <div>
                            <p className="font-bold text-blue-950">{rec.name}</p>
                            <p className="text-xs text-blue-800/50">{rec.specialization}</p>
                          </div>
                        </div>
                        <div className="flex flex-col items-end space-y-1">
                          <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                            rec.within_budget ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'
                          }`}>
                            {rec.within_budget ? '✓ Within Budget' : '↑ Over Budget'}
                          </span>
                          <span className="text-xs font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">
                            Score: {rec.match_score}/10
                          </span>
                        </div>
                      </div>

                      <div className="bg-blue-50 rounded-xl px-4 py-2.5 mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                        <div className="flex items-center space-x-1">
                          {renderStars(rec.rating ?? 0)}
                          <span className="text-blue-950 font-semibold ml-1">{(rec.rating ?? 0).toFixed(1)}</span>
                        </div>
                        <span className="text-blue-950 font-semibold">LKR {(rec.hourlyRate ?? 0).toLocaleString()}/hr</span>
                        {rec.phone && <span className="text-blue-800/60">{rec.phone}</span>}
                      </div>

                      <p className="text-sm text-blue-800/70 leading-relaxed mb-3 bg-blue-50/50 rounded-xl p-3 border border-blue-100">
                        {rec.explanation}
                      </p>

                      <button
                        onClick={() => {
                          if (rec._id && aiVault) {
                            closeAiModal();
                            setBookingVault(aiVault);
                            setSelectedLawyerId(rec._id);
                            setBookingSuccess('');
                            setBookingError('');
                            setLawyerSearch('');
                            setLawyersLoading(true);
                            const tok = localStorage.getItem('citizen_token') || localStorage.getItem('token');
                            fetch('/api/lawyers?limit=50', { headers: { Authorization: 'Bearer ' + tok } })
                              .then((r) => r.json())
                              .then((d) => setLawyers(d.data || []))
                              .finally(() => setLawyersLoading(false));
                          }
                        }}
                        className="w-full py-2.5 bg-blue-950 hover:bg-blue-900 text-white text-sm font-semibold rounded-xl transition-colors"
                      >
                        Book This Lawyer
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="sticky bottom-0 bg-white border-t border-blue-100 px-6 py-4 rounded-b-2xl">
              <button
                onClick={closeAiModal}
                className="w-full py-2.5 border-2 border-blue-100 text-blue-800 font-semibold rounded-xl hover:bg-blue-50 transition-colors text-sm"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* â•â•â•â•â•â•â•â•â•â•â•â• BOOK LAWYER MODAL â•â•â•â•â•â•â•â•â•â•â•â• */}
      {bookingVault && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4" onClick={closeBookingModal}>
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>

            {/* Header */}
            <div className="bg-gradient-to-r from-blue-700 to-blue-900 px-6 py-4 rounded-t-3xl flex items-center justify-between flex-shrink-0">
              <div>
                <h2 className="text-white font-black text-lg">Book a Lawyer</h2>
                <p className="text-blue-200 text-xs font-mono mt-0.5">{bookingVault.vault_id} Â· {bookingVault.fine_id.violation_name}</p>
              </div>
              <button onClick={closeBookingModal} className="text-white/70 hover:text-white text-2xl font-light">Ã—</button>
            </div>

            {/* Search */}
            <div className="px-6 pt-4 flex-shrink-0">
              <input
                type="text"
                value={lawyerSearch}
                onChange={(e) => setLawyerSearch(e.target.value)}
                placeholder="Search by name or specialization..."
                className="w-full px-4 py-2.5 border-2 border-gray-200 rounded-xl text-sm focus:border-blue-500 focus:outline-none"
              />
            </div>

            {/* Lawyer List */}
            <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
              {lawyersLoading ? (
                <div className="flex justify-center py-10">
                  <div className="w-8 h-8 border-4 border-blue-200 border-t-blue-700 rounded-full animate-spin" />
                </div>
              ) : lawyers.length === 0 ? (
                <p className="text-center text-gray-500 py-10">No lawyers available</p>
              ) : (
                lawyers
                  .filter((l) =>
                    !lawyerSearch ||
                    l.name.toLowerCase().includes(lawyerSearch.toLowerCase()) ||
                    l.specialization.toLowerCase().includes(lawyerSearch.toLowerCase())
                  )
                  .map((lawyer) => (
                    <button
                      key={lawyer._id}
                      onClick={() => setSelectedLawyerId(lawyer._id === selectedLawyerId ? '' : lawyer._id)}
                      className={`w-full text-left p-4 rounded-2xl border-2 transition-all ${
                        selectedLawyerId === lawyer._id
                          ? 'border-blue-700 bg-blue-50'
                          : 'border-gray-100 hover:border-blue-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <p className="font-bold text-gray-900">{lawyer.name}</p>
                            {selectedLawyerId === lawyer._id && (
                              <span className="px-2 py-0.5 bg-blue-700 text-white text-xs font-bold rounded-full">Selected</span>
                            )}
                          </div>
                          <p className="text-sm text-gray-500">{lawyer.specialization} Â· {lawyer.experienceLevel}</p>
                          <div className="flex items-center gap-3 mt-2 text-xs text-gray-600">
                            <span className="flex items-center gap-1">
                              <svg className="w-3.5 h-3.5 text-yellow-400" fill="currentColor" viewBox="0 0 20 20">
                                <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
                              </svg>
                              {lawyer.rating.toFixed(1)}
                            </span>
                            <span>{lawyer.casesHandled} cases</span>
                            <span>{lawyer.phone}</span>
                          </div>
                        </div>
                        <div className="text-right flex-shrink-0">
                          <p className="font-black text-blue-950 text-lg">LKR {lawyer.hourlyRate.toLocaleString()}</p>
                          <p className="text-xs text-gray-400">per hour</p>
                        </div>
                      </div>
                    </button>
                  ))
              )}
            </div>

            {/* Footer */}
            <div className="px-6 py-4 border-t border-gray-100 flex-shrink-0 space-y-3">
              {bookingError && (
                <div className="px-4 py-2 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">{bookingError}</div>
              )}
              {bookingSuccess && (
                <div className="px-4 py-2 bg-green-50 border border-green-200 rounded-xl text-green-700 text-sm font-semibold">{bookingSuccess}</div>
              )}
              <div className="flex gap-3">
                <button onClick={closeBookingModal} className="flex-1 py-3 border-2 border-gray-200 text-gray-700 font-semibold rounded-xl hover:bg-gray-50 transition-colors text-sm">
                  Cancel
                </button>
                <button
                  onClick={handleBookLawyer}
                  disabled={!selectedLawyerId || bookingLoading || !!bookingSuccess}
                  className="flex-1 py-3 bg-blue-700 hover:bg-blue-800 text-white font-bold rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm"
                >
                  {bookingLoading ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : null}
                  {bookingLoading ? 'Booking...' : 'Confirm Booking'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
