'use client';
export const dynamic = 'force-dynamic';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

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

const menuItems = [
  { name: 'Dashboard', href: '/admin/dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
  { name: 'Manage Officers', href: '/admin/policemans', icon: 'M12 4.354a4 4 0 110 5.292M15 21H3a6 6 0 010-12h12a6 6 0 010 12z' },
  { name: 'Manage Lawyers', href: '/admin/lawyers', icon: 'M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3', active: true },
  { name: 'Manage Fines', href: '/admin/fines', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
  { name: 'All Fines', href: '/admin/all-fines', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
  { name: 'Violation Map', href: '/admin/locations', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z' },
  { name: 'Duty Assignments', href: '/admin/duty-assignments', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z' },
];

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
  const [selectedLawyer, setSelectedLawyer] = useState<Lawyer | null>(null);

  // Form state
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
      {/* ── Sidebar ── */}
      <aside className={`fixed inset-y-0 left-0 w-64 bg-blue-950 transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 transition-transform duration-300 z-50`}>
        <div className="flex flex-col h-full">
          <div className="p-6 border-b border-white/10">
            <Link href="/admin/dashboard" className="flex items-center space-x-3">
              <div className="w-9 h-9 bg-white rounded-xl flex items-center justify-center overflow-hidden">
                <img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" />
              </div>
              <div>
                <span className="text-white font-bold block">ATPMS</span>
                <span className="text-blue-200/50 text-xs">Admin Panel</span>
              </div>
            </Link>
          </div>

          <div className="p-4 border-b border-white/10">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 bg-blue-800 rounded-full flex items-center justify-center text-white font-bold text-sm">
                {user.name?.charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="text-white text-sm font-semibold">{user.name}</p>
                <p className="text-blue-300 text-xs">Administrator</p>
              </div>
            </div>
          </div>

          <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
            {menuItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center space-x-3 px-3 py-2.5 rounded-lg text-sm transition-colors ${
                  item.active
                    ? 'bg-white/15 text-white font-semibold'
                    : 'text-blue-200/70 hover:bg-white/10 hover:text-white'
                }`}
              >
                <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                </svg>
                <span>{item.name}</span>
              </Link>
            ))}
          </nav>

          <div className="p-4 border-t border-white/10">
            <button
              onClick={handleLogout}
              className="w-full flex items-center space-x-2 px-3 py-2.5 bg-red-600/20 hover:bg-red-600/40 text-red-300 rounded-lg text-sm transition-colors"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              <span>Logout</span>
            </button>
          </div>
        </div>
      </aside>

      {sidebarOpen && <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />}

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
    </div>
  );
}
