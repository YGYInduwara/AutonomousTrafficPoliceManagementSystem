'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import AdminSidebar from '@/components/AdminSidebar';

interface PendingUser {
  _id: string;
  name: string;
  nic: string;
  phone: string;
  role: string;
  createdAt: string;
}

export default function AdminApprovals({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = use(params);
  const router = useRouter();
  const [users, setUsers] = useState<PendingUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [admin, setAdmin] = useState<any>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');

    if (!token || !userData) {
      router.push(`/${locale}/login`);
      return;
    }

    const parsedUser = JSON.parse(userData);
    if (parsedUser.role !== 'admin') {
      router.push(`/${locale}/login`);
      return;
    }

    setAdmin(parsedUser);
    fetchPendingUsers(token);
  }, [router]);

  const fetchPendingUsers = async (token: string) => {
    try {
      const response = await axios.get('/api/admin/pending-users', {
        headers: { Authorization: `Bearer ${token}` },
      });
      setUsers(response.data.users);
    } catch (err) {
      console.error('Failed to fetch pending users:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (userId: string) => {
    if (!confirm('Are you sure you want to approve this user? Credentials will be sent via SMS.')) return;

    setActionLoading(userId);
    try {
      const token = localStorage.getItem('token');
      await axios.post('/api/admin/approve-user', { userId }, {
        headers: { Authorization: `Bearer ${token}` },
      });
      
      setUsers(prev => prev.filter(u => u._id !== userId));
      alert('User approved successfully!');
    } catch (err: any) {
      alert(err.response?.data?.error || 'Approval failed');
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) return <div className="min-h-screen bg-gray-50 flex items-center justify-center font-bold">Loading Approvals...</div>;

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <AdminSidebar user={admin} sidebarOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} onLogout={() => { localStorage.clear(); router.push(`/${locale}/login`); }} />
      
      <main className="flex-1 lg:ml-64 p-8">
        <div className="max-w-6xl mx-auto">
          <div className="mb-10">
            <h1 className="text-4xl font-black text-blue-950 tracking-tight">Pending Approvals</h1>
            <p className="text-gray-500 mt-2 font-medium">Manage and approve new user registration requests.</p>
          </div>

          <div className="grid gap-6">
            {users.length === 0 ? (
              <div className="bg-white rounded-3xl p-16 text-center border-2 border-dashed border-gray-200">
                <div className="w-20 h-20 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4 text-4xl">📭</div>
                <h3 className="text-xl font-bold text-gray-900">No Pending Requests</h3>
                <p className="text-gray-500 mt-1">All registration requests have been processed.</p>
              </div>
            ) : (
              users.map(user => (
                <div key={user._id} className="bg-white rounded-[2rem] p-8 shadow-sm border border-gray-100 flex flex-col md:flex-row items-center justify-between gap-6 hover:shadow-xl transition-all">
                  <div className="flex items-center gap-6">
                    <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center text-2xl font-black text-blue-950 shadow-inner">
                      {user.name.charAt(0)}
                    </div>
                    <div>
                      <div className="flex items-center gap-3 mb-1">
                        <h3 className="text-xl font-bold text-gray-900">{user.name}</h3>
                        <span className="px-3 py-1 bg-blue-950 text-white text-[10px] font-black uppercase rounded-full tracking-widest">
                          {user.role}
                        </span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
                        <p className="text-sm text-gray-500 flex items-center gap-2">
                          <span className="font-bold text-gray-400 text-xs">NIC:</span> {user.nic}
                        </p>
                        <p className="text-sm text-gray-500 flex items-center gap-2">
                          <span className="font-bold text-gray-400 text-xs">PHONE:</span> {user.phone}
                        </p>
                        <p className="text-sm text-gray-400 flex items-center gap-2 mt-1">
                          <span className="font-bold text-xs">REQUESTED:</span> {new Date(user.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 w-full md:w-auto">
                    <button
                      onClick={() => handleApprove(user._id)}
                      disabled={!!actionLoading}
                      className="flex-1 md:flex-none px-8 py-4 bg-blue-950 text-white font-bold rounded-2xl hover:bg-blue-900 transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {actionLoading === user._id ? (
                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : 'Approve & Send SMS'}
                    </button>
                    <button 
                      className="px-6 py-4 bg-red-50 text-red-600 font-bold rounded-2xl hover:bg-red-100 transition-all"
                      onClick={() => alert('Reject functionality coming soon.')}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
