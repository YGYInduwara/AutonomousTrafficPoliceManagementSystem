'use client';
export const dynamic = 'force-dynamic';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AdminSidebar from '@/components/AdminSidebar';

interface Lawyer {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  barCouncilId: string;
  specialization: string;
  rating: number;
  hourlyRate?: number;
  isVerified: boolean;
  createdAt: string;
  status: string;
  banExpiresAt?: string;
  banReason?: string;
}

const EMPTY_FORM = {
  name: '',
  email: '',
  phone: '',
  password: '',
  barCouncilId: '',
  specialization: 'Traffic Law',
  hourlyRate: '',
  rating: '0',
};


export default function AdminLawyersPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [lawyers, setLawyers] = useState<Lawyer[]>([]);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [search, setSearch] = useState('');

  // Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showBanModal, setShowBanModal] = useState(false);
  const [selectedLawyer, setSelectedLawyer] = useState<Lawyer | null>(null);

  // Form state
  const [banForm, setBanForm] = useState({ duration: '1M', reason: '' });
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [formLoading, setFormLoading] = useState(false);
  const [formError, setFormError] = useState('');
  const [formSuccess, setFormSuccess] = useState('');

  const token = typeof window !== 'undefined' ? localStorage.getItem('token') : '';

  // ── Auth ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    const userData = localStorage.getItem('user');
    if (!token || !userData) { router.push('/login'); return; }
    try {
      const parsed = JSON.parse(userData);
      if (parsed.role !== 'admin') { router.push('/login'); return; }
      setUser(parsed);
    } catch { router.push('/login'); }
  }, [router]);

  // ── Fetch lawyers ─────────────────────────────────────────────────────────
  const fetchLawyers = useCallback(async () => {
    setLoading(true);
    try {
      const params = search.trim() ? `?search=${encodeURIComponent(search.trim())}` : '';
      const res = await fetch(`/api/admin/lawyers${params}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) setLawyers(data.data);
    } catch (e) {
      console.error('fetchLawyers error:', e);
    } finally {
      setLoading(false);
    }
  }, [search, token]);

  useEffect(() => {
    if (user) fetchLawyers();
  }, [user, fetchLawyers]);

  // ── Helpers ───────────────────────────────────────────────────────────────
  const handleLogout = () => {
    localStorage.clear();
    router.push('/login');
  };

  const resetForm = () => {
    setFormData(EMPTY_FORM);
    setFormError('');
    setFormSuccess('');
  };

  const openAdd = () => { resetForm(); setShowAddModal(true); };

  const openEdit = (lawyer: Lawyer) => {
    setSelectedLawyer(lawyer);
    setFormData({
      name: lawyer.name,
      email: lawyer.email,
      phone: lawyer.phone || '',
      password: '',
      barCouncilId: lawyer.barCouncilId || '',
      specialization: lawyer.specialization || 'Traffic Law',
      hourlyRate: lawyer.hourlyRate?.toString() || '',
      rating: (lawyer.rating ?? 0).toString(),
    });
    setFormError('');
    setFormSuccess('');
    setShowEditModal(true);
  };

  const openDelete = (lawyer: Lawyer) => {
    setSelectedLawyer(lawyer);
    setShowDeleteModal(true);
  };

  const openBan = (lawyer: Lawyer) => {
    setSelectedLawyer(lawyer);
    setBanForm({ duration: '1M', reason: '' });
    setFormError('');
    setFormSuccess('');
    setShowBanModal(true);
  };

  // ── Add lawyer ────────────────────────────────────────────────────────────
  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormSuccess('');

    if (!formData.name.trim() || !formData.email.trim() || !formData.password.trim() || !formData.barCouncilId.trim()) {
      setFormError('Name, email, password, and Bar Council ID are required');
      return;
    }

    setFormLoading(true);
    try {
      const res = await fetch('/api/admin/lawyers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          ...formData,
          hourlyRate: formData.hourlyRate ? Number(formData.hourlyRate) : undefined,
          rating: Number(formData.rating),
        }),
      });
      const data = await res.json();
      if (!data.success) { setFormError(data.message || 'Failed to add lawyer'); return; }
      setFormSuccess(`${data.data.name} added to the marketplace`);
      setTimeout(() => { setShowAddModal(false); fetchLawyers(); }, 1500);
    } catch {
      setFormError('Failed to add lawyer');
    } finally {
      setFormLoading(false);
    }
  };

  // ── Edit lawyer ───────────────────────────────────────────────────────────
  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLawyer) return;
    setFormError('');
    setFormSuccess('');

    setFormLoading(true);
    try {
      const res = await fetch(`/api/admin/lawyers/${selectedLawyer._id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          ...formData,
          hourlyRate: formData.hourlyRate ? Number(formData.hourlyRate) : undefined,
          rating: Number(formData.rating),
        }),
      });
      const data = await res.json();
      if (!data.success) { setFormError(data.message || 'Failed to update lawyer'); return; }
      setFormSuccess('Lawyer updated');
      setTimeout(() => { setShowEditModal(false); fetchLawyers(); }, 1200);
    } catch {
      setFormError('Failed to update lawyer');
    } finally {
      setFormLoading(false);
    }
  };

  // ── Delete lawyer ─────────────────────────────────────────────────────────
  const handleDelete = async () => {
    if (!selectedLawyer) return;
    setFormLoading(true);
    try {
      const res = await fetch(`/api/admin/lawyers/${selectedLawyer._id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) { setShowDeleteModal(false); fetchLawyers(); }
    } catch {
      console.error('Delete lawyer error');
    } finally {
      setFormLoading(false);
    }
  };

  const handleBan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedLawyer) return;
    setFormLoading(true);
    setFormError('');
    setFormSuccess('');
    try {
      const res = await fetch('/api/admin/ban-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ userId: selectedLawyer._id, duration: banForm.duration, reason: banForm.reason })
      });
      const data = await res.json();
      if (!data.success) { setFormError(data.message || data.error || 'Failed to ban lawyer'); return; }
      setFormSuccess('Lawyer banned successfully');
      setTimeout(() => { setShowBanModal(false); fetchLawyers(); }, 1200);
    } catch {
      setFormError('Failed to ban lawyer');
    } finally {
      setFormLoading(false);
    }
  };

  const handleUnban = async (lawyer: Lawyer) => {
    if (!confirm(`Are you sure you want to unban ${lawyer.name}?`)) return;
    try {
      const res = await fetch('/api/admin/unban-user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ userId: lawyer._id })
      });
      const data = await res.json();
      if (!data.success) { alert(data.error || 'Failed to unban lawyer'); return; }
      fetchLawyers();
    } catch {
      alert('Failed to unban lawyer');
    }
  };

  const renderStars = (rating: number) => (
    <div className="flex">
      {[1, 2, 3, 4, 5].map((s) => (
        <svg key={s} className={`w-3.5 h-3.5 ${s <= Math.round(rating) ? 'text-yellow-400' : 'text-gray-200'}`} fill="currentColor" viewBox="0 0 20 20">
          <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
        </svg>
      ))}
    </div>
  );

  // ── Shared form fields ────────────────────────────────────────────────────
  const renderFormFields = (isEdit = false) => (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Full Name <span className="text-red-500">*</span></label>
          <input
            type="text" value={formData.name}
            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
            placeholder="e.g. Priya Jayawardena"
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Email <span className="text-red-500">*</span></label>
          <input
            type="email" value={formData.email}
            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
            placeholder="lawyer@example.com"
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Phone</label>
          <input
            type="text" value={formData.phone}
            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
            placeholder="+94 77 123 4567"
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">
            Password {isEdit && <span className="text-gray-400 font-normal">(leave blank to keep)</span>}
            {!isEdit && <span className="text-red-500"> *</span>}
          </label>
          <input
            type="password" value={formData.password}
            onChange={(e) => setFormData({ ...formData, password: e.target.value })}
            placeholder={isEdit ? 'Leave blank to keep current' : 'Min. 6 characters'}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Bar Council ID <span className="text-red-500">*</span></label>
          <input
            type="text" value={formData.barCouncilId}
            onChange={(e) => setFormData({ ...formData, barCouncilId: e.target.value })}
            placeholder="e.g. BASL/2020/12345"
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Specialization</label>
          <input
            type="text" value={formData.specialization}
            onChange={(e) => setFormData({ ...formData, specialization: e.target.value })}
            placeholder="e.g. Traffic Law, Criminal Defense"
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Hourly Rate (LKR)</label>
          <input
            type="number" min="0" value={formData.hourlyRate}
            onChange={(e) => setFormData({ ...formData, hourlyRate: e.target.value })}
            placeholder="e.g. 5000"
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 mb-1">Initial Rating (0–5)</label>
          <input
            type="number" min="0" max="5" step="0.1" value={formData.rating}
            onChange={(e) => setFormData({ ...formData, rating: e.target.value })}
            className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
          />
        </div>
      </div>
    </div>
  );

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gray-50">
      <AdminSidebar
        user={user}
        sidebarOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onLogout={handleLogout}
      />

      {/* ── Main ── */}
      <main className="lg:ml-64">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm">
          <div className="flex items-center justify-between px-4 sm:px-6 py-4">
            <div className="flex items-center space-x-3">
              <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-gray-100">
                <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <div>
                <h1 className="text-xl font-bold text-gray-900">Manage Lawyers</h1>
                <p className="text-sm text-gray-500">Add, edit, or remove lawyers from the marketplace</p>
              </div>
            </div>
            <button
              onClick={openAdd}
              className="flex items-center space-x-2 bg-blue-950 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-blue-900 transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              <span>Add Lawyer</span>
            </button>
          </div>
        </header>

        <div className="p-4 sm:p-6">
          {/* Search bar */}
          <div className="mb-5">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, email, or Bar Council ID..."
              className="w-full max-w-md border border-gray-200 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
            />
          </div>

          {/* Stats strip */}
          <div className="mb-5 flex items-center space-x-2 text-sm text-gray-500">
            <span className="bg-blue-100 text-blue-800 font-semibold px-2.5 py-0.5 rounded-full">
              {lawyers.length} lawyer{lawyers.length !== 1 ? 's' : ''}
            </span>
            <span>registered in the marketplace</span>
          </div>

          {/* Table */}
          {loading ? (
            <div className="flex items-center justify-center py-20">
              <div className="w-10 h-10 border-4 border-blue-200 border-t-blue-950 rounded-full animate-spin" />
            </div>
          ) : lawyers.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
              <svg className="w-12 h-12 mx-auto text-gray-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              <p className="text-gray-500 font-medium">No lawyers found</p>
              <p className="text-gray-400 text-sm mt-1">Click "Add Lawyer" to register the first one</p>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200 text-left">
                      <th className="px-4 py-3 font-semibold text-gray-600">Name</th>
                      <th className="px-4 py-3 font-semibold text-gray-600">Bar Council ID</th>
                      <th className="px-4 py-3 font-semibold text-gray-600">Specialization</th>
                      <th className="px-4 py-3 font-semibold text-gray-600">Rating</th>
                      <th className="px-4 py-3 font-semibold text-gray-600">Hourly Rate</th>
                      <th className="px-4 py-3 font-semibold text-gray-600">Contact</th>
                      <th className="px-4 py-3 font-semibold text-gray-600">Added</th>
                      <th className="px-4 py-3 font-semibold text-gray-600 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {lawyers.map((lawyer) => (
                      <tr key={lawyer._id} className="hover:bg-gray-50 transition-colors">
                        <td className="px-4 py-3">
                          <div className="flex items-center space-x-2">
                            <div className="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center text-blue-800 font-bold text-xs">
                              {lawyer.name.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <p className="font-semibold text-gray-900">{lawyer.name}</p>
                              <p className="text-xs text-gray-400">{lawyer.email}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span className="bg-gray-100 text-gray-700 px-2 py-0.5 rounded text-xs font-mono">
                            {lawyer.barCouncilId || '—'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded-full text-xs font-medium">
                            {lawyer.specialization || 'General'}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center space-x-1">
                            {renderStars(lawyer.rating || 0)}
                            <span className="text-xs text-gray-500 ml-1">{(lawyer.rating || 0).toFixed(1)}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-semibold text-gray-800">
                          {lawyer.hourlyRate ? `LKR ${lawyer.hourlyRate.toLocaleString()}` : '—'}
                        </td>
                        <td className="px-4 py-3 text-gray-500 text-xs">
                          {lawyer.phone || '—'}
                        </td>
                        <td className="px-4 py-3 text-gray-400 text-xs">
                          {new Date(lawyer.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end space-x-2">
                            <button
                              onClick={() => openEdit(lawyer)}
                              className="text-xs text-blue-600 border border-blue-200 px-2.5 py-1 rounded hover:bg-blue-50 transition-colors"
                            >
                              Edit
                            </button>
                            {lawyer.status === 'banned' ? (
                              <button
                                onClick={() => handleUnban(lawyer)}
                                className="text-xs text-green-600 border border-green-200 px-2.5 py-1 rounded hover:bg-green-50 transition-colors"
                              >
                                Unban
                              </button>
                            ) : (
                              <button
                                onClick={() => openBan(lawyer)}
                                className="text-xs text-yellow-600 border border-yellow-200 px-2.5 py-1 rounded hover:bg-yellow-50 transition-colors"
                              >
                                Ban
                              </button>
                            )}
                            <button
                              onClick={() => openDelete(lawyer)}
                              className="text-xs text-red-600 border border-red-200 px-2.5 py-1 rounded hover:bg-red-50 transition-colors"
                            >
                              Remove
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* ── Add Lawyer Modal ── */}
      {showAddModal && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">Add Lawyer to Marketplace</h2>
              <button onClick={() => setShowAddModal(false)} className="p-1.5 hover:bg-gray-100 rounded-lg">
                <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleAdd} className="p-6">
              {formError && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{formError}</div>
              )}
              {formSuccess && (
                <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg text-green-700 text-sm">{formSuccess}</div>
              )}

              {renderFormFields(false)}

              <div className="mt-6 flex space-x-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="flex-1 py-2.5 border border-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-50 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formLoading}
                  className="flex-1 py-2.5 bg-blue-950 text-white rounded-lg font-semibold hover:bg-blue-900 disabled:opacity-50 text-sm"
                >
                  {formLoading ? 'Adding…' : 'Add Lawyer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Edit Lawyer Modal ── */}
      {showEditModal && selectedLawyer && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
              <h2 className="text-lg font-bold text-gray-900">Edit Lawyer — {selectedLawyer.name}</h2>
              <button onClick={() => setShowEditModal(false)} className="p-1.5 hover:bg-gray-100 rounded-lg">
                <svg className="w-5 h-5 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <form onSubmit={handleEdit} className="p-6">
              {formError && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">{formError}</div>
              )}
              {formSuccess && (
                <div className="mb-4 p-3 bg-green-50 border border-green-200 rounded-lg text-green-700 text-sm">{formSuccess}</div>
              )}

              {renderFormFields(true)}

              <div className="mt-6 flex space-x-3">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="flex-1 py-2.5 border border-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-50 text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formLoading}
                  className="flex-1 py-2.5 bg-blue-950 text-white rounded-lg font-semibold hover:bg-blue-900 disabled:opacity-50 text-sm"
                >
                  {formLoading ? 'Saving…' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Delete Confirmation Modal ── */}
      {showDeleteModal && selectedLawyer && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm">
            <div className="p-6 text-center">
              <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <svg className="w-6 h-6 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                </svg>
              </div>
              <h3 className="text-lg font-bold text-gray-900 mb-2">Remove Lawyer</h3>
              <p className="text-gray-500 text-sm mb-6">
                Remove <span className="font-semibold text-gray-800">{selectedLawyer.name}</span> ({selectedLawyer.barCouncilId}) from the marketplace? This action cannot be undone.
              </p>
              <div className="flex space-x-3">
                <button
                  onClick={() => setShowDeleteModal(false)}
                  className="flex-1 py-2.5 border border-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-50 text-sm"
                >
                  Cancel
                </button>
                <button
                  onClick={handleDelete}
                  disabled={formLoading}
                  className="flex-1 py-2.5 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700 disabled:opacity-50 text-sm"
                >
                  {formLoading ? 'Removing…' : 'Remove'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Ban Modal ── */}
      {showBanModal && selectedLawyer && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm">
            <div className="p-6 text-center">
              <h3 className="text-lg font-bold text-gray-900 mb-2">Ban Lawyer</h3>
              <p className="text-gray-500 text-sm mb-4">
                Ban <span className="font-semibold text-gray-800">{selectedLawyer.name}</span>
              </p>
              
              {formError && <div className="mb-4 p-2 bg-red-50 text-red-700 rounded text-sm text-left">{formError}</div>}
              {formSuccess && <div className="mb-4 p-2 bg-green-50 text-green-700 rounded text-sm text-left">{formSuccess}</div>}

              <form onSubmit={handleBan} className="text-left space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Duration</label>
                  <select
                    value={banForm.duration}
                    onChange={(e) => setBanForm({ ...banForm, duration: e.target.value })}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
                  >
                    <option value="1M">1 Month</option>
                    <option value="2M">2 Months</option>
                    <option value="1Y">1 Year</option>
                    <option value="PERM">Permanent</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-600 mb-1">Reason</label>
                  <input
                    type="text"
                    required
                    value={banForm.reason}
                    onChange={(e) => setBanForm({ ...banForm, reason: e.target.value })}
                    className="w-full border border-gray-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-300"
                  />
                </div>
                <div className="flex space-x-3 mt-4">
                  <button
                    type="button"
                    onClick={() => setShowBanModal(false)}
                    className="flex-1 py-2.5 border border-gray-200 text-gray-700 rounded-lg font-medium hover:bg-gray-50 text-sm"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={formLoading}
                    className="flex-1 py-2.5 bg-yellow-600 text-white rounded-lg font-semibold hover:bg-yellow-700 disabled:opacity-50 text-sm"
                  >
                    {formLoading ? 'Banning…' : 'Ban'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
