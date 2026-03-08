'use client';
export const dynamic = 'force-dynamic';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import Link from 'next/link';

interface PendingOfficer {
  _id: string;
  name: string;
  nic: string;
  mobileNumber?: string;
  phone?: string;
  createdAt: string;
}

export default function AdminPolicemans() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [pendingOfficers, setPendingOfficers] = useState<PendingOfficer[]>([]);
  const [loading, setLoading] = useState(true);
  const [approvingId, setApprovingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const menuItems = [
    { name: 'Dashboard', href: '/admin/dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
    { name: 'Manage Officers', href: '/admin/policemans', icon: 'M12 4.354a4 4 0 110 5.292M15 21H3a6 6 0 010-12h12a6 6 0 010 12z', active: true },
    { name: 'Manage Lawyers', href: '/admin/lawyers', icon: 'M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3' },
    { name: 'Manage Fines', href: '/admin/fines', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
    { name: 'All Fines', href: '/admin/all-fines', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
    { name: 'Violation Map', href: '/admin/locations', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z' },
  ];

  useEffect(() => {
    checkAuth();
  }, []);

  // Auto-dismiss toast after 4 seconds
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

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
      fetchPendingOfficers(token);
    } catch (error) {
      router.push('/login');
    }
  };

  const fetchPendingOfficers = async (token: string) => {
    try {
      const response = await axios.get('/api/admin/pending-officers', {
        headers: { Authorization: `Bearer ${token}` },
      });
      setPendingOfficers(response.data.officers);
    } catch (err: any) {
      console.error('Failed to fetch pending officers:', err);
      setToast({ message: 'Failed to load pending requests.', type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (officerId: string) => {
    const token = localStorage.getItem('token');
    if (!token) return;

    setApprovingId(officerId);

    try {
      await axios.patch(
        '/api/admin/approve-officer',
        { _id: officerId },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      // Remove approved officer from list without refresh
      setPendingOfficers((prev) => prev.filter((o) => o._id !== officerId));
      setToast({ message: 'Officer Approved & SMS Credentials Sent!', type: 'success' });
    } catch (err: any) {
      setToast({
        message: err.response?.data?.error || 'Approval failed. Please try again.',
        type: 'error',
      });
    } finally {
      setApprovingId(null);
    }
  };

  /* ── Sidebar JSX (reused in loading + main) ── */
  const SidebarContent = (
    <aside
      className={`${sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } fixed left-0 top-0 h-screen w-64 bg-blue-950 text-white shadow-lg transition-transform duration-300 z-40 lg:translate-x-0 lg:relative`}
    >
      <div className="p-6 border-b border-blue-800">
        <h1 className="text-2xl font-bold">Admin Panel</h1>
        <p className="text-blue-200 text-sm">Traffic Management System</p>
      </div>
      <nav className="p-6 space-y-2">
        {menuItems.map((item, index) => (
          <Link
            key={index}
            href={item.href}
            className={`flex items-center space-x-3 px-4 py-3 rounded-lg transition ${item.active ? 'bg-blue-800 text-white' : 'text-blue-100 hover:bg-blue-800'
              }`}
          >
            <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 24 24">
              <path d={item.icon} />
            </svg>
            <span className="font-medium">{item.name}</span>
          </Link>
        ))}
      </nav>
    </aside>
  );

  if (loading) {
    return (
      <div className="flex h-screen bg-gray-50">
        {SidebarContent}
        <main className="flex-1 overflow-auto flex items-center justify-center">
          <div className="text-center">
            <div className="w-16 h-16 border-4 border-blue-950 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
            <p className="text-blue-950 font-semibold">Loading pending requests...</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {SidebarContent}

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-30 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <main className="flex-1 overflow-auto bg-gray-100 py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="mb-8">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
              <div>
                <Link
                  href="/admin/dashboard"
                  className="inline-flex items-center text-blue-950 hover:text-blue-900 mb-4 text-sm font-semibold"
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                  </svg>
                  Back to Dashboard
                </Link>
                <h1 className="text-4xl font-bold text-blue-900">Pending Approvals</h1>
                <p className="text-gray-600 mt-2">
                  Review and approve police officer access requests
                </p>
              </div>
              <div className="mt-6 sm:mt-0 flex items-center space-x-2 bg-amber-50 border border-amber-200 rounded-lg px-5 py-3">
                <svg className="w-5 h-5 text-amber-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="text-amber-800 font-semibold text-sm">
                  {pendingOfficers.length} Pending
                </span>
              </div>
            </div>
          </div>

          {/* Stats Card */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
            <div className="bg-white rounded-lg shadow-sm p-6 flex items-center space-x-4">
              <div className="w-12 h-12 bg-amber-100 rounded-xl flex items-center justify-center">
                <svg className="w-6 h-6 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <p className="text-gray-600 text-sm font-semibold">Pending Requests</p>
                <p className="text-3xl font-bold text-amber-600">{pendingOfficers.length}</p>
              </div>
            </div>
            <div className="bg-white rounded-lg shadow-sm p-6 flex items-center space-x-4">
              <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <div>
                <p className="text-gray-600 text-sm font-semibold">Approval Action</p>
                <p className="text-sm text-gray-500 mt-1">Approve to auto-generate Badge ID &amp; PIN via SMS</p>
              </div>
            </div>
          </div>

          {/* Table */}
          <div className="bg-white rounded-lg shadow-sm overflow-hidden">
            {pendingOfficers.length === 0 ? (
              <div className="p-12 text-center">
                <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-5">
                  <svg className="w-10 h-10 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">All Caught Up!</h3>
                <p className="text-gray-500 max-w-sm mx-auto">
                  No pending officer access requests at the moment. New requests will appear here automatically.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50">
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">
                        Full Name
                      </th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">
                        NIC
                      </th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">
                        Mobile Number
                      </th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">
                        Requested
                      </th>
                      <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900">
                        Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {pendingOfficers.map((officer) => (
                      <tr key={officer._id} className="hover:bg-gray-50 transition">
                        <td className="px-6 py-4 text-sm">
                          <div className="flex items-center">
                            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center mr-3">
                              <span className="text-blue-950 font-bold text-sm">
                                {officer.name.charAt(0).toUpperCase()}
                              </span>
                            </div>
                            <span className="font-medium text-gray-900">{officer.name}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600 font-mono">
                          {officer.nic || 'N/A'}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600">
                          {officer.mobileNumber || officer.phone || 'N/A'}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500">
                          {new Date(officer.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 text-sm text-right">
                          <button
                            onClick={() => handleApprove(officer._id)}
                            disabled={approvingId === officer._id}
                            className="inline-flex items-center px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition font-semibold text-sm disabled:opacity-60 disabled:cursor-not-allowed"
                          >
                            {approvingId === officer._id ? (
                              <>
                                <svg className="w-4 h-4 animate-spin mr-2" fill="none" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"></path>
                                </svg>
                                Approving…
                              </>
                            ) : (
                              <>
                                <svg className="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                                Approve
                              </>
                            )}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 animate-[slideIn_0.3s_ease-out]">
          <div
            className={`flex items-center space-x-3 px-5 py-4 rounded-xl shadow-2xl text-white font-medium ${toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'
              }`}
          >
            <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {toast.type === 'success' ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              )}
            </svg>
            <span>{toast.message}</span>
            <button onClick={() => setToast(null)} className="ml-2 hover:opacity-80">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
      )}

      <style jsx>{`
        @keyframes slideIn {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
      `}</style>
    </div>
  );
}
