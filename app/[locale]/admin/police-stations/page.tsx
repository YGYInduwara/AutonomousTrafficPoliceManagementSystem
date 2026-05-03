'use client';
export const dynamic = 'force-dynamic';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import AdminSidebar from '@/components/AdminSidebar';

interface PoliceStation {
  _id: string;
  name: string;
  username: string;
  branch?: string;
  createdAt: string;
}

export default function AdminPoliceStations({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  const router = useRouter();
  const [stations, setStations] = useState<PoliceStation[]>([]);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<any>(null);

  // Modal states
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedStation, setSelectedStation] = useState<PoliceStation | null>(null);

  // Form states
  const [formData, setFormData] = useState({
    name: '',
    username: '',
    branch: '',
    password: '',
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
      fetchStations(token);
    } catch (error) {
      router.push(`/${locale}/login`);
    }
  };

  const fetchStations = async (token: string) => {
    try {
      const response = await axios.get('/api/admin/police-stations', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      setStations(response.data.stations);
    } catch (err: any) {
      console.error('Failed to fetch police stations:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateOpen = () => {
    setFormData({ name: '', username: '', branch: '', password: '' });
    setFormError('');
    setFormSuccess('');
    setShowCreateModal(true);
  };

  const handleEditOpen = (station: PoliceStation) => {
    setSelectedStation(station);
    setFormData({
      name: station.name,
      username: station.username,
      branch: station.branch || '',
      password: '',
    });
    setFormError('');
    setFormSuccess('');
    setShowEditModal(true);
  };

  const handleDeleteOpen = (station: PoliceStation) => {
    setSelectedStation(station);
    setShowDeleteModal(true);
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

    if (!formData.name || !formData.username || !formData.password) {
      setFormError('Name, username, and password are required');
      return;
    }

    setFormLoading(true);

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post('/api/admin/police-stations', formData, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setFormSuccess(`Police station ${response.data.station.name} created successfully!`);
      setFormData({ name: '', username: '', branch: '', password: '' });

      setTimeout(() => {
        setShowCreateModal(false);
        fetchStations(token!);
      }, 1500);
    } catch (err: any) {
      setFormError(err.response?.data?.error || 'Failed to create police station');
    } finally {
      setFormLoading(false);
    }
  };

  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (!formData.name || !formData.username) {
      setFormError('Name and username are required');
      return;
    }

    setFormLoading(true);

    try {
      const token = localStorage.getItem('token');
      const updateData: any = {
        name: formData.name,
        username: formData.username,
        branch: formData.branch,
      };

      if (formData.password) {
        updateData.password = formData.password;
      }

      await axios.put(
        `/api/admin/police-stations/${selectedStation?._id}`,
        updateData,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      setFormSuccess('Police station updated successfully!');

      setTimeout(() => {
        setShowEditModal(false);
        fetchStations(token!);
      }, 1500);
    } catch (err: any) {
      setFormError(err.response?.data?.error || 'Failed to update police station');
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
      await axios.delete(`/api/admin/police-stations/${selectedStation?._id}`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setFormSuccess('Police station deleted successfully!');

      setTimeout(() => {
        setShowDeleteModal(false);
        fetchStations(token!);
      }, 1500);
    } catch (err: any) {
      setFormError(err.response?.data?.error || 'Failed to delete police station');
    } finally {
      setFormLoading(false);
    }
  };

  const filteredStations = stations.filter(
    (s) =>
      s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      s.username.toLowerCase().includes(searchTerm.toLowerCase())
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex">
        <AdminSidebar user={user} sidebarOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} onLogout={handleLogout} />
        <main className="flex-1 lg:ml-64 flex items-center justify-center">
          <div className="text-center">
            <div className="w-12 h-12 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-gray-700 font-semibold">Loading stations...</p>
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
              <h1 className="text-lg font-black text-gray-900">Manage Police Stations</h1>
              <p className="text-xs text-gray-400 hidden sm:block">ATPMS · Station Management</p>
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
                <h2 className="text-2xl font-bold text-gray-900">Police Stations</h2>
                <p className="text-gray-500 text-sm mt-0.5">Create, update, and manage police station accounts</p>
              </div>
              <button
                onClick={handleCreateOpen}
                className="px-5 py-2.5 bg-blue-950 text-white font-semibold rounded-lg hover:bg-blue-900 transition flex items-center gap-2"
              >
                <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                </svg>
                Add New Station
              </button>
            </div>

          {/* Search Section */}
          <div className="mb-6">
            <div className="relative">
              <svg className="absolute left-4 top-3.5 w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <input
                type="text"
                placeholder="Search by name or username..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-12 pr-4 py-3 bg-white border border-gray-200 rounded-lg text-gray-900 placeholder-gray-500 focus:border-blue-950 focus:ring-1 focus:ring-blue-950 outline-none"
              />
            </div>
          </div>

          {/* Stats Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
            <div className="bg-white rounded-lg shadow-sm p-6">
              <p className="text-gray-600 text-sm font-semibold mb-2">Total Stations</p>
              <p className="text-3xl font-bold text-blue-950">{stations.length}</p>
            </div>
          </div>

          {/* Table Section */}
          <div className="bg-white rounded-lg shadow-sm overflow-hidden">
            {filteredStations.length === 0 ? (
              <div className="p-8 text-center">
                <svg className="w-16 h-16 mx-auto text-gray-300 mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.856-1.487M15 10a3 3 0 11-6 0 3 3 0 016 0zM6 20a3 3 0 003-3v-1" />
                </svg>
                <p className="text-gray-600 text-lg">No police stations found</p>
                <button
                  onClick={handleCreateOpen}
                  className="mt-4 inline-flex items-center px-4 py-2 bg-blue-950 text-white font-semibold rounded-lg hover:bg-blue-900 transition"
                >
                  Create First Station
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200 bg-gray-50">
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Name</th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Username</th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Location (Branch)</th>
                      <th className="px-6 py-4 text-left text-sm font-semibold text-gray-900">Date Added</th>
                      <th className="px-6 py-4 text-right text-sm font-semibold text-gray-900">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {filteredStations.map((station) => (
                      <tr key={station._id} className="hover:bg-gray-50 transition">
                        <td className="px-6 py-4 text-sm font-medium text-gray-900">{station.name}</td>
                        <td className="px-6 py-4 text-sm text-gray-600">{station.username}</td>
                        <td className="px-6 py-4 text-sm text-gray-600">{station.branch || 'N/A'}</td>
                        <td className="px-6 py-4 text-sm text-gray-600">{new Date(station.createdAt).toLocaleDateString()}</td>
                        <td className="px-6 py-4 text-sm text-right">
                          <div className="flex items-center justify-end space-x-2">
                            <button
                              onClick={() => handleEditOpen(station)}
                              className="inline-flex items-center px-3 py-1.5 bg-blue-100 text-blue-950 rounded-lg hover:bg-blue-200 transition font-medium text-sm"
                            >
                              Edit
                            </button>
                            <button
                              onClick={() => handleDeleteOpen(station)}
                              className="inline-flex items-center px-3 py-1.5 bg-red-100 text-red-950 rounded-lg hover:bg-red-200 transition font-medium text-sm"
                            >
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
            <h2 className="text-2xl font-bold text-blue-950 mb-4">Add New Police Station</h2>
            {formError && <div className="mb-4 p-4 bg-red-100 text-red-700 rounded-lg text-sm">{formError}</div>}
            {formSuccess && <div className="mb-4 p-4 bg-green-100 text-green-700 rounded-lg text-sm">{formSuccess}</div>}

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">Station Name</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleFormChange}
                  placeholder="e.g., Kandy Police Station"
                  className="w-full px-4 py-2 border rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">Username</label>
                <input
                  type="text"
                  name="username"
                  value={formData.username}
                  onChange={handleFormChange}
                  placeholder="station_kandy"
                  className="w-full px-4 py-2 border rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">Location / District</label>
                <input
                  type="text"
                  name="branch"
                  value={formData.branch}
                  onChange={handleFormChange}
                  placeholder="e.g., Kandy"
                  className="w-full px-4 py-2 border rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">Password</label>
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleFormChange}
                  placeholder="••••••••"
                  className="w-full px-4 py-2 border rounded-lg"
                  required
                />
              </div>

              <div className="flex space-x-3 pt-4">
                <button type="submit" disabled={formLoading} className="flex-1 py-2 bg-blue-950 text-white rounded-lg">
                  {formLoading ? 'Creating...' : 'Create Station'}
                </button>
                <button type="button" onClick={() => setShowCreateModal(false)} className="flex-1 py-2 border rounded-lg">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {showEditModal && selectedStation && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h2 className="text-2xl font-bold text-blue-950 mb-4">Edit Police Station</h2>
            {formError && <div className="mb-4 p-4 bg-red-100 text-red-700 rounded-lg text-sm">{formError}</div>}
            {formSuccess && <div className="mb-4 p-4 bg-green-100 text-green-700 rounded-lg text-sm">{formSuccess}</div>}

            <form onSubmit={handleEditSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">Station Name</label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleFormChange}
                  className="w-full px-4 py-2 border rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">Username</label>
                <input
                  type="text"
                  name="username"
                  value={formData.username}
                  onChange={handleFormChange}
                  className="w-full px-4 py-2 border rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">Location / District</label>
                <input
                  type="text"
                  name="branch"
                  value={formData.branch}
                  onChange={handleFormChange}
                  className="w-full px-4 py-2 border rounded-lg"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-gray-900 mb-2">New Password (optional)</label>
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleFormChange}
                  placeholder="Leave blank to keep current"
                  className="w-full px-4 py-2 border rounded-lg"
                />
              </div>

              <div className="flex space-x-3 pt-4">
                <button type="submit" disabled={formLoading} className="flex-1 py-2 bg-blue-950 text-white rounded-lg">
                  {formLoading ? 'Updating...' : 'Update Station'}
                </button>
                <button type="button" onClick={() => setShowEditModal(false)} className="flex-1 py-2 border rounded-lg">
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Modal */}
      {showDeleteModal && selectedStation && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6 text-center">
            <h3 className="text-lg font-bold text-gray-900 mb-2">Delete Police Station?</h3>
            <p className="text-gray-600 mb-4">Are you sure you want to delete {selectedStation.name}?</p>
            
            {formError && <div className="mb-4 p-3 bg-red-100 text-red-700 rounded-lg text-sm">{formError}</div>}
            
            <div className="flex space-x-3">
              <button onClick={handleDeleteConfirm} disabled={formLoading} className="flex-1 py-2 bg-red-600 text-white rounded-lg">
                {formLoading ? 'Deleting...' : 'Delete'}
              </button>
              <button onClick={() => setShowDeleteModal(false)} className="flex-1 py-2 border rounded-lg">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
