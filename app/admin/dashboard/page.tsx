'use client';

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
  const [stats, setStats] = useState({
    totalFines: 0,
    totalAmount: 0,
    paidFines: 0,
    pendingFines: 0,
  });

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
    <>
      <main className="min-h-screen bg-gray-100 py-16">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center mb-8">
            <div>
              <h1 className="text-4xl font-bold text-blue-900">
                Welcome, {user?.name}
              </h1>
              <p className="text-gray-600 mt-2">Administrator Dashboard</p>
            </div>
            <button
              onClick={handleLogout}
              className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
            >
              Logout
            </button>
          </div>

          {/* Stats Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <div className="bg-white rounded-lg shadow-lg p-6">
              <p className="text-gray-600 text-sm font-semibold mb-2">Total Fines</p>
              <p className="text-4xl font-bold text-blue-900">{stats.totalFines}</p>
              <p className="text-gray-500 text-xs mt-2">All violations</p>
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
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
                          className={`inline-block px-2 py-1 rounded text-xs font-semibold mt-1 ${
                            fine.status === 'paid'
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
    </>
  );
}
