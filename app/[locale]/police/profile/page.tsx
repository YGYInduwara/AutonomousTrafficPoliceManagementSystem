'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { POLICE_STATIONS } from '@/lib/policeStations';

interface UserProfile {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  nic?: string;
  role: string;
  officerId?: string;
  department?: string;
  branch?: string;
  bank_account?: {
    bank_name: string;
    account_number: string;
    account_holder: string;
    branch: string;
  };
}

function ReadOnlyField({ label, value }: { label: string; value?: string }) {
  return (
    <div>
      <label className="block text-sm font-semibold text-blue-950 mb-2">{label}</label>
      <div className="w-full px-4 py-3 bg-gray-100 border-2 border-gray-100 rounded-xl text-gray-500 text-sm select-all cursor-default flex items-center justify-between">
        <span>{value || '—'}</span>
        <span className="ml-2 text-xs text-gray-400 font-medium bg-gray-200 px-2 py-0.5 rounded-full flex-shrink-0">locked</span>
      </div>
    </div>
  );
}

export default function PoliceProfile() {
  const router = useRouter();
  const pathname = usePathname();
  const locale = pathname?.split('/')[1] || 'en';
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'success' | 'error' | ''>('');

  const [phone, setPhone] = useState('');
  const [branch, setBranch] = useState('');

  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const menuItems = [
    { name: 'Dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6', href: '/police/dashboard' },
    { name: 'My Profile', icon: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z', active: true, href: '/police/profile' },
  ];

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    if (!token || !userData) { router.push(`/${locale}/login`); return; }
    try {
      const u = JSON.parse(userData);
      if (u.role !== 'police') { router.push(`/${locale}/login`); return; }
      // Seed UI immediately from localStorage, then fetch fresh data from API
      setUser(u);
      setPhone(u.phone || '');
      setBranch(u.branch || '');
      // Fetch fresh profile (DB source of truth for branch, bank_account, etc.)
      // Merge into localStorage: only overwrite branch if DB has a real value,
      // so a racing save is never wiped by this stale page-load GET.
      fetch('/api/police/profile/update', { headers: { Authorization: `Bearer ${token}` } })
        .then(r => r.json())
        .then(data => {
          if (data.success && data.user) {
            setUser(data.user);
            setPhone(data.user.phone || '');
            setBranch(prev => data.user.branch || prev);
            try {
              const stored = JSON.parse(localStorage.getItem('user') || '{}');
              const merged = { ...data.user, branch: data.user.branch || stored.branch || '' };
              localStorage.setItem('user', JSON.stringify(merged));
            } catch { /* silent */ }
          }
        })
        .catch(() => {/* silent — localStorage values already set */})
        .finally(() => setLoading(false));
    } catch { router.push(`/${locale}/login`); setLoading(false); }
  }, [router]);

  const showMsg = (type: 'success' | 'error', text: string) => {
    setMessageType(type);
    setMessage(text);
    setTimeout(() => setMessage(''), 5000);
  };

  const handleProfileUpdate = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setUpdating(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/police/profile/update', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ phone, branch }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to update profile');
      showMsg('success', 'Profile updated successfully!');
      // PUT returns { new: true } — full updated document including bank_account
      // Use it directly so we never overwrite branch with stale re-fetch data
      if (data.user) {
        setUser(data.user);
        setPhone(data.user.phone || '');
        setBranch(data.user.branch || branch);
        localStorage.setItem('user', JSON.stringify(data.user));
      }
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to update profile');
    } finally {
      setUpdating(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordData.newPassword !== passwordData.confirmPassword) {
      showMsg('error', 'New passwords do not match'); return;
    }
    if (passwordData.newPassword.length < 6) {
      showMsg('error', 'Password must be at least 6 characters'); return;
    }
    setUpdating(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/police/profile/change-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ currentPassword: passwordData.currentPassword, newPassword: passwordData.newPassword }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || 'Failed to change password');
      showMsg('success', 'Password changed successfully!');
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err) {
      showMsg('error', err instanceof Error ? err.message : 'Failed to change password');
    } finally {
      setUpdating(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push(`/${locale}/login`);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-blue-50/50 flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-950 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside className={`fixed inset-y-0 left-0 w-72 bg-blue-950 flex flex-col z-50 transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 transition-transform duration-300`}>
        <div className="p-6 border-b border-white/10 flex-shrink-0">
          <Link href={`/${locale}`} className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center overflow-hidden">
              <img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" />
            </div>
            <div>
              <span className="text-white font-black text-xl block">ATPMS</span>
              <span className="text-blue-200/60 text-xs">Police Portal</span>
            </div>
          </Link>
        </div>

        <div className="px-5 py-4 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-11 h-11 bg-blue-700 rounded-full flex items-center justify-center text-white font-bold text-lg flex-shrink-0">
              {user?.name?.charAt(0)?.toUpperCase() || 'P'}
            </div>
            <div className="min-w-0">
              <div className="text-white font-semibold text-sm truncate">{user?.name}</div>
              <div className="text-blue-200/60 text-xs">Police Officer</div>
            </div>
          </div>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {menuItems.map((item, i) => (
            <Link key={i} href={item.href || '#'}
              className={`flex items-center space-x-3 px-4 py-3 rounded-xl text-sm transition-all ${item.active ? 'bg-white/15 text-white font-semibold' : 'text-blue-200/70 hover:bg-white/10 hover:text-white'}`}
            >
              <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
              </svg>
              <span>{item.name}</span>
            </Link>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10 flex-shrink-0">
          <button onClick={handleLogout} className="w-full flex items-center space-x-2 px-4 py-3 bg-red-600/20 hover:bg-red-600/40 text-red-200 rounded-xl transition-colors font-medium text-sm">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {sidebarOpen && <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />}

      {/* Main */}
      <main className="flex-1 lg:ml-72 min-w-0">
        <header className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm px-4 sm:px-6 py-4 flex items-center gap-4">
          <button onClick={() => setSidebarOpen(true)} className="lg:hidden p-2 rounded-lg hover:bg-blue-50">
            <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <div>
            <h1 className="text-xl font-black text-blue-950">My Profile</h1>
            <p className="text-xs text-gray-400">Manage your contact details and bank account</p>
          </div>
        </header>

        <div className="p-4 sm:p-6 lg:p-8 max-w-4xl space-y-6">
          {message && (
            <div className={`px-4 py-3 rounded-xl text-sm font-medium border-l-4 ${messageType === 'success' ? 'bg-green-50 border-green-500 text-green-700' : 'bg-red-50 border-red-500 text-red-700'}`}>
              {message}
            </div>
          )}

          {/* ── Identity Card (read-only) ── */}
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-9 h-9 rounded-xl bg-blue-100 flex items-center justify-center">
                <svg className="w-5 h-5 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2" />
                </svg>
              </div>
              <div>
                <h2 className="text-base font-bold text-blue-950">Identity Information</h2>
                <p className="text-xs text-gray-400">These fields are locked and cannot be changed after registration</p>
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-5">
              <ReadOnlyField label="Full Name" value={user?.name} />
              <ReadOnlyField label="Email Address" value={user?.email} />
              <ReadOnlyField label="NIC Number" value={user?.nic} />
              <ReadOnlyField label="Officer ID" value={user?.officerId} />
            </div>
          </div>

          {/* ── Assignment Info ── */}
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-9 h-9 rounded-xl bg-indigo-100 flex items-center justify-center">
                <svg className="w-5 h-5 text-indigo-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              </div>
              <div>
                <h2 className="text-base font-bold text-blue-950">Assignment Details</h2>
                <p className="text-xs text-gray-400">Department is locked. You can update your assigned station below.</p>
              </div>
            </div>
            <div className="grid md:grid-cols-2 gap-5">
              <ReadOnlyField label="Department" value={user?.department} />
              <div>
                <label className="block text-sm font-semibold text-blue-950 mb-2">Branch / Station</label>
                <select
                  value={branch}
                  onChange={e => setBranch(e.target.value)}
                  className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 focus:border-blue-950 focus:outline-none transition-colors text-sm"
                >
                  <option value="">— Select station —</option>
                  {(() => {
                    const grouped = POLICE_STATIONS.reduce<Record<string, typeof POLICE_STATIONS>>((acc, s) => {
                      if (!acc[s.division]) acc[s.division] = [];
                      acc[s.division].push(s);
                      return acc;
                    }, {});
                    return Object.entries(grouped).map(([division, stations]) => (
                      <optgroup key={division} label={division}>
                        {stations.map(s => (
                          <option key={s.id} value={s.name}>{s.name}</option>
                        ))}
                      </optgroup>
                    ));
                  })()}
                </select>
                <p className="text-xs text-gray-400 mt-1">Select the police station you are currently assigned to.</p>
              </div>
            </div>
            {branch !== (user?.branch || '') && (
              <div className="mt-4 flex justify-end">
                <button
                  onClick={() => handleProfileUpdate()}
                  disabled={updating}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold rounded-xl transition-colors disabled:opacity-50 flex items-center gap-2"
                >
                  {updating ? <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /> : null}
                  Save Station
                </button>
              </div>
            )}
          </div>

          {/* ── Editable: Contact ── */}
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-9 h-9 rounded-xl bg-green-100 flex items-center justify-center">
                <svg className="w-5 h-5 text-green-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                </svg>
              </div>
              <div>
                <h2 className="text-base font-bold text-blue-950">Contact Details</h2>
                <p className="text-xs text-gray-400">Update your phone number</p>
              </div>
            </div>

            <form onSubmit={handleProfileUpdate} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-blue-950 mb-2">Phone Number</label>
                <input
                  type="tel"
                  value={phone}
                  onChange={e => setPhone(e.target.value)}
                  placeholder="e.g. 0771234567"
                  className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 focus:border-blue-950 focus:outline-none transition-colors"
                />
              </div>
              <button
                type="submit"
                disabled={updating}
                className="w-full py-3 bg-blue-950 text-white font-bold rounded-xl hover:bg-blue-900 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {updating ? (
                  <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /><span>Saving...</span></>
                ) : (
                  <><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg><span>Save Changes</span></>
                )}
              </button>
            </form>
          </div>

          {/* ── Bank Account (read-only, set by admin) ── */}
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-9 h-9 rounded-xl bg-yellow-100 flex items-center justify-center">
                <svg className="w-5 h-5 text-yellow-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                </svg>
              </div>
              <div>
                <h2 className="text-base font-bold text-blue-950">Department Bank Account</h2>
                <p className="text-xs text-gray-400">Set by admin — used for GovPay fine collection. Contact your administrator to update.</p>
              </div>
            </div>
            {user?.bank_account?.account_number ? (
              <div className="grid md:grid-cols-2 gap-4">
                {[
                  { label: 'Bank Name',      value: user.bank_account.bank_name },
                  { label: 'Account Number', value: user.bank_account.account_number },
                  { label: 'Account Holder', value: user.bank_account.account_holder },
                  { label: 'Bank Branch',    value: user.bank_account.branch },
                ].map(f => (
                  <div key={f.label}>
                    <p className="text-xs text-gray-400 mb-1">{f.label}</p>
                    <div className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl text-sm text-gray-700 font-medium flex items-center justify-between">
                      <span>{f.value || '—'}</span>
                      <span className="text-xs text-gray-400 bg-gray-200 px-2 py-0.5 rounded-full ml-2 flex-shrink-0">locked</span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-3 p-4 bg-yellow-50 border border-yellow-200 rounded-xl">
                <svg className="w-5 h-5 text-yellow-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
                <p className="text-sm text-yellow-800">No bank account has been set for your profile yet. Ask your administrator to add the department bank account.</p>
              </div>
            )}
          </div>

          {/* ── Change Password ── */}
          <div className="bg-white rounded-2xl shadow-sm p-6">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-9 h-9 rounded-xl bg-orange-100 flex items-center justify-center">
                <svg className="w-5 h-5 text-orange-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                </svg>
              </div>
              <div>
                <h2 className="text-base font-bold text-blue-950">Change Password</h2>
                <p className="text-xs text-gray-400">Update your login password</p>
              </div>
            </div>

            <form onSubmit={handlePasswordChange} className="max-w-lg space-y-4">
              {[
                { key: 'currentPassword', label: 'Current Password' },
                { key: 'newPassword',     label: 'New Password',     hint: 'At least 6 characters' },
                { key: 'confirmPassword', label: 'Confirm New Password' },
              ].map(f => (
                <div key={f.key}>
                  <label className="block text-sm font-semibold text-blue-950 mb-1">{f.label}</label>
                  <input
                    type="password"
                    value={(passwordData as any)[f.key]}
                    onChange={e => setPasswordData(prev => ({ ...prev, [f.key]: e.target.value }))}
                    required
                    className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 focus:border-blue-950 focus:outline-none transition-colors"
                  />
                  {f.hint && <p className="text-xs text-gray-400 mt-1">{f.hint}</p>}
                </div>
              ))}
              <button
                type="submit"
                disabled={updating}
                className="w-full py-3 bg-green-600 text-white font-bold rounded-xl hover:bg-green-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {updating ? (
                  <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" /><span>Changing...</span></>
                ) : (
                  <><svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" /></svg><span>Change Password</span></>
                )}
              </button>
            </form>
          </div>

        </div>
      </main>
    </div>
  );
}
