'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function CitizenProfile() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'success' | 'error' | ''>('');
  const [formData, setFormData] = useState({
    name: '',
    phone: '',
    language_preference: 'en',
  });

  useEffect(() => {
    const token = localStorage.getItem('citizen_token') || localStorage.getItem('token');
    const userData = localStorage.getItem('user');

    if (!token || !userData) {
      router.push('/login');
      return;
    }

    try {
      const parsedUser = JSON.parse(userData);
      if (parsedUser.role !== 'user') {
        router.push('/login');
        return;
      }
      setUser(parsedUser);
      setFormData({
        name: parsedUser.name || '',
        phone: parsedUser.phone || '',
        language_preference: parsedUser.language_preference || 'en',
      });
    } catch {
      router.push('/login');
    } finally {
      setLoading(false);
    }
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem('citizen_token');
    localStorage.removeItem('citizen_nic');
    localStorage.removeItem('current_vault_id');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/login');
  };

  const handleSave = async () => {
    if (!formData.name.trim()) {
      setMessage('Name cannot be empty');
      setMessageType('error');
      return;
    }

    setSaving(true);
    try {
      const token = localStorage.getItem('citizen_token') || localStorage.getItem('token');
      const res = await fetch('/api/user/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (res.ok) {
        const updatedUser = { ...user, ...formData };
        setUser(updatedUser);
        localStorage.setItem('user', JSON.stringify(updatedUser));
        setMessage('Profile updated successfully');
        setMessageType('success');
      } else {
        setMessage(data.message || 'Failed to update profile');
        setMessageType('error');
      }
    } catch {
      setMessage('Failed to update profile');
      setMessageType('error');
    } finally {
      setSaving(false);
      setTimeout(() => setMessage(''), 4000);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-blue-50/50">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-950 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-blue-950 font-semibold">Loading profile...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-blue-50/50">
      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 w-72 bg-blue-950 transform ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 transition-transform duration-300 z-50`}
      >
        <div className="flex flex-col h-full">
          <div className="p-6 border-b border-white/10">
            <Link href="/citizen/dashboard" className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center overflow-hidden"><img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" /></div>
              <div>
                <span className="text-white font-bold text-xl block">ATPMS</span>
                <span className="text-blue-200/60 text-xs">Citizen Portal</span>
              </div>
            </Link>
          </div>

          <div className="p-6 border-b border-white/10">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 bg-blue-800 rounded-full flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
              <div>
                <div className="text-white font-semibold">{user?.name || 'Citizen'}</div>
                <div className="text-blue-200/60 text-sm">{user?.nic || 'NIC'}</div>
              </div>
            </div>
          </div>

          <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
            <Link
              href="/citizen/dashboard"
              className="flex items-center space-x-3 px-4 py-3 rounded-xl text-blue-200/70 hover:bg-white/10 hover:text-white transition-all"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              <span>My Vaults</span>
            </Link>

            <Link
              href="/citizen/profile"
              className="flex items-center space-x-3 px-4 py-3 rounded-xl bg-white text-blue-950 font-medium"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Profile</span>
            </Link>

            <Link
              href="/citizen/payments"
              className="flex items-center space-x-3 px-4 py-3 rounded-xl text-blue-200/70 hover:bg-white/10 hover:text-white transition-all"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
              </svg>
              <span>Payments</span>
            </Link>
          </nav>

          <div className="p-4 border-t border-white/10">
            <button
              onClick={handleLogout}
              className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-red-300 hover:bg-red-500/20 transition-all"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              <span>Logout</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Main Content */}
      <main className="lg:ml-72 min-h-screen">
        <header className="sticky top-0 z-30 bg-white border-b border-blue-200 shadow-sm">
          <div className="flex items-center justify-between px-6 py-4">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="lg:hidden p-2 hover:bg-blue-50 rounded-lg"
              >
                <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <div>
                <h2 className="text-2xl font-black text-blue-950">My Profile</h2>
                <p className="text-blue-800/60 text-sm">View and update your account details</p>
              </div>
            </div>
          </div>
        </header>

        <div className="p-6 max-w-2xl">
          {message && (
            <div className={`mb-6 p-4 rounded-xl font-medium ${messageType === 'success' ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
              {message}
            </div>
          )}

          {/* Read-only info */}
          <div className="bg-white rounded-2xl shadow-sm p-6 mb-6">
            <h3 className="text-lg font-bold text-blue-950 mb-4">Account Information</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-blue-800/60 mb-1">Email</label>
                <div className="px-4 py-3 bg-blue-50 rounded-xl text-blue-950 font-medium">{user?.email || 'â€”'}</div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-blue-800/60 mb-1">NIC Number</label>
                <div className="px-4 py-3 bg-blue-50 rounded-xl text-blue-950 font-medium font-mono">{user?.nic || 'â€”'}</div>
              </div>
              <div>
                <label className="block text-sm font-semibold text-blue-800/60 mb-1">Role</label>
                <div className="px-4 py-3 bg-blue-50 rounded-xl text-blue-950 font-medium capitalize">{user?.role || 'â€”'}</div>
              </div>
            </div>
          </div>

          {/* Editable fields */}
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <h3 className="text-lg font-bold text-blue-950 mb-4">Edit Profile</h3>
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-blue-950 mb-1">Full Name</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-4 py-3 bg-blue-50 border-0 rounded-xl text-blue-950 focus:ring-2 focus:ring-blue-950"
                  placeholder="Your full name"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-blue-950 mb-1">Phone Number</label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-4 py-3 bg-blue-50 border-0 rounded-xl text-blue-950 focus:ring-2 focus:ring-blue-950"
                  placeholder="+94 7X XXX XXXX"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-blue-950 mb-1">Language Preference</label>
                <select
                  value={formData.language_preference}
                  onChange={(e) => setFormData({ ...formData, language_preference: e.target.value })}
                  className="w-full px-4 py-3 bg-blue-50 border-0 rounded-xl text-blue-950 focus:ring-2 focus:ring-blue-950"
                >
                  <option value="en">English</option>
                  <option value="si">Sinhala (à·ƒà·’à¶‚à·„à¶½)</option>
                  <option value="ta">Tamil (à®¤à®®à®¿à®´à¯)</option>
                </select>
              </div>

              <button
                onClick={handleSave}
                disabled={saving}
                className="w-full py-3 bg-blue-950 text-white font-semibold rounded-xl hover:bg-blue-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
