'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface Lawyer {
  _id: string;
  name: string;
  email: string;
  phone: string;
  barCouncilId: string;
  specialization: string;
  rating: number;
  hourlyRate: number;
  casesHandled: number;
  experienceLevel: string;
  daysExperience: number;
}

interface Case {
  _id: string;
  vault_id: string;
  case_number: string;
  status: string;
  fine_id: any;
}

/* ─── Icon helper ───────────────────────────────────────────────────────── */
function Icon({ d, className = 'w-5 h-5' }: { d: string; className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} />
    </svg>
  );
}

const P = {
  home:    'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
  store:   'M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z',
  brief:   'M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z',
  logout:  'M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1',
};

export default function LawyerMarketplace() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [clock, setClock] = useState('');

  useEffect(() => {
    const tick = () =>
      setClock(new Date().toLocaleTimeString('en-LK', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  // Marketplace state
  const [lawyers, setLawyers] = useState<Lawyer[]>([]);
  const [cases, setCases] = useState<Case[]>([]);
  const [markeplaceLoading, setMarketplaceLoading] = useState(false);

  // Filter state
  const [filters, setFilters] = useState({
    page: 1,
    limit: 12,
    specialization: '',
    minRating: '',
    maxHourlyRate: '',
    search: '',
  });

  // Pagination
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 0,
  });

  // Modal state
  const [selectedLawyer, setSelectedLawyer] = useState<Lawyer | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showBookingModal, setShowBookingModal] = useState(false);

  // Booking state
  const [bookingForm, setBookingForm] = useState({
    vault_id: '',
    notes: '',
  });
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingError, setBookingError] = useState('');
  const [bookingSuccess, setBookingSuccess] = useState('');

  // Error state
  const [error, setError] = useState('');

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• AUTH CHECK â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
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
        // Marketplace accessible to authenticated users
        setUser(parsedUser);
      } catch {
        router.push('/login');
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, [router]);

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• FETCH LAWYERS â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  const fetchLawyers = useCallback(async () => {
    setMarketplaceLoading(true);
    setError('');

    try {
      const token = localStorage.getItem('citizen_token') || localStorage.getItem('token');
      const params = new URLSearchParams();

      params.append('page', filters.page.toString());
      params.append('limit', filters.limit.toString());

      if (filters.specialization) params.append('specialization', filters.specialization);
      if (filters.minRating) params.append('minRating', filters.minRating);
      if (filters.maxHourlyRate) params.append('maxHourlyRate', filters.maxHourlyRate);
      if (filters.search) params.append('search', filters.search);

      const res = await fetch(`/api/lawyers?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();

      if (!data.success) {
        setError(data.message || 'Failed to fetch lawyers');
        return;
      }

      setLawyers(data.data || []);
      setPagination(data.pagination);
    } catch (err) {
      console.error('Lawyer fetch error:', err);
      setError('Failed to load lawyers');
    } finally {
      setMarketplaceLoading(false);
    }
  }, [filters]);

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• FETCH CASES â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  useEffect(() => {
    if (!user || !['judge', 'court_staff', 'user', 'admin'].includes(user.role)) return;

    const fetchCases = async () => {
      try {
        const token = localStorage.getItem('citizen_token') || localStorage.getItem('token');
        const res = await fetch('/api/vaults?limit=100', {
          headers: { Authorization: `Bearer ${token}` },
        });

        const data = await res.json();

        if (data.success && data.vaults) {
          setCases(data.vaults);
        }
      } catch (err) {
        console.error('Cases fetch error:', err);
      }
    };

    fetchCases();
  }, [user]);

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• FETCH LAWYERS ON FILTER CHANGE â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  useEffect(() => {
    if (user) {
      fetchLawyers();
    }
  }, [user, filters, fetchLawyers]);

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• HANDLERS â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('citizen_token');
    localStorage.removeItem('citizen_user');
    localStorage.removeItem('citizen_nic');
    router.push('/login');
  };

  const handleFilterChange = (key: string, value: string) => {
    setFilters({ ...filters, [key]: value, page: 1 }); // Reset to page 1 on filter change
  };

  const handleClearFilters = () => {
    setFilters({
      page: 1,
      limit: 12,
      specialization: '',
      minRating: '',
      maxHourlyRate: '',
      search: '',
    });
  };

  const openProfile = (lawyer: Lawyer) => {
    setSelectedLawyer(lawyer);
    setShowProfileModal(true);
  };

  const closeProfile = () => {
    setShowProfileModal(false);
    setSelectedLawyer(null);
  };

  const openBooking = (lawyer: Lawyer) => {
    setSelectedLawyer(lawyer);
    setShowBookingModal(true);
    setBookingForm({ vault_id: '', notes: '' });
    setBookingError('');
    setBookingSuccess('');
  };

  const closeBooking = () => {
    setShowBookingModal(false);
    setSelectedLawyer(null);
  };

  const handleBookLawyer = async () => {
    setBookingError('');
    setBookingSuccess('');

    if (!bookingForm.vault_id) {
      setBookingError('Please select a case');
      return;
    }

    if (!selectedLawyer) {
      setBookingError('Please select a lawyer');
      return;
    }

    setBookingLoading(true);

    try {
      const token = localStorage.getItem('citizen_token') || localStorage.getItem('token');

      const res = await fetch(`/api/vaults/${bookingForm.vault_id}/lawyer`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          lawyer_id: selectedLawyer._id,
          notes: bookingForm.notes,
        }),
      });

      const data = await res.json();

      if (!data.success) {
        setBookingError(data.message || 'Failed to book lawyer');
        setBookingLoading(false);
        return;
      }

      setBookingSuccess('Lawyer assigned! Redirecting to chat...');
      setTimeout(() => {
        closeBooking();
        router.push(`/citizen/chat/${bookingForm.vault_id}`);
      }, 1500);
    } catch (err) {
      console.error('Booking error:', err);
      setBookingError('Failed to book lawyer');
    } finally {
      setBookingLoading(false);
    }
  };

  const renderStars = (rating: number) => {
    return (
      <div className="flex items-center space-x-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <svg
            key={star}
            className={`w-4 h-4 ${star <= rating ? 'text-yellow-400' : 'text-gray-300'}`}
            fill="currentColor"
            viewBox="0 0 20 20"
          >
            <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
          </svg>
        ))}
      </div>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-blue-50">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-950 rounded-full animate-spin" />
          <span className="text-blue-800">Loading marketplace...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50/30">
      {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• SIDEBAR â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
      <aside className={`fixed inset-y-0 left-0 w-64 bg-blue-950 flex flex-col z-50 transition-transform duration-300 ease-in-out
        ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}>

        {/* Brand */}
        <div className="px-5 py-5 border-b border-white/10 flex-shrink-0">
          <Link href="/lawyer/dashboard" className="flex items-center gap-3">
            <div className="w-9 h-9 bg-blue-700 rounded-xl flex items-center justify-center flex-shrink-0 shadow-lg shadow-blue-950/40">
              <img
                src="/logo.png" alt="ATPMS"
                className="w-7 h-7 object-contain"
                onError={e => { (e.target as HTMLImageElement).style.display = 'none'; }}
              />
            </div>
            <div>
              <p className="text-white font-black text-base leading-none tracking-tight">ATPMS</p>
              <p className="text-blue-300 text-[11px] mt-0.5 font-medium">Lawyer Portal</p>
            </div>
          </Link>
        </div>

        {/* User card */}
        <div className="px-4 py-4 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center gap-3 p-3 bg-blue-900 rounded-xl">
            <div className="w-10 h-10 bg-blue-700 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0 shadow">
              {user?.name?.charAt(0)?.toUpperCase() || 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-white text-sm font-semibold truncate">{user?.name || 'User'}</p>
              <p className="text-blue-300 text-[11px] truncate capitalize">{user?.specialization || user?.role || 'Portal'}</p>
            </div>
            <span className="w-2.5 h-2.5 bg-green-400 rounded-full flex-shrink-0 ring-2 ring-blue-950" />
          </div>
          <p className="text-center text-blue-300/60 text-xs font-mono mt-2.5 tabular-nums">{clock}</p>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-5 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-blue-800">
          <div>
            <p className="text-blue-300/70 text-[10px] font-bold uppercase tracking-widest px-2 mb-1.5 select-none">WORKSPACE</p>
            <div className="space-y-0.5">
              <Link href="/lawyer/dashboard"
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-blue-200 hover:bg-blue-900 hover:text-white transition-all duration-150">
                <Icon d={P.home} className="w-4 h-4 flex-shrink-0" />
                <span className="font-medium">Dashboard</span>
              </Link>
              <Link href="/lawyer/marketplace"
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm bg-blue-700 text-white shadow-sm">
                <Icon d={P.store} className="w-4 h-4 flex-shrink-0" />
                <span className="font-medium flex-1">Marketplace</span>
                <span className="w-1.5 h-1.5 bg-white/70 rounded-full" />
              </Link>
            </div>
          </div>

          {user?.role === 'lawyer' && (
            <div>
              <p className="text-blue-300/70 text-[10px] font-bold uppercase tracking-widest px-2 mb-1.5 select-none">CASES</p>
              <div className="space-y-0.5">
                <Link href="/lawyer/dashboard"
                  className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-blue-200 hover:bg-blue-900 hover:text-white transition-all duration-150">
                  <Icon d={P.brief} className="w-4 h-4 flex-shrink-0" />
                  <span className="font-medium">My Cases</span>
                </Link>
              </div>
            </div>
          )}
        </nav>

        {/* Footer */}
        <div className="px-3 pb-4 pt-3 border-t border-white/10 flex-shrink-0 space-y-2">
          {user?.barCouncilId && (
            <div className="px-3 py-2.5 bg-blue-900 rounded-xl">
              <p className="text-blue-300/70 text-[10px] font-bold uppercase tracking-wider">Bar Council ID</p>
              <p className="text-blue-100 text-xs font-mono mt-0.5">{user.barCouncilId}</p>
            </div>
          )}
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-colors"
          >
            <Icon d={P.logout} className="w-4 h-4" />
            <span className="font-medium">Sign Out</span>
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• MAIN CONTENT â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
      <main className="lg:ml-64">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-blue-100 shadow-sm">
          <div className="flex items-center justify-between px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg hover:bg-gray-100 transition-colors"
              >
                <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <div>
                <h1 className="text-2xl font-bold text-blue-950">My Marketplace Profile</h1>
                <p className="text-sm text-blue-800/60">
                  {user?.role === 'lawyer' ? 'Your public profile as seen by clients' : 'Browse and book a lawyer for your case'}
                </p>
              </div>
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="p-4 sm:p-6 lg:p-8">

          {/* ── My Profile Banner (lawyer only) ── */}
          {user?.role === 'lawyer' && (() => {
            const me = lawyers.find(l => l._id === user?._id || l.name === user?.name);
            if (!me) return null;
            return (
              <div className="bg-white rounded-2xl border-2 border-blue-950/20 overflow-hidden mb-8">
                <div className="flex items-center gap-3 px-6 py-4 bg-blue-950">
                  <svg className="w-5 h-5 text-white flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                  <div>
                    <p className="text-white font-bold text-sm">Your Marketplace Profile</p>
                    <p className="text-blue-200/70 text-xs">This is how you appear to clients browsing the marketplace</p>
                  </div>
                </div>
                <div className="p-6">
                  <div className="flex flex-col sm:flex-row sm:items-start gap-6">
                    {/* Avatar */}
                    <div className="w-16 h-16 bg-blue-100 rounded-2xl flex items-center justify-center flex-shrink-0 text-2xl font-black text-blue-950">
                      {me.name.charAt(0).toUpperCase()}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <h2 className="text-xl font-black text-blue-950">{me.name}</h2>
                        <span className="bg-blue-100 text-blue-800 text-xs px-2 py-0.5 rounded-full font-semibold">{me.experienceLevel}</span>
                        <span className="bg-emerald-100 text-emerald-700 text-xs px-2 py-0.5 rounded-full font-semibold">{me.specialization}</span>
                      </div>
                      <p className="text-sm text-gray-500 mb-3 font-mono">{me.barCouncilId}</p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="bg-yellow-50 rounded-xl p-3">
                          <p className="text-xs text-gray-500 mb-1">Rating</p>
                          <div className="flex items-center gap-1">
                            {renderStars(Math.round(me.rating))}
                          </div>
                          <p className="font-bold text-gray-800 text-sm mt-0.5">{me.rating.toFixed(1)} / 5.0</p>
                        </div>
                        <div className="bg-orange-50 rounded-xl p-3">
                          <p className="text-xs text-gray-500 mb-1">Hourly Rate</p>
                          <p className="font-bold text-orange-800 text-sm">LKR {me.hourlyRate?.toLocaleString()}</p>
                        </div>
                        <div className="bg-purple-50 rounded-xl p-3">
                          <p className="text-xs text-gray-500 mb-1">Cases</p>
                          <p className="font-bold text-purple-800 text-sm">{me.casesHandled} handled</p>
                        </div>
                        <div className="bg-blue-50 rounded-xl p-3">
                          <p className="text-xs text-gray-500 mb-1">Contact</p>
                          <p className="font-bold text-blue-800 text-xs truncate">{me.phone}</p>
                          <p className="text-blue-600 text-xs truncate">{me.email}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Error Banner */}
          {error && (
            <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 mb-6 flex items-start space-x-3">
              <svg className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div className="flex-1">
                <p className="text-red-800 font-medium">Error</p>
                <p className="text-red-800 text-sm">{error}</p>
              </div>
              <button onClick={() => setError('')} className="text-red-400 hover:text-red-600">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          )}

          {/* Search & Filter Section */}
          <div className="bg-white rounded-2xl shadow-sm p-6 mb-8">
            <h2 className="text-lg font-bold text-blue-950 mb-4 flex items-center space-x-2">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <span>Search & Filter</span>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-4">
              {/* Search by name */}
              <input
                type="text"
                value={filters.search}
                onChange={(e) => handleFilterChange('search', e.target.value)}
                placeholder="Name or Bar Council ID"
                className="px-4 py-2 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white focus:outline-none"
              />

              {/* Specialization filter */}
              <input
                type="text"
                value={filters.specialization}
                onChange={(e) => handleFilterChange('specialization', e.target.value)}
                placeholder="Specialization (e.g., traffic)"
                className="px-4 py-2 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white focus:outline-none"
              />

              {/* Min rating filter */}
              <select
                value={filters.minRating}
                onChange={(e) => handleFilterChange('minRating', e.target.value)}
                className="px-4 py-2 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 focus:border-blue-950 focus:bg-white focus:outline-none"
              >
                <option value="">Min Rating</option>
                <option value="0">0+ stars</option>
                <option value="2">2+ stars</option>
                <option value="3">3+ stars</option>
                <option value="4">4+ stars</option>
                <option value="4.5">4.5+ stars</option>
              </select>

              {/* Max hourly rate filter */}
              <input
                type="number"
                value={filters.maxHourlyRate}
                onChange={(e) => handleFilterChange('maxHourlyRate', e.target.value)}
                placeholder="Max hourly rate"
                className="px-4 py-2 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white focus:outline-none"
              />

              {/* Clear button */}
              {(filters.search || filters.specialization || filters.minRating || filters.maxHourlyRate) && (
                <button
                  onClick={handleClearFilters}
                  className="px-4 py-2 bg-blue-100 text-blue-950 font-semibold rounded-xl hover:bg-blue-200 transition-colors"
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>

          {/* Lawyer Cards Grid */}
          {markeplaceLoading ? (
            <div className="flex items-center justify-center py-20">
              <div className="flex flex-col items-center space-y-4">
                <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-950 rounded-full animate-spin" />
                <span className="text-blue-800">Loading lawyers...</span>
              </div>
            </div>
          ) : lawyers.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-sm p-12 text-center">
              <svg className="w-16 h-16 mx-auto mb-4 text-blue-800/40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
              </svg>
              <h3 className="text-xl font-bold text-blue-950 mb-2">No lawyers found</h3>
              <p className="text-blue-800/60">Try adjusting your filters to find more lawyers</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
                {lawyers.map((lawyer) => (
                  <div key={lawyer._id} className="bg-white rounded-2xl shadow-sm hover:shadow-md transition-shadow overflow-hidden">
                    {/* Card Header */}
                    <div className="p-6 border-b border-blue-100">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h3 className="text-lg font-bold text-blue-950">{lawyer.name}</h3>
                          <p className="text-sm text-blue-800/60">{lawyer.barCouncilId}</p>
                        </div>
                        <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded-full font-semibold">
                          {lawyer.experienceLevel}
                        </span>
                      </div>

                      {/* Specialization badge */}
                      <div className="mb-2">
                        <span className="bg-green-100 text-green-700 text-xs px-2 py-1 rounded-full font-semibold">
                          {lawyer.specialization}
                        </span>
                      </div>

                      {/* Rating */}
                      <div className="flex items-center space-x-2">
                        {renderStars(Math.round(lawyer.rating))}
                        <span className="text-sm text-blue-800 font-semibold">{lawyer.rating.toFixed(1)}</span>
                      </div>
                    </div>

                    {/* Card Body */}
                    <div className="p-6 space-y-4">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-blue-800/60">Hourly Rate</span>
                          <span className="font-bold text-blue-950">LKR {lawyer.hourlyRate?.toLocaleString()}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-blue-800/60">Cases Handled</span>
                          <span className="font-bold text-blue-950">{lawyer.casesHandled}</span>
                        </div>
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-blue-800/60">Phone</span>
                          <span className="text-sm text-blue-950">{lawyer.phone}</span>
                        </div>
                      </div>

                      {/* Buttons */}
                      <div className="flex space-x-2 pt-4 border-t border-blue-100">
                        <button
                          onClick={() => openProfile(lawyer)}
                          className="flex-1 py-2 border-2 border-blue-300 text-blue-950 font-semibold rounded-xl hover:bg-blue-50 transition-colors text-sm"
                        >
                          Profile
                        </button>
                        {['judge', 'court_staff', 'citizen', 'admin'].includes(user?.role) && (
                          <button
                            onClick={() => openBooking(lawyer)}
                            className="flex-1 py-2 bg-blue-950 text-white font-semibold rounded-xl hover:bg-blue-900 transition-colors text-sm"
                          >
                            Book
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Pagination */}
              {pagination.totalPages > 1 && (
                <div className="flex items-center justify-center space-x-2">
                  <button
                    onClick={() => {
                      if (pagination.page > 1) {
                        setFilters({ ...filters, page: pagination.page - 1 });
                      }
                    }}
                    disabled={pagination.page <= 1}
                    className="px-4 py-2 bg-blue-950 text-white rounded-xl hover:bg-blue-900 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Previous
                  </button>

                  <span className="text-blue-950 font-semibold">
                    Page {pagination.page} of {pagination.totalPages}
                  </span>

                  <button
                    onClick={() => {
                      if (pagination.page < pagination.totalPages) {
                        setFilters({ ...filters, page: pagination.page + 1 });
                      }
                    }}
                    disabled={pagination.page >= pagination.totalPages}
                    className="px-4 py-2 bg-blue-950 text-white rounded-xl hover:bg-blue-900 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• PROFILE MODAL â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
      {showProfileModal && selectedLawyer && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="sticky top-0 bg-white border-b border-blue-100 px-6 py-4 flex items-center justify-between">
              <h2 className="text-2xl font-bold text-blue-950">Lawyer Profile</h2>
              <button onClick={closeProfile} className="p-2 hover:bg-blue-50 rounded-lg transition-colors">
                <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6">
              {/* Profile Header */}
              <div className="bg-blue-50 rounded-2xl p-6">
                <h3 className="font-bold text-blue-950 mb-4">{selectedLawyer.name}</h3>
                <div className="space-y-3">
                  <div>
                    <p className="text-xs text-blue-800/60 uppercase tracking-wider font-semibold">Bar Council ID</p>
                    <p className="font-semibold text-blue-950 mt-1">{selectedLawyer.barCouncilId}</p>
                  </div>
                  <div>
                    <p className="text-xs text-blue-800/60 uppercase tracking-wider font-semibold">Specialization</p>
                    <p className="font-semibold text-blue-950 mt-1">{selectedLawyer.specialization}</p>
                  </div>
                </div>
              </div>

              {/* Professional Details */}
              <div className="grid grid-cols-2 gap-4">
                <div className="bg-green-50 rounded-2xl p-4">
                  <p className="text-xs text-green-800/60 uppercase tracking-wider font-semibold">Rating</p>
                  <div className="mt-2">
                    {renderStars(Math.round(selectedLawyer.rating))}
                    <p className="font-bold text-green-950 mt-1">{selectedLawyer.rating.toFixed(1)} / 5.0</p>
                  </div>
                </div>

                <div className="bg-orange-50 rounded-2xl p-4">
                  <p className="text-xs text-orange-800/60 uppercase tracking-wider font-semibold">Hourly Rate</p>
                  <p className="font-bold text-orange-950 text-xl mt-1">LKR {selectedLawyer.hourlyRate?.toLocaleString()}</p>
                </div>

                <div className="bg-purple-50 rounded-2xl p-4">
                  <p className="text-xs text-purple-800/60 uppercase tracking-wider font-semibold">Cases Handled</p>
                  <p className="font-bold text-purple-950 text-xl mt-1">{selectedLawyer.casesHandled}</p>
                </div>

                <div className="bg-blue-50 rounded-2xl p-4">
                  <p className="text-xs text-blue-800/60 uppercase tracking-wider font-semibold">Experience</p>
                  <p className="font-bold text-blue-950 text-lg mt-1">{selectedLawyer.experienceLevel}</p>
                </div>
              </div>

              {/* Contact */}
              <div className="bg-gray-50 rounded-2xl p-6">
                <h4 className="font-bold text-blue-950 mb-4">Contact Information</h4>
                <div className="space-y-3">
                  <div>
                    <p className="text-sm text-gray-600">Email</p>
                    <p className="font-semibold text-gray-900 mt-1">{selectedLawyer.email}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Phone</p>
                    <p className="font-semibold text-gray-900 mt-1">{selectedLawyer.phone}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="sticky bottom-0 bg-blue-50 border-t border-blue-100 px-6 py-4 flex space-x-3">
              {['judge', 'court_staff', 'citizen', 'admin'].includes(user?.role) && (
                <button
                  onClick={() => {
                    closeProfile();
                    openBooking(selectedLawyer);
                  }}
                  className="flex-1 py-3 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors"
                >
                  Book Now
                </button>
              )}
              <button onClick={closeProfile} className="flex-1 py-3 border-2 border-blue-200 text-blue-950 font-bold rounded-xl hover:bg-blue-50 transition-colors">
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• BOOKING MODAL â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
      {showBookingModal && selectedLawyer && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full">
            {/* Modal Header */}
            <div className="bg-white border-b border-blue-100 px-6 py-4 flex items-center justify-between rounded-t-3xl">
              <h2 className="text-2xl font-bold text-blue-950">Book Lawyer</h2>
              <button onClick={closeBooking} className="p-2 hover:bg-blue-50 rounded-lg transition-colors">
                <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4">
              {/* Error */}
              {bookingError && (
                <div className="bg-red-50 border-l-4 border-red-600 text-red-700 p-4 rounded">
                  <p className="font-semibold">{bookingError}</p>
                </div>
              )}

              {/* Success */}
              {bookingSuccess && (
                <div className="bg-green-50 border-l-4 border-green-600 text-green-700 p-4 rounded">
                  <p className="font-semibold">{bookingSuccess}</p>
                </div>
              )}

              {/* Lawyer info */}
              <div className="bg-blue-50 rounded-xl p-4">
                <p className="text-xs text-blue-800/60 uppercase tracking-wider font-semibold">Selected Lawyer</p>
                <p className="font-bold text-blue-950 mt-2">{selectedLawyer.name}</p>
                <p className="text-sm text-blue-800 mt-1">{selectedLawyer.specialization}</p>
              </div>

              {/* Case selection */}
              <div>
                <label className="block text-sm font-semibold text-blue-950 mb-2">
                  Select Case <span className="text-red-600">*</span>
                </label>
                <select
                  value={bookingForm.vault_id}
                  onChange={(e) => setBookingForm({ ...bookingForm, vault_id: e.target.value })}
                  className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 focus:border-blue-950 focus:bg-white focus:outline-none"
                >
                  <option value="">Choose a case...</option>
                  {cases.map((caseItem: any) => (
                    <option key={caseItem._id} value={caseItem.vault_id}>
                      {caseItem.vault_id} â€” {caseItem.fine_id?.violation_name || 'Violation'} â€” LKR {(caseItem.fine_id?.fine_amount || 0).toLocaleString()}
                    </option>
                  ))}
                </select>
              </div>

              {/* Notes */}
              <div>
                <label className="block text-sm font-semibold text-blue-950 mb-2">Notes (Optional)</label>
                <textarea
                  value={bookingForm.notes}
                  onChange={(e) => setBookingForm({ ...bookingForm, notes: e.target.value })}
                  placeholder="Add any notes for the lawyer..."
                  rows={3}
                  className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 placeholder-blue-800/40 focus:border-blue-950 focus:bg-white focus:outline-none resize-none"
                />
              </div>
            </div>

            {/* Modal Footer */}
            <div className="bg-blue-50 border-t border-blue-100 px-6 py-4 flex space-x-3 rounded-b-3xl">
              <button
                onClick={closeBooking}
                disabled={bookingLoading}
                className="flex-1 py-3 border-2 border-blue-200 text-blue-950 font-bold rounded-xl hover:bg-blue-50 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleBookLawyer}
                disabled={bookingLoading || !bookingForm.vault_id}
                className="flex-1 py-3 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors disabled:opacity-50 flex items-center justify-center space-x-2"
              >
                {bookingLoading ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Booking...</span>
                  </>
                ) : (
                  <>
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    <span>Confirm</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
