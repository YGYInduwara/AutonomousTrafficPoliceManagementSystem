'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface DutyAssignment {
  _id: string;
  officer_id: string;
  officer_name: string;
  officer_phone: string;
  duty_location: string;
  latitude?: string;
  longitude?: string;
  duty_start_time: string;
  duty_end_time: string;
  high_risk_area: boolean;
  fines_in_area: number;
  sms_sent: boolean;
  sms_sent_at?: string;
  sms_message?: string;
  sms_response?: string;
  createdAt: string;
}

interface Officer {
  _id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
}

export default function DutyAssignmentsPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [assignments, setAssignments] = useState<DutyAssignment[]>([]);
  const [officers, setOfficers] = useState<Officer[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [message, setMessage] = useState('');
  const [messageType, setMessageType] = useState<'success' | 'error'>('');
  const [showForm, setShowForm] = useState(false);

  const [formData, setFormData] = useState({
    officer_id: '',
    duty_location: '',
    latitude: '',
    longitude: '',
    duty_start_time: '',
    duty_end_time: '',
  });

  const menuItems = [
    { name: 'Dashboard', href: '/admin/dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
    { name: 'Manage Officers', href: '/admin/policemans', icon: 'M12 4.354a4 4 0 110 5.292M15 21H3a6 6 0 010-12h12a6 6 0 010 12z' },
    { name: 'Manage Lawyers', href: '/admin/lawyers', icon: 'M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3' },
    { name: 'Manage Fines', href: '/admin/fines', icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
    { name: 'All Fines', href: '/admin/all-fines', icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
    { name: 'Violation Map', href: '/admin/locations', icon: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z' },
    { name: 'Duty Assignments', href: '/admin/duty-assignments', icon: 'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z', active: true },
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
      if (parsedUser.role !== 'admin') {
        router.push('/login');
        return;
      }
      setUser(parsedUser);
      fetchData(token);
    } catch (error) {
      router.push('/login');
    }
  };

  const fetchData = async (token: string) => {
    try {
      setLoading(true);

      const [assignmentsRes, officersRes] = await Promise.all([
        fetch('/api/admin/duty-assignments', {
          headers: { 'Authorization': `Bearer ${token}` },
        }),
        fetch('/api/admin/policemans', {
          headers: { 'Authorization': `Bearer ${token}` },
        }),
      ]);

      if (assignmentsRes.ok) {
        const data = await assignmentsRes.json();
        setAssignments(data.assignments || []);
      }

      if (officersRes.ok) {
        const data = await officersRes.json();
        setOfficers(data.policemans || []);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      showMessage('Failed to load data', 'error');
    } finally {
      setLoading(false);
    }
  };

  const showMessage = (msg: string, type: 'success' | 'error') => {
    setMessage(msg);
    setMessageType(type);
    setTimeout(() => setMessage(''), 4000);
  };

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.officer_id || !formData.duty_location || !formData.duty_start_time || !formData.duty_end_time) {
      showMessage('Please fill all required fields', 'error');
      return;
    }

    setCreating(true);

    try {
      const token = localStorage.getItem('token');
      const response = await fetch('/api/admin/duty-assignments', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          officer_id: formData.officer_id,
          duty_location: formData.duty_location,
          latitude: formData.latitude || undefined,
          longitude: formData.longitude || undefined,
          duty_start_time: formData.duty_start_time,
          duty_end_time: formData.duty_end_time,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to create assignment');
      }

      const data = await response.json();
      setAssignments([data.assignment, ...assignments]);
      setFormData({
        officer_id: '',
        duty_location: '',
        latitude: '',
        longitude: '',
        duty_start_time: '',
        duty_end_time: '',
      });
      setShowForm(false);

      let successMsg = 'Duty assignment created successfully';
      if (data.sms.sent) {
        successMsg += ' and SMS sent to officer';
      } else {
        successMsg += ' (SMS not sent: ' + data.sms.response + ')';
      }
      showMessage(successMsg, 'success');
    } catch (error) {
      showMessage(error instanceof Error ? error.message : 'Failed to create assignment', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleDeleteAssignment = async (id: string) => {
    if (!confirm('Are you sure you want to delete this assignment?')) {
      return;
    }

    try {
      const token = localStorage.getItem('token');
      const response = await fetch(`/api/admin/duty-assignments/${id}`, {
        method: 'DELETE',
        headers: { 'Authorization': `Bearer ${token}` },
      });

      if (!response.ok) {
        throw new Error('Failed to delete assignment');
      }

      setAssignments(assignments.filter(a => a._id !== id));
      showMessage('Assignment deleted successfully', 'success');
    } catch (error) {
      showMessage(error instanceof Error ? error.message : 'Failed to delete assignment', 'error');
    }
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/login');
  };

  const formatDateTime = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-950 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-blue-950 font-semibold">Loading assignments...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Sidebar */}
      <aside
        className={`${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } fixed left-0 top-0 h-screen w-64 bg-blue-950 text-white shadow-lg transition-transform duration-300 z-40 lg:translate-x-0 lg:relative`}
      >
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
                item.active ? 'bg-blue-800 text-white' : 'text-blue-100 hover:bg-blue-800'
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

      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/50 z-30 lg:hidden" onClick={() => setSidebarOpen(false)}></div>
      )}

      {/* Main Content */}
      <main className="flex-1 overflow-auto bg-gray-50">
        <div className="max-w-7xl mx-auto p-4 md:p-8">
          {/* Header */}
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mb-8">
            <div className="flex items-center gap-4">
              <button
                onClick={() => setSidebarOpen(!sidebarOpen)}
                className="lg:hidden p-2 rounded-lg bg-white shadow hover:shadow-lg"
              >
                <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <div>
                <h1 className="text-3xl md:text-4xl font-bold text-blue-950">Duty Assignments</h1>
                <p className="text-gray-600 mt-2">Manage officer duty assignments and send SMS notifications</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition font-semibold whitespace-nowrap"
            >
              Logout
            </button>
          </div>

          {/* Message Alert */}
          {message && (
            <div
              className={`mb-6 p-4 rounded-lg border-l-4 ${
                messageType === 'success'
                  ? 'bg-green-50 border-green-500 text-green-700'
                  : 'bg-red-50 border-red-500 text-red-700'
              }`}
            >
              {message}
            </div>
          )}

          {/* Create Button */}
          <div className="mb-8">
            <button
              onClick={() => setShowForm(!showForm)}
              className="px-6 py-3 bg-blue-950 text-white rounded-lg hover:bg-blue-800 transition font-semibold"
            >
              {showForm ? '✕ Cancel' : '+ Create New Assignment'}
            </button>
          </div>

          {/* Create Form */}
          {showForm && (
            <div className="bg-white rounded-lg shadow-lg p-6 md:p-8 mb-8">
              <h2 className="text-2xl font-bold text-blue-950 mb-6">Create Duty Assignment</h2>
              <form onSubmit={handleCreateAssignment} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Officer Selection */}
                  <div>
                    <label className="block text-sm font-semibold text-blue-950 mb-2">Select Officer *</label>
                    <select
                      value={formData.officer_id}
                      onChange={(e) => setFormData({ ...formData, officer_id: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-950 focus:border-transparent"
                    >
                      <option value="">Choose an officer...</option>
                      {officers.map((officer) => (
                        <option key={officer._id} value={officer._id}>
                          {officer.name} ({officer.phone})
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Duty Location */}
                  <div>
                    <label className="block text-sm font-semibold text-blue-950 mb-2">Duty Location *</label>
                    <input
                      type="text"
                      value={formData.duty_location}
                      onChange={(e) => setFormData({ ...formData, duty_location: e.target.value })}
                      placeholder="e.g., Main Street"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-950 focus:border-transparent"
                    />
                  </div>

                  {/* Start Time */}
                  <div>
                    <label className="block text-sm font-semibold text-blue-950 mb-2">Start Time *</label>
                    <input
                      type="datetime-local"
                      value={formData.duty_start_time}
                      onChange={(e) => setFormData({ ...formData, duty_start_time: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-950 focus:border-transparent"
                    />
                  </div>

                  {/* End Time */}
                  <div>
                    <label className="block text-sm font-semibold text-blue-950 mb-2">End Time *</label>
                    <input
                      type="datetime-local"
                      value={formData.duty_end_time}
                      onChange={(e) => setFormData({ ...formData, duty_end_time: e.target.value })}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-950 focus:border-transparent"
                    />
                  </div>

                  {/* Latitude */}
                  <div>
                    <label className="block text-sm font-semibold text-blue-950 mb-2">Latitude (Optional)</label>
                    <input
                      type="text"
                      value={formData.latitude}
                      onChange={(e) => setFormData({ ...formData, latitude: e.target.value })}
                      placeholder="e.g., 6.9271"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-950 focus:border-transparent"
                    />
                  </div>

                  {/* Longitude */}
                  <div>
                    <label className="block text-sm font-semibold text-blue-950 mb-2">Longitude (Optional)</label>
                    <input
                      type="text"
                      value={formData.longitude}
                      onChange={(e) => setFormData({ ...formData, longitude: e.target.value })}
                      placeholder="e.g., 80.7744"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-950 focus:border-transparent"
                    />
                  </div>
                </div>

                <div className="flex flex-col md:flex-row gap-3">
                  <button
                    type="submit"
                    disabled={creating}
                    className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition font-semibold disabled:opacity-50"
                  >
                    {creating ? 'Creating...' : 'Create & Send SMS'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowForm(false)}
                    className="px-6 py-3 bg-gray-400 text-white rounded-lg hover:bg-gray-500 transition font-semibold"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {/* Assignments Table */}
          <div className="bg-white rounded-lg shadow-lg overflow-hidden">
            {assignments.length === 0 ? (
              <div className="p-8 text-center">
                <p className="text-gray-600 text-lg">No duty assignments yet</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-blue-950 text-white">
                    <tr>
                      <th className="px-4 md:px-6 py-4 text-left font-semibold">Officer</th>
                      <th className="px-4 md:px-6 py-4 text-left font-semibold">Location</th>
                      <th className="px-4 md:px-6 py-4 text-left font-semibold">Duty Time</th>
                      <th className="px-4 md:px-6 py-4 text-left font-semibold">Risk</th>
                      <th className="px-4 md:px-6 py-4 text-left font-semibold">Fines</th>
                      <th className="px-4 md:px-6 py-4 text-left font-semibold">SMS</th>
                      <th className="px-4 md:px-6 py-4 text-center font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {assignments.map((assignment) => (
                      <tr key={assignment._id} className="hover:bg-gray-50 transition">
                        <td className="px-4 md:px-6 py-4">
                          <p className="font-semibold text-blue-950">{assignment.officer_name}</p>
                          <p className="text-xs text-gray-600">{assignment.officer_phone}</p>
                        </td>
                        <td className="px-4 md:px-6 py-4">
                          <p className="font-semibold text-blue-950">{assignment.duty_location}</p>
                        </td>
                        <td className="px-4 md:px-6 py-4 text-xs">
                          <p className="text-gray-700">{formatDateTime(assignment.duty_start_time)}</p>
                          <p className="text-gray-600">to {formatDateTime(assignment.duty_end_time)}</p>
                        </td>
                        <td className="px-4 md:px-6 py-4">
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${
                              assignment.high_risk_area ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                            }`}
                          >
                            {assignment.high_risk_area ? 'HIGH' : 'Normal'}
                          </span>
                        </td>
                        <td className="px-4 md:px-6 py-4">
                          <p className="font-semibold text-blue-950">{assignment.fines_in_area}</p>
                        </td>
                        <td className="px-4 md:px-6 py-4">
                          <span
                            className={`inline-block px-3 py-1 rounded-full text-xs font-semibold ${
                              assignment.sms_sent ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
                            }`}
                          >
                            {assignment.sms_sent ? 'Sent' : 'Pending'}
                          </span>
                        </td>
                        <td className="px-4 md:px-6 py-4 text-center">
                          <button
                            onClick={() => handleDeleteAssignment(assignment._id)}
                            className="px-3 py-1 bg-red-600 text-white rounded text-xs hover:bg-red-700 transition font-medium"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
