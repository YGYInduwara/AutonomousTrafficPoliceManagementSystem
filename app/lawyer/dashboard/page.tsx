'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface Vault {
  _id: string;
  vault_id: string;
  status: string;
  citizen_decision: string;
  fine_id: {
    violation_name: string;
    fine_amount: number;
    status: string;
  };
  citizen_id?: { name: string; nic: string; email: string };
  opened_at: string;
}

export default function LawyerDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [vaults, setVaults] = useState<Vault[]>([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');

    if (!token || !userData) {
      router.push('/login');
      return;
    }

    try {
      const parsedUser = JSON.parse(userData);
      if (parsedUser.role !== 'lawyer') {
        router.push('/login');
        return;
      }
      setUser(parsedUser);
      fetchCases(token);
    } catch {
      router.push('/login');
    }
  }, [router]);

  const fetchCases = async (token: string) => {
    try {
      const res = await fetch('/api/vaults', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setVaults(data.vaults || []);
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/login');
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'open': return 'bg-blue-100 text-blue-700';
      case 'under_review': return 'bg-yellow-100 text-yellow-700';
      case 'escalated_to_court': return 'bg-orange-100 text-orange-700';
      case 'closed': return 'bg-gray-100 text-gray-600';
      case 'archived': return 'bg-slate-100 text-slate-600';
      default: return 'bg-gray-100 text-gray-600';
    }
  };

  const activeCases = vaults.filter(v => !['closed', 'archived'].includes(v.status));
  const closedCases = vaults.filter(v => ['closed', 'archived'].includes(v.status));

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 w-72 bg-blue-950 flex flex-col z-50 transform ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 transition-transform duration-300`}
      >
        <div className="p-6 border-b border-white/10">
          <Link href="/lawyer/dashboard" className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center overflow-hidden"><img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" /></div>
            <div>
              <span className="text-white font-bold text-xl block">ATPMS</span>
              <span className="text-blue-200/60 text-xs">Lawyer Portal</span>
            </div>
          </Link>
        </div>

        {/* User info */}
        <div className="p-6 border-b border-white/10">
          <div className="flex items-center space-x-3">
            <div className="w-12 h-12 bg-blue-800 rounded-full flex items-center justify-center">
              <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
              </svg>
            </div>
            <div>
              <div className="text-white font-semibold">{user?.name}</div>
              <div className="text-blue-200/60 text-sm">Lawyer</div>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <Link href="/lawyer/dashboard" className="flex items-center space-x-3 px-4 py-3 rounded-xl bg-white/10 text-white font-semibold">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
            <span>Dashboard</span>
          </Link>
          <Link href="/lawyer/marketplace" className="flex items-center space-x-3 px-4 py-3 rounded-xl text-blue-200/70 hover:bg-white/10 transition-colors">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
            </svg>
            <span>Marketplace</span>
          </Link>
        </nav>

        <div className="p-4 border-t border-white/10">
          <button
            onClick={handleLogout}
            className="w-full flex items-center space-x-2 px-4 py-3 bg-red-600/20 hover:bg-red-600/40 text-red-200 rounded-xl transition-colors font-medium"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Main content */}
      <main className="flex-1 lg:ml-72">
        <header className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm px-6 py-4 flex items-center justify-between">
          <div className="flex items-center space-x-4">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-blue-50">
              <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div>
              <h1 className="text-2xl font-black text-blue-950">Lawyer Dashboard</h1>
              <p className="text-sm text-gray-500">Welcome back, {user?.name}</p>
            </div>
          </div>
        </header>

        <div className="p-6">
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-white rounded-2xl p-5 shadow-sm border-l-4 border-blue-500">
              <p className="text-sm text-gray-500">Total Cases</p>
              <p className="text-3xl font-black text-blue-950">{vaults.length}</p>
            </div>
            <div className="bg-white rounded-2xl p-5 shadow-sm border-l-4 border-green-500">
              <p className="text-sm text-gray-500">Active Cases</p>
              <p className="text-3xl font-black text-green-700">{activeCases.length}</p>
            </div>
            <div className="bg-white rounded-2xl p-5 shadow-sm border-l-4 border-gray-400">
              <p className="text-sm text-gray-500">Closed Cases</p>
              <p className="text-3xl font-black text-gray-600">{closedCases.length}</p>
            </div>
          </div>

          {/* Profile card */}
          <div className="bg-white rounded-2xl shadow-sm p-6 mb-6">
            <h2 className="text-lg font-bold text-blue-950 mb-4">My Profile</h2>
            <div className="grid grid-cols-2 md:grid-cols-3 gap-4 text-sm">
              <div>
                <p className="text-gray-500">Name</p>
                <p className="font-semibold text-gray-900">{user?.name || 'â€”'}</p>
              </div>
              <div>
                <p className="text-gray-500">Email</p>
                <p className="font-semibold text-gray-900">{user?.email || 'â€”'}</p>
              </div>
              <div>
                <p className="text-gray-500">Bar Council ID</p>
                <p className="font-semibold text-gray-900">{user?.barCouncilId || 'â€”'}</p>
              </div>
              <div>
                <p className="text-gray-500">Specialization</p>
                <p className="font-semibold text-gray-900">{user?.specialization || 'â€”'}</p>
              </div>
              <div>
                <p className="text-gray-500">Phone</p>
                <p className="font-semibold text-gray-900">{user?.phone || 'â€”'}</p>
              </div>
              <div>
                <p className="text-gray-500">Rating</p>
                <p className="font-semibold text-gray-900">{user?.rating ? `${user.rating.toFixed(1)} / 5.0` : 'â€”'}</p>
              </div>
            </div>
          </div>

          {/* Assigned cases */}
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
              <h2 className="text-lg font-bold text-blue-950">Assigned Cases</h2>
              <Link href="/lawyer/marketplace" className="text-sm font-semibold text-blue-600 hover:underline">
                Find More Cases â†’
              </Link>
            </div>

            {loading ? (
              <div className="flex justify-center py-16">
                <div className="w-10 h-10 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : vaults.length === 0 ? (
              <div className="text-center py-16">
                <svg className="w-14 h-14 mx-auto mb-4 text-gray-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                <p className="text-gray-500 font-medium">No cases assigned yet</p>
                <p className="text-gray-400 text-sm mt-1">Clients can find and book you from the marketplace</p>
                <Link href="/lawyer/marketplace" className="inline-block mt-4 px-4 py-2 bg-blue-950 text-white text-sm font-semibold rounded-xl hover:bg-blue-900 transition-colors">
                  View Marketplace
                </Link>
              </div>
            ) : (
              <table className="w-full">
                <thead className="bg-blue-50">
                  <tr>
                    <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Vault ID</th>
                    <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Client</th>
                    <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Violation</th>
                    <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Fine Amount</th>
                    <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Status</th>
                    <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Date</th>
                    <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Chat</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {vaults.map(v => (
                    <tr key={v._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 font-bold text-blue-950 font-mono text-sm">{v.vault_id}</td>
                      <td className="px-6 py-4">
                        <div className="font-medium text-gray-900">{v.citizen_id?.name || 'â€”'}</div>
                        <div className="text-xs text-gray-500">{v.citizen_id?.nic || ''}</div>
                      </td>
                      <td className="px-6 py-4 text-gray-700 text-sm">{v.fine_id?.violation_name || 'â€”'}</td>
                      <td className="px-6 py-4 font-bold text-red-600">
                        LKR {v.fine_id?.fine_amount?.toLocaleString() || 'â€”'}
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-1 text-xs font-semibold rounded-full capitalize ${getStatusColor(v.status)}`}>
                          {v.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-500">
                        {new Date(v.opened_at).toLocaleDateString('en-LK', { year: 'numeric', month: 'short', day: 'numeric' })}
                      </td>
                      <td className="px-6 py-4">
                        <Link
                          href={`/lawyer/chat/${v.vault_id}`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg transition-colors"
                        >
                          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                          </svg>
                          Chat
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
