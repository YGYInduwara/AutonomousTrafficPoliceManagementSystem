'use client';
export const dynamic = 'force-dynamic';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Link from 'next/link';

export default function AdminDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [fines, setFines] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [stats, setStats] = useState({
    totalFines: 0,
    totalAmount: 0,
    paidFines: 0,
    pendingFines: 0,
  });
  const [dashboardStats, setDashboardStats] = useState<{
    totalPoliceOfficers: number;
    totalFines: number;
    activeDuties: number;
    activeOfficers: { _id: string; name: string; badgeNumber?: string; phone?: string; mobileNumber?: string; status?: string }[];
  } | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);

  const menuItems = [
    { name: 'Dashboard', href: '/admin/dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6', active: true },
    { name: 'Manage Officers', href: '/admin/policemans', icon: 'M12 4.354a4 4 0 110 5.292M15 21H3a6 6 0 010-12h12a6 6 0 010 12z' },
    { name: 'Manage Lawyers', href: '/admin/lawyers', icon: 'M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3' },
    { name: 'Manage Fines', href: '/admin/fines', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
    { name: 'All Fines', href: '/admin/all-fines', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
    { name: 'Violation Map', href: '/admin/locations', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z' },
    { name: 'Duty Assignments', href: '/admin/duty-assignments', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' },
  ];

  useEffect(() => {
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
        fetchFines(token);
        fetchDashboardStats();
      } catch (error) {
        router.push('/login');
      }
    };

    checkAuth();
  }, [router]);

  const fetchFines = async (token: string) => {
    try {
      const response = await axios.get('/api/fines', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const finesList = response.data.fines;
      setFines(finesList);

      const total = finesList.length;
      const totalAmount = finesList.reduce(
        (sum: number, f: any) => sum + parseFloat(f.fine_amount),
        0
      );
      const paid = finesList.filter((f: any) => f.status === 'paid').length;
      const pending = finesList.filter(
        (f: any) => f.status === 'issued' || f.status === 'pending'
      ).length;

      setStats({
        totalFines: total,
        totalAmount,
        paidFines: paid,
        pendingFines: pending,
      });
    } catch (err: any) {
      console.error('Fetch fines error:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchDashboardStats = async () => {
    try {
      const res = await fetch('/api/admin/dashboard-stats');
      const data = await res.json();
      if (data.success) {
        setDashboardStats(data);
      }
    } catch (err) {
      console.error('Dashboard stats error:', err);
    } finally {
      setStatsLoading(false);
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
          <p className="text-blue-950 font-semibold">Loading dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside className={`${sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } fixed left-0 top-0 h-screen w-64 bg-blue-950 text-white shadow-lg transition-transform duration-300 z-40 lg:translate-x-0 lg:relative lg:w-64`}>
        <div className="p-6 border-b border-blue-800">
          <h1 className="text-2xl font-bold">Admin Panel</h1>
          <p className="text-blue-200 text-sm">Traffic Management System</p>
        </div>
        <nav className="p-6 space-y-2">
          {menuItems.map((item, index) => (
            <Link
              key={index}
              href={item.href}
              className={`flex items-center space-x-3 px-4 py-3 rounded-lg transition ${item.active
                ? 'bg-blue-800 text-white'
                : 'text-blue-100 hover:bg-blue-800'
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

      {/* Mobile Sidebar Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-30 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        ></div>
      )}

      {/* Main Content */}
      <main className="flex-1 overflow-auto">
        <div className="p-8">
          {/* Top Navigation Bar */}
          <div className="flex items-center justify-between mb-8">
            <div className="flex-1">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="lg:hidden p-2 rounded-lg bg-white shadow hover:shadow-lg transition"
              >
                <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <div className="mt-4">
                <h1 className="text-4xl font-bold text-blue-900">
                  Welcome, {user?.name}
                </h1>
                <p className="text-gray-600 mt-2">Administrator Dashboard</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
            >
              Logout
            </button>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
            <div className="bg-white rounded-lg shadow-lg p-6">
              <p className="text-gray-600 text-sm font-semibold mb-2">Police Officers</p>
              <p className="text-4xl font-bold text-blue-900">
                {statsLoading ? '...' : dashboardStats?.totalPoliceOfficers ?? 0}
              </p>
              <p className="text-gray-500 text-xs mt-2">Registered officers</p>
            </div>

            <div className="bg-white rounded-lg shadow-lg p-6">
              <p className="text-gray-600 text-sm font-semibold mb-2">Total Fines</p>
              <p className="text-4xl font-bold text-blue-900">{stats.totalFines}</p>
              <p className="text-gray-500 text-xs mt-2">All violations</p>
            </div>

            <div className="bg-white rounded-lg shadow-lg p-6">
              <p className="text-gray-600 text-sm font-semibold mb-2">Active Duties</p>
              <p className="text-4xl font-bold text-indigo-600">
                {statsLoading ? '...' : dashboardStats?.activeDuties ?? 0}
              </p>
              <p className="text-gray-500 text-xs mt-2">Patrol zones assigned</p>
            </div>

            <div className="bg-white rounded-lg shadow-lg p-6">
              <p className="text-gray-600 text-sm font-semibold mb-2">Total Revenue</p>
              <p className="text-4xl font-bold text-green-600">
                LKR {(stats.totalAmount / 100000).toFixed(1)}K
              </p>
              <p className="text-gray-500 text-xs mt-2">Total fine value</p>
            </div>

            <div className="bg-white rounded-lg shadow-lg p-6">
              <p className="text-gray-600 text-sm font-semibold mb-2">Paid Fines</p>
              <p className="text-4xl font-bold text-green-600">{stats.paidFines}</p>
              <p className="text-gray-500 text-xs mt-2">Payment completed</p>
            </div>

            <div className="bg-white rounded-lg shadow-lg p-6">
              <p className="text-gray-600 text-sm font-semibold mb-2">Pending</p>
              <p className="text-4xl font-bold text-yellow-600">
                {stats.pendingFines}
              </p>
              <p className="text-gray-500 text-xs mt-2">Awaiting payment</p>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
            <Link
              href="/admin/policemans"
              className="bg-blue-950 text-white rounded-lg shadow-lg p-6 hover:shadow-xl transition"
            >
              <h3 className="text-lg font-bold mb-2">Manage Officers</h3>
              <p className="text-sm opacity-90">
                Create, update, and manage police officers
              </p>
            </Link>

            <Link
              href="/admin/fines"
              className="bg-blue-950 text-white rounded-lg shadow-lg p-6 hover:shadow-xl transition"
            >
              <h3 className="text-lg font-bold mb-2">Manage Fines</h3>
              <p className="text-sm opacity-90">
                Edit and delete fine records with officer info
              </p>
            </Link>

            <Link
              href="/admin/all-fines"
              className="bg-blue-950 text-white rounded-lg shadow-lg p-6 hover:shadow-xl transition"
            >
              <h3 className="text-lg font-bold mb-2">View All Fines</h3>
              <p className="text-sm opacity-90">
                Review all recorded violations and payments
              </p>
            </Link>

            <Link
              href="/admin/locations"
              className="bg-blue-950 text-white rounded-lg shadow-lg p-6 hover:shadow-xl transition"
            >
              <h3 className="text-lg font-bold mb-2">Violation Map</h3>
              <p className="text-sm opacity-90">
                View all violations on an interactive map
              </p>
            </Link>

            <Link
              href="/admin/duty-assignments"
              className="bg-blue-950 text-white rounded-lg shadow-lg p-6 hover:shadow-xl transition"
            >
              <h3 className="text-lg font-bold mb-2">Duty Assignments</h3>
              <p className="text-sm opacity-90">
                Assign officers to high-risk areas and send SMS notifications
              </p>
            </Link>
          </div>

          {/* Available Officers */}
          <div className="bg-white rounded-lg shadow-lg p-6 mb-8">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-2xl font-bold text-blue-900">Available Officers</h2>
                <p className="text-gray-500 text-sm mt-1">Officers currently active in the system</p>
              </div>
              <span className="inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold bg-green-100 text-green-800">
                <span className="w-2 h-2 bg-green-500 rounded-full mr-2 animate-pulse"></span>
                {dashboardStats?.activeOfficers?.length ?? 0} Online
              </span>
            </div>

            {statsLoading ? (
              <div className="flex items-center justify-center py-12">
                <div className="w-8 h-8 border-4 border-blue-950 border-t-transparent rounded-full animate-spin"></div>
              </div>
            ) : !dashboardStats?.activeOfficers?.length ? (
              <div className="text-center py-12">
                <svg className="w-16 h-16 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                </svg>
                <p className="text-gray-500 font-medium">No active officers at the moment</p>
                <p className="text-gray-400 text-sm mt-1">Officers will appear here once they are activated</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="text-left text-xs font-semibold text-gray-500 uppercase tracking-wider border-b border-gray-200">
                      <th className="pb-3 pr-4">#</th>
                      <th className="pb-3 pr-4">Officer Name</th>
                      <th className="pb-3 pr-4">Badge Number</th>
                      <th className="pb-3 pr-4">Phone</th>
                      <th className="pb-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {dashboardStats.activeOfficers.map((officer, idx) => (
                      <tr key={officer._id} className="hover:bg-gray-50 transition">
                        <td className="py-3 pr-4 text-sm text-gray-500">{idx + 1}</td>
                        <td className="py-3 pr-4">
                          <div className="flex items-center space-x-3">
                            <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center">
                              <span className="text-blue-950 font-bold text-sm">{officer.name?.charAt(0)?.toUpperCase()}</span>
                            </div>
                            <span className="font-medium text-blue-900">{officer.name}</span>
                          </div>
                        </td>
                        <td className="py-3 pr-4 font-mono text-sm text-gray-700">{officer.badgeNumber || '—'}</td>
                        <td className="py-3 pr-4 text-sm text-gray-600">{officer.mobileNumber || officer.phone || 'N/A'}</td>
                        <td className="py-3">
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-100 text-green-800">
                            <span className="w-1.5 h-1.5 bg-green-500 rounded-full mr-1.5"></span>
                            Active
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Recent Activity */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-lg shadow-lg p-6">
              <h2 className="text-2xl font-bold text-blue-900 mb-4">Recent Violations</h2>
              {fines.length === 0 ? (
                <p className="text-gray-500">No violations recorded</p>
              ) : (
                <div className="space-y-3">
                  {fines.slice(0, 8).map((fine, idx) => (
                    <div
                      key={idx}
                      className="flex justify-between items-center p-4 bg-gray-50 rounded-lg hover:bg-gray-100 transition"
                    >
                      <div>
                        <p className="font-semibold text-blue-900">
                          {fine.vehicle_number}
                        </p>
                        <p className="text-sm text-gray-600 font-mono">
                          {fine.nic}
                        </p>
                        <p className="text-xs text-gray-500">
                          {new Date(fine.recorded_at).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="font-bold text-red-600">
                          LKR {parseFloat(fine.fine_amount).toFixed(0)}
                        </p>
                        <span
                          className={`inline-block px-2 py-1 rounded text-xs font-semibold mt-1 ${fine.status === 'paid'
                            ? 'bg-green-100 text-green-800'
                            : fine.status === 'issued'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-yellow-100 text-yellow-800'
                            }`}
                        >
                          {fine.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Summary Cards */}
            <div className="space-y-4">
              <div className="bg-gradient-to-br from-green-600 to-green-700 text-white rounded-lg shadow-lg p-6">
                <p className="text-sm opacity-90 mb-2">Collection Rate</p>
                <p className="text-3xl font-bold">
                  {stats.totalFines > 0
                    ? ((stats.paidFines / stats.totalFines) * 100).toFixed(1)
                    : 0}
                  %
                </p>
              </div>

              <div className="bg-gradient-to-br from-blue-600 to-blue-700 text-white rounded-lg shadow-lg p-6">
                <p className="text-sm opacity-90 mb-2">Avg Fine Amount</p>
                <p className="text-3xl font-bold">
                  LKR{' '}
                  {stats.totalFines > 0
                    ? (stats.totalAmount / stats.totalFines).toFixed(0)
                    : 0}
                </p>
              </div>

              <div className="bg-white rounded-lg shadow-lg p-6">
                <p className="text-sm text-gray-600 font-semibold mb-2">
                  Outstanding
                </p>
                <p className="text-2xl font-bold text-red-600">
                  LKR{' '}
                  {(
                    stats.totalAmount -
                    fines
                      .filter((f) => f.status === 'paid')
                      .reduce((sum, f) => sum + parseFloat(f.fine_amount), 0)
                  ).toFixed(0)}
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
