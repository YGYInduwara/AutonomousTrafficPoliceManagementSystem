'use client';

import Link from 'next/link';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';

interface UserProfile {
    _id: string;
    name: string;
    email: string;
    phone?: string;
    nic?: string;
    role: string;
}

export default function PoliceProfile() {
    const router = useRouter();
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [user, setUser] = useState<UserProfile | null>(null);
    const [loading, setLoading] = useState(true);
    const [updating, setUpdating] = useState(false);
    const [message, setMessage] = useState('');
    const [messageType, setMessageType] = useState<'success' | 'error' | ''>('');

    // Form states
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        nic: '',
    });

    const [passwordData, setPasswordData] = useState({
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
    });

    const menuItems = [
        { name: 'Dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6', href: '/police/dashboard' },
        { name: 'Add Fine', icon: 'M12 4v16m8-8H4', href: '/police/add-fine' },
        { name: 'My Records', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2', href: '/police/records' },
        //{ name: 'Fine Calculator', icon: 'M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z', href: '/police/calculator' },
        { name: 'Verify License', icon: 'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z', href: '/police/verify' },
        { name: 'Locations', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z', href: '/police/locations' },
        { name: 'My Profile', icon: 'M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z', active: true, href: '/police/profile' },
    ];

    useEffect(() => {
        checkAuth();
    }, []);

    const checkAuth = async () => {
        const token = localStorage.getItem('token');
        const userData = localStorage.getItem('user');

        if (!token || !userData) {
            router.push('/login');
            return;
        }

        try {
            const parsedUser = JSON.parse(userData);
            if (parsedUser.role !== 'police') {
                router.push('/login');
                return;
            }
            setUser(parsedUser);
            setFormData({
                name: parsedUser.name || '',
                email: parsedUser.email || '',
                phone: parsedUser.phone || '',
                nic: parsedUser.nic || '',
            });
        } catch (error) {
            router.push('/login');
        } finally {
            setLoading(false);
        }
    };

    const handleProfileUpdate = async (e: React.FormEvent) => {
        e.preventDefault();
        setUpdating(true);
        setMessage('');

        try {
            const token = localStorage.getItem('token');
            const response = await fetch('/api/police/profile/update', {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify({
                    name: formData.name,
                    email: formData.email,
                    phone: formData.phone,
                    nic: formData.nic,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Failed to update profile');
            }

            setMessageType('success');
            setMessage('Profile updated successfully!');
            
            // Update localStorage
            const updatedUser = { ...user, ...formData };
            localStorage.setItem('user', JSON.stringify(updatedUser));
            setUser(updatedUser as any);

            setTimeout(() => setMessage(''), 5000);
        } catch (error) {
            setMessageType('error');
            setMessage(error instanceof Error ? error.message : 'Failed to update profile');
        } finally {
            setUpdating(false);
        }
    };

    const handlePasswordChange = async (e: React.FormEvent) => {
        e.preventDefault();

        if (passwordData.newPassword !== passwordData.confirmPassword) {
            setMessageType('error');
            setMessage('New passwords do not match');
            return;
        }

        if (passwordData.newPassword.length < 6) {
            setMessageType('error');
            setMessage('Password must be at least 6 characters long');
            return;
        }

        setUpdating(true);
        setMessage('');

        try {
            const token = localStorage.getItem('token');
            const response = await fetch('/api/police/profile/change-password', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${token}`,
                },
                body: JSON.stringify({
                    currentPassword: passwordData.currentPassword,
                    newPassword: passwordData.newPassword,
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                throw new Error(data.message || 'Failed to change password');
            }

            setMessageType('success');
            setMessage('Password changed successfully!');
            setPasswordData({
                currentPassword: '',
                newPassword: '',
                confirmPassword: '',
            });

            setTimeout(() => setMessage(''), 5000);
        } catch (error) {
            setMessageType('error');
            setMessage(error instanceof Error ? error.message : 'Failed to change password');
        } finally {
            setUpdating(false);
        }
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        router.push('/login');
    };

    if (loading) {
        return (
            <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-50 flex items-center justify-center">
                <div className="text-center">
                    <div className="inline-block w-12 h-12 border-4 border-blue-200 border-t-blue-950 rounded-full animate-spin mb-4"></div>
                    <p className="text-blue-800/60">Loading profile...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-50">
            {/* Fixed Background Elements */}
            <div className="fixed inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-20 right-20 w-96 h-96 bg-blue-100/20 rounded-full blur-3xl animate-pulse"></div>
                <div className="absolute bottom-40 left-10 w-72 h-72 bg-blue-100/15 rounded-full blur-3xl animate-pulse" style={{ animationDelay: '1s' }}></div>
            </div>

            {/* Sidebar */}
            <aside className={`fixed inset-y-0 left-0 w-72 bg-gradient-to-b from-blue-950 to-blue-900 transform ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0 transition-transform duration-300 z-50 shadow-2xl`}>
                <div className="flex flex-col h-full">
                    {/* Logo */}
                    <div className="p-6 border-b border-white/10">
                        <Link href="/" className="flex items-center space-x-3 group">
                            <div className="w-10 h-10 bg-gradient-to-br from-white to-blue-100 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform">
                                <span className="text-blue-950 font-black text-lg">A</span>
                            </div>
                            <div>
                                <span className="text-white font-bold text-xl block">ATPMS</span>
                                <span className="text-blue-200/60 text-xs">Police Portal</span>
                            </div>
                        </Link>
                    </div>

                    {/* Officer Info */}
                    <div className="p-6 border-b border-white/10">
                        <div className="flex items-center space-x-3">
                            <div className="w-12 h-12 bg-gradient-to-br from-blue-400 to-blue-600 rounded-full flex items-center justify-center">
                                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                                </svg>
                            </div>
                            <div>
                                <div className="text-white font-semibold">{user?.name}</div>
                                <div className="text-blue-200/60 text-sm">Police Officer</div>
                            </div>
                        </div>
                    </div>

                    {/* Navigation */}
                    <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
                        {menuItems.map((item, index) => (
                            <Link
                                key={index}
                                href={item.href || '#'}
                                className={`flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-300 ${item.active
                                    ? 'bg-white text-blue-950 shadow-lg'
                                    : 'text-blue-200/70 hover:bg-white/10 hover:text-white'
                                    }`}
                            >
                                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={item.icon} />
                                </svg>
                                <span className="font-medium">{item.name}</span>
                            </Link>
                        ))}
                    </nav>

                    {/* Logout */}
                    <div className="p-4 border-t border-white/10">
                        <button
                            onClick={handleLogout}
                            className="w-full flex items-center space-x-3 px-4 py-3 text-blue-200/70 hover:bg-red-500 hover:text-white rounded-xl transition-all duration-300"
                        >
                            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                            </svg>
                            <span className="font-medium">Logout</span>
                        </button>
                    </div>
                </div>
            </aside>

            {/* Mobile Toggle */}
            <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="fixed top-6 left-6 z-40 lg:hidden p-2 bg-white rounded-xl shadow-lg text-blue-950"
            >
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
            </button>

            {/* Main Content */}
            <main className="lg:ml-72 relative z-10">
                <div className="p-4 sm:p-6 lg:p-8">
                    {/* Header */}
                    <div className="mb-8">
                        <h1 className="text-4xl font-black text-blue-950 mb-2">My Profile</h1>
                        <p className="text-blue-800/60">Manage your account settings and change your password</p>
                    </div>

                    {/* Message Alert */}
                    {message && (
                        <div className={`mb-6 p-4 rounded-xl border-l-4 ${messageType === 'success'
                            ? 'bg-green-50 border-green-500 text-green-700'
                            : 'bg-red-50 border-red-500 text-red-700'
                            }`}>
                            {message}
                        </div>
                    )}

                    <div className="grid lg:grid-cols-3 gap-6">
                        {/* Profile Information Card */}
                        <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-blue-100/50 p-6 hover:shadow-lg transition-shadow duration-300">
                            <div className="mb-6">
                                <h2 className="text-2xl font-bold text-blue-950">Profile Information</h2>
                                <p className="text-sm text-blue-800/60 mt-1">Update your personal details</p>
                            </div>

                            <form onSubmit={handleProfileUpdate} className="space-y-6">
                                <div className="grid md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-sm font-semibold text-blue-950 mb-2">Full Name</label>
                                        <input
                                            type="text"
                                            value={formData.name}
                                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                            className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 focus:border-blue-950 focus:outline-none transition-colors"
                                            required
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-blue-950 mb-2">Email</label>
                                        <input
                                            type="email"
                                            value={formData.email}
                                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                            className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 focus:border-blue-950 focus:outline-none transition-colors"
                                            required
                                        />
                                    </div>
                                </div>

                                <div className="grid md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-sm font-semibold text-blue-950 mb-2">Phone Number</label>
                                        <input
                                            type="tel"
                                            value={formData.phone}
                                            onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                            className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 focus:border-blue-950 focus:outline-none transition-colors"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-blue-950 mb-2">NIC</label>
                                        <input
                                            type="text"
                                            value={formData.nic}
                                            onChange={(e) => setFormData({ ...formData, nic: e.target.value })}
                                            className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 focus:border-blue-950 focus:outline-none transition-colors"
                                        />
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={updating}
                                    className="w-full py-3 bg-gradient-to-r from-blue-950 to-blue-800 text-white font-semibold rounded-xl hover:shadow-lg transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                                >
                                    {updating ? (
                                        <>
                                            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                                            Updating...
                                        </>
                                    ) : (
                                        <>
                                            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                            </svg>
                                            Update Profile
                                        </>
                                    )}
                                </button>
                            </form>
                        </div>

                        {/* Quick Stats Card */}
                        <div className="bg-gradient-to-br from-blue-950 to-blue-900 rounded-2xl shadow-sm p-6 text-white">
                            <div className="mb-6">
                                <h3 className="text-xl font-bold">Account Status</h3>
                                <p className="text-blue-200/60 text-sm mt-1">Your account information</p>
                            </div>

                            <div className="space-y-4">
                                <div className="bg-white/10 rounded-xl p-4">
                                    <div className="text-blue-200/60 text-xs font-semibold uppercase mb-1">Role</div>
                                    <div className="text-lg font-bold">{user?.role === 'police' ? 'Police Officer' : user?.role}</div>
                                </div>
                                <div className="bg-white/10 rounded-xl p-4">
                                    <div className="text-blue-200/60 text-xs font-semibold uppercase mb-1">Account Created</div>
                                    <div className="text-lg font-bold text-green-400">Active & Verified</div>
                                </div>
                                <div className="bg-white/10 rounded-xl p-4">
                                    <div className="text-blue-200/60 text-xs font-semibold uppercase mb-1">Status</div>
                                    <div className="flex items-center space-x-2">
                                        <span className="w-2 h-2 bg-green-400 rounded-full animate-pulse"></span>
                                        <span className="text-lg font-bold">Online</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Change Password Section */}
                    <div className="mt-6 bg-white rounded-2xl shadow-sm border border-blue-100/50 p-6 hover:shadow-lg transition-shadow duration-300">
                        <div className="mb-6">
                            <h2 className="text-2xl font-bold text-blue-950">Change Password</h2>
                            <p className="text-sm text-blue-800/60 mt-1">Update your password to a stronger one</p>
                        </div>

                        <form onSubmit={handlePasswordChange} className="max-w-2xl">
                            <div className="space-y-6">
                                <div>
                                    <label className="block text-sm font-semibold text-blue-950 mb-2">Current Password</label>
                                    <input
                                        type="password"
                                        value={passwordData.currentPassword}
                                        onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                                        className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 focus:border-blue-950 focus:outline-none transition-colors"
                                        required
                                    />
                                </div>

                                <div className="grid md:grid-cols-2 gap-6">
                                    <div>
                                        <label className="block text-sm font-semibold text-blue-950 mb-2">New Password</label>
                                        <input
                                            type="password"
                                            value={passwordData.newPassword}
                                            onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                                            className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 focus:border-blue-950 focus:outline-none transition-colors"
                                            required
                                        />
                                        <p className="text-xs text-blue-800/60 mt-1">At least 6 characters</p>
                                    </div>
                                    <div>
                                        <label className="block text-sm font-semibold text-blue-950 mb-2">Confirm Password</label>
                                        <input
                                            type="password"
                                            value={passwordData.confirmPassword}
                                            onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                                            className="w-full px-4 py-3 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 focus:border-blue-950 focus:outline-none transition-colors"
                                            required
                                        />
                                    </div>
                                </div>

                                <button
                                    type="submit"
                                    disabled={updating}
                                    className="w-full py-3 bg-gradient-to-r from-green-600 to-green-700 text-white font-semibold rounded-xl hover:shadow-lg transition-all duration-300 hover:scale-105 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center"
                                >
                                    {updating ? (
                                        <>
                                            <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2"></div>
                                            Changing Password...
                                        </>
                                    ) : (
                                        <>
                                            <svg className="w-5 h-5 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
                                            </svg>
                                            Change Password
                                        </>
                                    )}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            </main>
        </div>
    );
}
