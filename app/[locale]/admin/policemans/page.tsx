'use client';
export const dynamic = 'force-dynamic';

import { use } from 'react';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import Link from 'next/link';
import AdminSidebar from '@/components/AdminSidebar';

interface Policeman {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  role: string;
  department?: string;
  branch?: string;
  createdAt: string;
  bank_account?: {
    bank_name?: string;
    account_number?: string;
    account_holder?: string;
    branch?: string;
  };
  status: string;
  banExpiresAt?: string;
  banReason?: string;
}

export default function AdminPolicemans({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  const router = useRouter();
  const [policemans, setPolicemans] = useState<Policeman[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showBanModal, setShowBanModal] = useState(false);
  const [selectedPoliceman, setSelectedPoliceman] = useState<Policeman | null>(null);

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
  });
  const [bankForm, setBankForm] = useState({
    bank_name: '',
    account_number: '',
    account_holder: '',
    branch: '',
  });
  const [banForm, setBanForm] = useState({
    duration: '1M',
    reason: '',
  });
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');
  const [formLoading, setFormLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');

  const [sidebarOpen, setSidebarOpen] = useState(false);

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push(`/${locale}/login`);
  };

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');

    if (!token || !userData) {
      router.push(`/${locale}/login`);
      return;
    }

    try {
      const parsedUser = JSON.parse(userData);
      if (parsedUser.role !== 'admin') {
        router.push(`/${locale}/login`);
        return;
      }
      setUser(parsedUser);
      fetchPolicemans(token);
    } catch (error) {
      router.push(`/${locale}/login`);
    }
  };

  const fetchPolicemans = async (token: string) => {
    try {
      const response = await axios.get('/api/admin/policemans', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      setPolicemans(response.data.policemans);
    } catch (err: any) {
      console.error('Failed to fetch policemans:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateOpen = () => {
    setFormData({ name: '', email: '', phone: '', password: '' });
    setFormError('');
    setFormSuccess('');
    setShowCreateModal(true);
  };

  const handleEditOpen = (policeman: Policeman) => {
    setSelectedPoliceman(policeman);
    setFormData({
      name: policeman.name,
      email: policeman.email,
      phone: policeman.phone || '',
      password: '',
    });
    setBankForm({
      bank_name: policeman.bank_account?.bank_name || '',
      account_number: policeman.bank_account?.account_number || '',
      account_holder: policeman.bank_account?.account_holder || '',
      branch: policeman.bank_account?.branch || '',
    });
    setFormError('');
    setFormSuccess('');
    setShowEditModal(true);
  };

  const handleDeleteOpen = (policeman: Policeman) => {
    setSelectedPoliceman(policeman);
    setShowDeleteModal(true);
  };

  const handleBanOpen = (policeman: Policeman) => {
    setSelectedPoliceman(policeman);
    setBanForm({ duration: '1M', reason: '' });
    setFormError('');
    setFormSuccess('');
    setShowBanModal(true);
  };

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (!formData.name || !formData.email || !formData.password) {
      setFormError('Name, email, and password are required');
      return;
    }

    setFormLoading(true);

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post('/api/police/create', formData, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setFormSuccess(`Police officer ${response.data.user.name} created successfully!`);
      setFormData({ name: '', email: '', phone: '', password: '' });

      setTimeout(() => {
        setShowCreateModal(false);
        fetchPolicemans(token!);
      }, 1500);
    } catch (err: any) {
      setFormError(err.response?.data?.error || 'Failed to create police officer');
    } finally {
      setFormLoading(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (!formData.name || !formData.email) {
      setFormError('Name and email are required');
      return;
    }

    setFormLoading(true);

    try {
      const token = localStorage.getItem('token');
      const updateData: any = {
        name: formData.name,
        email: formData.email,
        phone: formData.phone,
        bank_account: {
          bank_name: bankForm.bank_name.trim(),
          account_number: bankForm.account_number.trim(),
          account_holder: bankForm.account_holder.trim(),
          branch: bankForm.branch.trim(),
        },
      };

      if (formData.password) {
        updateData.password = formData.password;
      }

      const response = await axios.put(
        `/api/admin/policemans/${selectedPoliceman?._id}`,
        updateData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setFormSuccess('Police officer updated successfully!');

      setTimeout(() => {
        setShowEditModal(false);
        fetchPolicemans(token!);
      }, 1500);
    } catch (err: any) {
      setFormError(err.response?.data?.error || 'Failed to update police officer');
    } finally {
      setFormLoading(false);
    }
  };

  const handleDeleteConfirm = async () => {
    setFormError('');
    setFormSuccess('');
    setFormLoading(true);

    try {
      const token = localStorage.getItem('token');
      await axios.delete(`/api/admin/policemans/${selectedPoliceman?._id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setFormSuccess('Police officer deleted successfully!');

      setTimeout(() => {
        setShowDeleteModal(false);
        fetchPolicemans(token!);
      }, 1500);
    } catch (err: any) {
      setFormError(err.response?.data?.error || 'Failed to delete police officer');
    } finally {
      setFormLoading(false);
    }
  };

  const handleBanSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');
    setFormLoading(true);

    try {
      const token = localStorage.getItem('token');
      await axios.post(
        '/api/admin/ban-user',
        { userId: selectedPoliceman?._id, duration: banForm.duration, reason: banForm.reason },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      setFormSuccess('Police officer banned successfully!');
      setTimeout(() => {
        setShowBanModal(false);
        fetchPolicemans(token!);
      }, 1500);
    } catch (err: any) {
      setFormError(err.response?.data?.error || 'Failed to ban police officer');
    } finally {
      setFormLoading(false);
    }
  };

  const handleUnban = async (policeman: Policeman) => {
    if (!confirm(`Are you sure you want to unban ${policeman.name}?`)) return;
    try {
      const token = localStorage.getItem('token');
      await axios.post(
        '/api/admin/unban-user',
        { userId: policeman._id },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      fetchPolicemans(token!);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to unban user');
    }
  };

  const filteredPolicemans = policemans.filter(
    (p) =>
      p.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex">
        <AdminSidebar user={user} sidebarOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} onLogout={handleLogout} />
        <main className="flex-1 lg:ml-64 flex items-center justify-center">
          <div className="text-center">
            <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-gray-700 font-semibold">Loading officers...</p>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <AdminSidebar user={user} sidebarOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} onLogout={handleLogout} />

      <main className="flex-1 lg:ml-64 min-w-0 flex flex-col min-h-screen">
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-gray-200 px-4 sm:px-6 py-3.5 flex items-center justify-between flex-shrink-0 shadow-sm">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-gray-100">
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div>
              <h1 className="text-lg font-black text-gray-900">Manage Police Officers</h1>
              <p className="text-xs text-gray-400 hidden sm:block">ATPMS · Officer Management</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden sm:block text-xs text-gray-500 font-medium">
              Welcome, <span className="text-gray-900 font-bold">{user?.name}</span>
            </span>
            <span className="flex items-center gap-1.5 px-3 py-1.5 bg-blue-50 border border-blue-200 rounded-full text-xs font-bold text-blue-700">
              <span className="w-1.5 h-1.5 bg-blue-600 rounded-full" />
              Admin
            </span>
          </div>
        </header>

        <div className="flex-1 p-4 sm:p-6">
          <div className="max-w-6xl mx-auto">
          {/* Header Section */}
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
                <h2 className="text-2xl font-bold text-gray-900">Police Officers</h2>
                <p className="text-gray-500 text-sm mt-0.5">Create, update, and manage police officer accounts</p>
              </div>
              <button
                onClick={handleCreateOpen}
                className="px-5 py-2.5 bg-blue-950 text-white font-semibold rounded-lg hover:bg-blue-900 transition flex items-center gap-2"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M12 4v16m8-8H4"
                  />
                </svg>
                Add New Officer
              </button>
            </div>

          {/* Search Section */}
          <div className="mb-6">
            <div className="relative">
              <svg
                className="absolute left-4 top-3.5 w-5 h-5 text-gray-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <input
                type="text"
                placeholder="Search by name or email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-12 pr-4 py-3 bg-white border border-gray-200 rounded-lg text-gray-900 placeholder-gray-500 focus:border-blue-950 focus:ring-1 focus:ring-blue-950 outline-none"
              />
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="bg-white rounded-lg shadow-sm p-6">
              <p className="text-gray-600 text-sm font-semibold mb-2">Total Officers</p>
              <p className="text-3xl font-bold text-blue-950">{policemans.length}</p>
            </div>
            <div className="bg-white rounded-lg shadow-sm p-6">
              <p className="text-gray-600 text-sm font-semibold mb-2">Active Officers</p>
              <p className="text-3xl font-bold text-green-600">{filteredPolicemans.length}</p>
            </div>
            <div className="bg-white rounded-lg shadow-sm p-6">
              <p className="text-gray-600 text-sm font-semibold mb-2">Recently Added</p>
              <p className="text-3xl font-bold text-blue-600">
                {policemans.length > 0
                  ? new Date(policemans[0].createdAt).toLocaleDateString()
                  : 'N/A'}
              </p>
            </div>
          </div>

          {/* Table Section */}
          <div className="bg-white rounded-lg shadow-sm overflow-hidden">
            {filteredPolicemans.length === 0 ? (
              <div className="p-8 text-center">
                <svg
                  className="w-16 h-16 mx-auto text-gray-300 mb-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M17 20h5v-2a3 3 0 00-5.856-1.487M15 10a3 3 0 11-6 0 3 3 0 016 0zM6 20a3 3 0 003-3v-1"
                  />
                </svg>
                <p className="text-gray-600 text-lg">No police officers found</p>
                <button
                  onClick={handleCreateOpen}
                  className="mt-4 inline-flex items-center px-4 py-2 bg-blue-950 text-white font-semibold rounded-lg hover:bg-blue-900 transition"
                >
                  <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 4v16m8-8H4"
                    />
                  </svg>
                  Create First Officer
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50">
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">
                        Name
                      </th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">
                        Email
                      </th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">
                        Phone
                      </th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">
                        Branch / Bank
                      </th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">
                        Date Added
                      </th>
                      <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {filteredPolicemans.map((policeman) => (
                      <tr key={policeman._id} className="hover:bg-gray-50 transition">
                        <td className="px-6 py-4 text-sm">
                          <div className="flex items-center">
                            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center mr-3">
                              <span className="text-blue-950 font-bold text-sm">
                                {policeman.name.charAt(0).toUpperCase()}
                              </span>
                            </div>
                            <span className="font-medium text-gray-900">{policeman.name}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600">{policeman.email}</td>
                        <td className="px-6 py-4 text-sm text-gray-600">
                          {policeman.phone || 'N/A'}
                        </td>
                        <td className="px-6 py-4 text-sm">
                          <p className="text-gray-700 font-medium">{policeman.branch || <span className="text-gray-400">No station</span>}</p>
                          {policeman.bank_account?.account_number ? (
                            <p className="text-xs text-green-600 mt-0.5">Bank set</p>
                          ) : (
                            <p className="text-xs text-yellow-600 mt-0.5">No bank account</p>
                          )}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600">
                          {new Date(policeman.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4 text-sm text-right">
                          <div className="flex items-center justify-end space-x-2">
                            <button
                              onClick={() => handleEditOpen(policeman)}
                              className="inline-flex items-center px-3 py-1.5 bg-blue-100 text-blue-950 rounded-lg hover:bg-blue-200 transition font-medium text-sm"
                            >
                              <svg
                                className="w-4 h-4 mr-1"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"
                                />
                              </svg>
                              Edit
                            </button>
                            {policeman.status === 'banned' ? (
                              <button
                                onClick={() => handleUnban(policeman)}
                                className="inline-flex items-center px-3 py-1.5 bg-green-100 text-green-950 rounded-lg hover:bg-green-200 transition font-medium text-sm"
                              >
                                Unban
                              </button>
                            ) : (
                              <button
                                onClick={() => handleBanOpen(policeman)}
                                className="inline-flex items-center px-3 py-1.5 bg-yellow-100 text-yellow-950 rounded-lg hover:bg-yellow-200 transition font-medium text-sm"
                              >
                                Ban
                              </button>
                            )}
                            <button
                              onClick={() => handleDeleteOpen(policeman)}
                              className="inline-flex items-center px-3 py-1.5 bg-red-100 text-red-950 rounded-lg hover:bg-red-200 transition font-medium text-sm"
                            >
                              <svg
                                className="w-4 h-4 mr-1"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth={2}
                                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                />
                              </svg>
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          </div>
        </div>
      </main>

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h2 className="text-2xl font-bold text-blue-950 mb-4">Add New Police Officer</h2>

            {formError && (
              <div className="mb-4 p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg text-sm">
                {formError}
              </div>
            )}

            {formSuccess && (
              <div className="mb-4 p-4 bg-green-100 border border-green-400 text-green-700 rounded-lg text-sm">
                {formSuccess}
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">
                  Full Name
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleFormChange}
                  placeholder="Officer Name"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:border-blue-950 focus:ring-1 focus:ring-blue-950 outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">
                  Email Address
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleFormChange}
                  placeholder="officer@police.lk"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:border-blue-950 focus:ring-1 focus:ring-blue-950 outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">
                  Phone Number
                </label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleFormChange}
                  placeholder="+94712345678"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:border-blue-950 focus:ring-1 focus:ring-blue-950 outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">
                  Password
                </label>
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleFormChange}
                  placeholder="••••••••"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:border-blue-950 focus:ring-1 focus:ring-blue-950 outline-none"
                  required
                />
              </div>

              <div className="flex space-x-3 pt-4">
                <button
                  type="submit"
                  disabled={formLoading}
                  className="flex-1 py-2 bg-blue-950 text-white font-semibold rounded-lg hover:bg-blue-900 disabled:opacity-50 transition"
                >
                  {formLoading ? 'Creating...' : 'Create Officer'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="flex-1 py-2 border border-gray-300 text-gray-900 font-semibold rounded-lg hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && selectedPoliceman && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6 max-h-[90vh] overflow-y-auto">
            <h2 className="text-2xl font-bold text-blue-950 mb-4">Edit Police Officer</h2>

            {formError && (
              <div className="mb-4 p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg text-sm">
                {formError}
              </div>
            )}

            {formSuccess && (
              <div className="mb-4 p-4 bg-green-100 border border-green-400 text-green-700 rounded-lg text-sm">
                {formSuccess}
              </div>
            )}

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">
                  Full Name
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleFormChange}
                  placeholder="Officer Name"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:border-blue-950 focus:ring-1 focus:ring-blue-950 outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">
                  Email Address
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleFormChange}
                  placeholder="officer@police.lk"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:border-blue-950 focus:ring-1 focus:ring-blue-950 outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">
                  Phone Number
                </label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleFormChange}
                  placeholder="+94712345678"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:border-blue-950 focus:ring-1 focus:ring-blue-950 outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">
                  New Password (leave blank to keep current)
                </label>
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleFormChange}
                  placeholder="••••••••"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg text-gray-900 placeholder-gray-500 focus:border-blue-950 focus:ring-1 focus:ring-blue-950 outline-none"
                />
              </div>

              {/* Bank Account */}
              <div className="border-t border-gray-100 pt-4">
                <p className="text-sm font-bold text-gray-900 mb-3 flex items-center gap-2">
                  <svg className="w-4 h-4 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                  Department Bank Account
                  <span className="text-xs text-gray-400 font-normal">(for GovPay)</span>
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {([
                    { key: 'bank_name',      label: 'Bank Name',       placeholder: 'e.g. Bank of Ceylon' },
                    { key: 'account_number', label: 'Account Number',  placeholder: 'e.g. 8001234567' },
                    { key: 'account_holder', label: 'Account Holder',  placeholder: 'e.g. Traffic Police Colombo' },
                    { key: 'branch',         label: 'Bank Branch',     placeholder: 'e.g. Colombo Fort' },
                  ] as { key: keyof typeof bankForm; label: string; placeholder: string }[]).map(f => (
                    <div key={f.key}>
                      <label className="block text-xs font-semibold text-gray-700 mb-1">{f.label}</label>
                      <input
                        type="text"
                        value={bankForm[f.key] || ''}
                        onChange={e => setBankForm(prev => ({ ...prev, [f.key]: e.target.value }))}
                        placeholder={f.placeholder}
                        className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm text-gray-900 placeholder-gray-400 focus:border-blue-950 focus:ring-1 focus:ring-blue-950 outline-none"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex space-x-3 pt-4">
                <button
                  type="submit"
                  disabled={formLoading}
                  className="flex-1 py-2 bg-blue-950 text-white font-semibold rounded-lg hover:bg-blue-900 disabled:opacity-50 transition"
                >
                  {formLoading ? 'Updating...' : 'Update Officer'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="flex-1 py-2 border border-gray-300 text-gray-900 font-semibold rounded-lg hover:bg-gray-50 transition"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteModal && selectedPoliceman && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <div className="flex items-center justify-center w-12 h-12 rounded-full bg-red-100 mx-auto mb-4">
              <svg
                className="w-6 h-6 text-red-600"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 9v2m0 4v2m0 0v2m0-6v-2m0 0V7a2 2 0 012-2h2.586a1 1 0 00-.707-.293h-.172a1 1 0 00-.707.293L9.172 3.172A2 2 0 017 5v2a2 2 0 002 2h2a2 2 0 002-2V5a2 2 0 00-2-2h-2a2 2 0 00-2 2v2a2 2 0 002 2h2m-6 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H7a2 2 0 01-2-2v-2z"
                />
              </svg>
            </div>

            <h3 className="text-lg font-bold text-gray-900 text-center mb-2">
              Delete Police Officer?
            </h3>

            <p className="text-gray-600 text-center mb-4">
              Are you sure you want to delete <span className="font-semibold">{selectedPoliceman.name}</span>? This
              action cannot be undone.
            </p>

            {formError && (
              <div className="mb-4 p-3 bg-red-100 border border-red-400 text-red-700 rounded-lg text-sm">
                {formError}
              </div>
            )}

            {formSuccess && (
              <div className="mb-4 p-3 bg-green-100 border border-green-400 text-green-700 rounded-lg text-sm">
                {formSuccess}
              </div>
            )}

            <div className="flex space-x-3">
              <button
                onClick={handleDeleteConfirm}
                disabled={formLoading}
                className="flex-1 py-2 bg-red-600 text-white font-semibold rounded-lg hover:bg-red-700 disabled:opacity-50 transition"
              >
                {formLoading ? 'Deleting...' : 'Delete'}
              </button>
              <button
                onClick={() => setShowDeleteModal(false)}
                className="flex-1 py-2 border border-gray-300 text-gray-900 font-semibold rounded-lg hover:bg-gray-50 transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Ban Modal */}
      {showBanModal && selectedPoliceman && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h2 className="text-2xl font-bold text-blue-950 mb-4">Ban Police Officer</h2>
            <p className="text-sm text-gray-600 mb-4">You are about to ban <b>{selectedPoliceman.name}</b>.</p>

            {formError && <div className="mb-4 p-4 bg-red-100 text-red-700 rounded-lg text-sm">{formError}</div>}
            {formSuccess && <div className="mb-4 p-4 bg-green-100 text-green-700 rounded-lg text-sm">{formSuccess}</div>}

            <form onSubmit={handleBanSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">Ban Duration</label>
                <select
                  value={banForm.duration}
                  onChange={(e) => setBanForm({ ...banForm, duration: e.target.value })}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg outline-none"
                >
                  <option value="1M">1 Month</option>
                  <option value="2M">2 Months</option>
                  <option value="1Y">1 Year</option>
                  <option value="PERM">Permanent</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">Reason</label>
                <input
                  type="text"
                  value={banForm.reason || ''}
                  onChange={(e) => setBanForm({ ...banForm, reason: e.target.value })}
                  placeholder="e.g., Violation of policy"
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg outline-none"
                  required
                />
              </div>

              <div className="flex space-x-3 pt-4">
                <button type="submit" disabled={formLoading} className="flex-1 py-2 bg-yellow-600 text-white font-semibold rounded-lg hover:bg-yellow-700">
                  {formLoading ? 'Banning...' : 'Confirm Ban'}
                </button>
                <button type="button" onClick={() => setShowBanModal(false)} className="flex-1 py-2 border border-gray-300 rounded-lg">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
