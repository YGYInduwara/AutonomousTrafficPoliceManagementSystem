'use client';
export const dynamic = 'force-dynamic';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import Header from '@/components/Header';
import Footer from '@/components/Footer';
import Link from 'next/link';

export default function AllFinesPage() {
  const router = useRouter();
  const [fines, setFines] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedFine, setSelectedFine] = useState<any>(null);
  const [filterStatus, setFilterStatus] = useState('all');

  const [sidebarOpen, setSidebarOpen] = useState(false);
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

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'issued':
        return 'bg-blue-100 text-blue-800';
      case 'paid':
        return 'bg-green-100 text-green-800';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'disputed':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };
const menuItems = [
    { name: 'Dashboard', href: '/admin/dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6'},
    { name: 'Manage Officers', href: '/admin/policemans', icon: 'M12 4.354a4 4 0 110 5.292M15 21H3a6 6 0 010-12h12a6 6 0 010 12z' },
    { name: 'Manage Lawyers', href: '/admin/lawyers', icon: 'M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3' },
    { name: 'Manage Fines', href: '/admin/fines', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
    { name: 'All Fines', href: '/admin/all-fines', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z', active: true  },
    { name: 'Violation Map', href: '/admin/locations', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z' },
    { name: 'Duty Assignments', href: '/admin/duty-assignments', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' },
  ];
  const filteredFines =
    filterStatus === 'all'
      ? fines
      : fines.filter((f) => f.status === filterStatus);

  const totalFiltered = filteredFines.reduce(
    (sum, f) => sum + parseFloat(f.fine_amount),
    0
  );

  return (
    < div className="min-h-screen flex flex-row">
<aside className={`${
        sidebarOpen ? 'translate-x-0' : '-translate-x-full'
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
              className={`flex items-center space-x-3 px-4 py-3 rounded-lg transition ${
                item.active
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
      <main className="min-h-screen bg-gray-100 py-16">
        <div className=" mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-white rounded-lg shadow-lg p-8">
            <div className="flex justify-between items-center mb-6">
              <div>
                <h1 className="text-3xl font-bold text-blue-900">All Fines</h1>
                <p className="text-gray-600 mt-1">
                  Total Records: {filteredFines.length} | Total Amount: LKR{' '}
                  {totalFiltered.toFixed(0)}
                </p>
              </div>
            </div>

            {/* Filters */}
            <div className="mb-6 flex gap-2 flex-wrap">
              {['all', 'issued', 'paid', 'pending', 'disputed'].map((status) => (
                <button
                  key={status}
                  onClick={() => setFilterStatus(status)}
                  className={`px-4 py-2 rounded-lg font-semibold transition ${
                    filterStatus === status
                      ? 'bg-blue-900 text-white'
                      : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                  }`}
                >
                  {status.charAt(0).toUpperCase() + status.slice(1)}
                </button>
              ))}
            </div>

            {loading ? (
              <div className="text-center py-8">
                <p className="text-gray-500">Loading fines...</p>
              </div>
            ) : filteredFines.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-gray-500">No fines found</p>
              </div>
            ) : (
              <>
                {/* Desktop view */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full border-collapse">
                    <thead>
                      <tr className="bg-blue-900 text-white">
                        <th className="p-3 text-left">NIC</th>
                        <th className="p-3 text-left">Vehicle</th>
                        <th className="p-3 text-left">Violation</th>
                        <th className="p-3 text-left">Phone</th>
                        <th className="p-3 text-right">Amount (LKR)</th>
                        <th className="p-3 text-left">Status</th>
                        <th className="p-3 text-left">Date</th>
                        <th className="p-3 text-center">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredFines.map((fine, idx) => (
                        <tr key={idx} className="border-b hover:bg-gray-50">
                          <td className="p-3 font-mono text-sm">{fine.nic}</td>
                          <td className="p-3 font-semibold">{fine.vehicle_number}</td>
                          <td className="p-3 text-sm">{fine.violation}</td>
                          <td className="p-3 text-sm">{fine.phone}</td>
                          <td className="p-3 text-right font-bold text-red-600">
                            LKR {parseFloat(fine.fine_amount).toFixed(2)}
                          </td>
                          <td className="p-3">
                            <span
                              className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(
                                fine.status
                              )}`}
                            >
                              {fine.status}
                            </span>
                          </td>
                          <td className="p-3 text-sm">
                            {new Date(fine.recorded_at).toLocaleDateString()}
                          </td>
                          <td className="p-3 text-center">
                            <button
                              onClick={() => setSelectedFine(fine)}
                              className="text-blue-600 hover:underline text-sm"
                            >
                              Details
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Mobile view */}
                <div className="md:hidden space-y-4">
                  {filteredFines.map((fine, idx) => (
                    <div
                      key={idx}
                      className="bg-gray-50 p-4 rounded-lg border border-gray-200 cursor-pointer hover:shadow-md transition"
                      onClick={() => setSelectedFine(fine)}
                    >
                      <div className="flex justify-between items-start mb-3">
                        <div>
                          <p className="font-bold text-blue-900">
                            {fine.vehicle_number}
                          </p>
                          <p className="text-sm text-gray-600 font-mono">
                            {fine.nic}
                          </p>
                        </div>
                        <span
                          className={`px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(
                            fine.status
                          )}`}
                        >
                          {fine.status}
                        </span>
                      </div>
                      <p className="text-sm mb-2">{fine.violation}</p>
                      <div className="flex justify-between items-center">
                        <p className="text-sm text-gray-600">
                          {new Date(fine.recorded_at).toLocaleDateString()}
                        </p>
                        <p className="font-bold text-red-600">
                          LKR {parseFloat(fine.fine_amount).toFixed(2)}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Detail Modal */}
          {selectedFine && (
            <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
              <div className="bg-white rounded-lg p-8 max-w-md w-full">
                <h2 className="text-2xl font-bold text-blue-900 mb-4">
                  Fine Details
                </h2>

                <div className="space-y-3 mb-6">
                  <div>
                    <p className="text-sm text-gray-600">NIC</p>
                    <p className="font-semibold text-blue-900">{selectedFine.nic}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Vehicle Number</p>
                    <p className="font-semibold text-blue-900">
                      {selectedFine.vehicle_number}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Phone</p>
                    <p className="font-semibold text-blue-900">{selectedFine.phone}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Violation</p>
                    <p className="font-semibold text-blue-900">{selectedFine.violation}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Fine Amount</p>
                    <p className="font-bold text-2xl text-red-600">
                      LKR {parseFloat(selectedFine.fine_amount).toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Status</p>
                    <span
                      className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${getStatusColor(
                        selectedFine.status
                      )}`}
                    >
                      {selectedFine.status}
                    </span>
                  </div>
                  {selectedFine.location_address && (
                    <div>
                      <p className="text-sm text-gray-600">Location</p>
                      <p className="text-sm text-blue-900">
                        {selectedFine.location_address}
                      </p>
                    </div>
                  )}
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
    </div>
  );
}
