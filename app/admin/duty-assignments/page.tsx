'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import AdminSidebar from '@/components/AdminSidebar';
import dynamic from 'next/dynamic';
import type { PatrolAssignment } from '@/components/PatrolMap';

const PatrolMap = dynamic(() => import('@/components/PatrolMap'), {
  ssr: false,
  loading: () => (
    <div className="h-[500px] bg-gray-100 rounded-lg animate-pulse flex items-center justify-center text-gray-500 text-sm">
      Loading patrol map…
    </div>
  ),
});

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

interface RankedOfficer {
  _id: string;
  name: string;
  phone: string;
  branch: string;
  distance_km: number | null;
  has_history: boolean;
}

interface KMeansCluster {
  cluster_id: number;
  center_lat: number;
  center_lng: number;
  fine_count: number;
  high_risk: boolean;
  radius_km: number;
  location_label: string;
  suggested_officer_count: number;
  nearest_officers: RankedOfficer[];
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

  // Smart-Assign state
  const [showSmartAssign, setShowSmartAssign] = useState(false);
  const [smartAssigning, setSmartAssigning]   = useState(false);
  const [smartK, setSmartK]                   = useState(3);
  const [smartDays, setSmartDays]             = useState(90);
  const [smartDurationH, setSmartDurationH]   = useState(2);
  const [showMap, setShowMap]                 = useState(false);

  // K-Means state
  const [showKMeans, setShowKMeans] = useState(false);
  const [kValue, setKValue] = useState(3);
  const [kmDays, setKmDays] = useState(90);
  const [kmeansLoading, setKmeansLoading] = useState(false);
  const [kmeansClusters, setKmeansClusters] = useState<KMeansCluster[]>([]);
  const [kmeansTotal, setKmeansTotal] = useState(0);
  // clusterOfficers: Record<clusterId, string[]> — one entry per officer slot
  const [clusterOfficers, setClusterOfficers] = useState<Record<number, string[]>>({});
  // clusterSlotCounts: Record<clusterId, number> — how many slots admin wants
  const [clusterSlotCounts, setClusterSlotCounts] = useState<Record<number, number>>({});
  const [kmStartTime, setKmStartTime] = useState('');
  const [kmEndTime, setKmEndTime] = useState('');
  const [kmAssigning, setKmAssigning] = useState(false);

  const [formData, setFormData] = useState({
    officer_id: '',
    duty_location: '',
    latitude: '',
    longitude: '',
    duty_start_time: '',
    duty_end_time: '',
  });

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

  const handleRunKMeans = async () => {
    setKmeansLoading(true);
    setKmeansClusters([]);
    setClusterOfficers({});
    setClusterSlotCounts({});
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(
        `/api/admin/duty-assignments/kmeans?k=${kValue}&days=${kmDays}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to run K-Means');
      if (data.clusters.length === 0) {
        showMessage(data.message || 'No location data found for the selected period.', 'error');
      } else {
        const clusters: KMeansCluster[] = data.clusters;
        setKmeansClusters(clusters);
        setKmeansTotal(data.total_fines_analyzed);

        // Initialise slot counts from suggested_officer_count
        const initSlots: Record<number, number> = {};
        // Pre-fill officer slots with the nearest ranked officers
        const initOfficers: Record<number, string[]> = {};
        clusters.forEach((c) => {
          const n = c.suggested_officer_count;
          initSlots[c.cluster_id] = n;
          initOfficers[c.cluster_id] = Array.from({ length: n }, (_, i) =>
            c.nearest_officers[i]?._id ?? ''
          );
        });
        setClusterSlotCounts(initSlots);
        setClusterOfficers(initOfficers);
      }
    } catch (err: any) {
      showMessage(err.message || 'K-Means analysis failed', 'error');
    } finally {
      setKmeansLoading(false);
    }
  };

  const handleKMeansAssignAll = async () => {
    if (!kmStartTime || !kmEndTime) {
      showMessage('Please set duty start and end times', 'error');
      return;
    }

    // Collect all (clusterId, officerId) pairs, skip empty slots
    const pairs: { cluster: KMeansCluster; officerId: string }[] = [];
    for (const cluster of kmeansClusters) {
      const slots = clusterOfficers[cluster.cluster_id] ?? [];
      const filled = slots.filter(Boolean);
      if (filled.length === 0) {
        showMessage(`Zone ${cluster.cluster_id + 1} has no officers assigned`, 'error');
        return;
      }
      filled.forEach((oid) => pairs.push({ cluster, officerId: oid }));
    }

    setKmAssigning(true);
    const token = localStorage.getItem('token');
    let created = 0;
    let failed = 0;

    for (const { cluster, officerId } of pairs) {
      try {
        const res = await fetch('/api/admin/duty-assignments', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            officer_id: officerId,
            duty_location: cluster.location_label,
            latitude: cluster.center_lat.toString(),
            longitude: cluster.center_lng.toString(),
            duty_start_time: kmStartTime,
            duty_end_time: kmEndTime,
          }),
        });
        const d = await res.json();
        if (res.ok) {
          setAssignments((prev) => [d.assignment, ...prev]);
          created++;
        } else {
          failed++;
        }
      } catch {
        failed++;
      }
    }

    setKmAssigning(false);
    showMessage(
      `${created} assignment${created !== 1 ? 's' : ''} created${failed > 0 ? `, ${failed} failed` : ''}`,
      created > 0 ? 'success' : 'error'
    );
    if (failed === 0) {
      setShowKMeans(false);
      setKmeansClusters([]);
      setClusterOfficers({});
      setClusterSlotCounts({});
    }
  };

  const handleSmartAssign = async () => {
    setSmartAssigning(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/duty-assignments/smart-assign', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ k: smartK, days: smartDays, duty_duration_h: smartDurationH }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        showMessage(data.message || data.error || 'Smart Assign failed', 'error');
        return;
      }
      // Prepend new assignments to the list
      setAssignments((prev) => [...(data.assignments || []), ...prev]);
      showMessage(
        `Smart Assign created ${data.assignments_created} assignment(s) from ${data.algorithm_summary.total_fines_analysed} real fine records.`,
        'success'
      );
      setShowSmartAssign(false);
    } catch (err: any) {
      showMessage(err.message || 'Smart Assign error', 'error');
    } finally {
      setSmartAssigning(false);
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
      <AdminSidebar
        user={user}
        sidebarOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        onLogout={handleLogout}
      />

      {/* Main Content */}
      <main className="flex-1 overflow-auto bg-gray-50 lg:ml-64">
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

          {/* Action Buttons */}
          <div className="mb-8 flex flex-wrap gap-3">
            <button
              onClick={() => { setShowForm(!showForm); setShowKMeans(false); setShowSmartAssign(false); }}
              className="px-6 py-3 bg-blue-950 text-white rounded-lg hover:bg-blue-800 transition font-semibold"
            >
              {showForm ? '✕ Cancel' : '+ Create New Assignment'}
            </button>
            <button
              onClick={() => { setShowKMeans(!showKMeans); setShowForm(false); setShowSmartAssign(false); }}
              className="px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition font-semibold flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
              </svg>
              {showKMeans ? '✕ Close K-Means' : 'K-Means Auto Assign'}
            </button>
            <button
              onClick={() => { setShowSmartAssign(!showSmartAssign); setShowForm(false); setShowKMeans(false); }}
              className="px-6 py-3 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition font-semibold flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
              {showSmartAssign ? '✕ Close Smart Assign' : 'Smart Assign (Peak Hours)'}
            </button>
            <button
              onClick={() => setShowMap(!showMap)}
              className="px-6 py-3 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition font-semibold flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
              </svg>
              {showMap ? '✕ Hide Map' : 'View Patrol Map'}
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

          {/* Smart Assign Panel */}
          {showSmartAssign && (
            <div className="bg-white rounded-lg shadow-lg p-6 md:p-8 mb-8">
              <h2 className="text-2xl font-bold text-blue-950 mb-1">Smart Assign — Peak Hour Analysis</h2>
              <p className="text-gray-500 text-sm mb-6">
                Fetches 100% real fine records, identifies future peak traffic hours using historical data,
                runs K-Means++ clustering on those hotspots, then auto-assigns Buddy Pairs (2 officers) per zone.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                <div>
                  <label className="block text-sm font-semibold text-blue-950 mb-1">Patrol Zones (K)</label>
                  <input
                    type="number" min={1} max={20} value={smartK}
                    onChange={(e) => setSmartK(Math.max(1, Math.min(20, parseInt(e.target.value) || 3)))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                  <p className="text-xs text-gray-400 mt-1">Number of hotspot clusters</p>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-blue-950 mb-1">History (Days)</label>
                  <input
                    type="number" min={1} max={365} value={smartDays}
                    onChange={(e) => setSmartDays(Math.max(1, Math.min(365, parseInt(e.target.value) || 90)))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                  <p className="text-xs text-gray-400 mt-1">Days of fine history to analyse</p>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-blue-950 mb-1">Shift Duration (Hours)</label>
                  <input
                    type="number" min={1} max={12} value={smartDurationH}
                    onChange={(e) => setSmartDurationH(Math.max(1, Math.min(12, parseInt(e.target.value) || 2)))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-emerald-500"
                  />
                  <p className="text-xs text-gray-400 mt-1">Length of each duty shift</p>
                </div>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 mb-5 text-xs text-amber-800">
                <strong>How it works:</strong> Groups real fines by hour-of-day → finds peak hours →
                filters to future hours only → clusters with K-Means++ → assigns 2 officers (buddy pair) per hotspot.
                No dummy data is used.
              </div>

              <button
                onClick={handleSmartAssign}
                disabled={smartAssigning}
                className="px-8 py-3 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition font-semibold disabled:opacity-50 flex items-center gap-2"
              >
                {smartAssigning ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    Analysing & Assigning…
                  </>
                ) : (
                  <>
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                    Run Smart Assign
                  </>
                )}
              </button>
            </div>
          )}

          {/* K-Means Panel */}
          {showKMeans && (
            <div className="bg-white rounded-lg shadow-lg p-6 md:p-8 mb-8">
              <h2 className="text-2xl font-bold text-blue-950 mb-2">K-Means Hotspot Auto Assign</h2>
              <p className="text-gray-500 text-sm mb-6">
                Clusters fine locations using the K-Means++ algorithm to identify high-density patrol zones, then lets you assign officers to each zone in one step.
              </p>

              {/* Config row */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
                <div>
                  <label className="block text-sm font-semibold text-blue-950 mb-1">
                    Number of Zones (K)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={kValue}
                    onChange={(e) => setKValue(Math.max(1, Math.min(20, parseInt(e.target.value) || 1)))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                  <p className="text-xs text-gray-400 mt-1">How many patrol clusters to create</p>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-blue-950 mb-1">
                    Analysis Period (Days)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={kmDays}
                    onChange={(e) => setKmDays(Math.max(1, Math.min(365, parseInt(e.target.value) || 90)))}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                  />
                  <p className="text-xs text-gray-400 mt-1">Look back N days for fine records</p>
                </div>
                <div className="flex items-end">
                  <button
                    onClick={handleRunKMeans}
                    disabled={kmeansLoading}
                    className="w-full px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition font-semibold disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {kmeansLoading ? (
                      <>
                        <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        Analyzing…
                      </>
                    ) : (
                      'Analyze Hotspots'
                    )}
                  </button>
                </div>
              </div>

              {/* Cluster results */}
              {kmeansClusters.length > 0 && (
                <>
                  <div className="mb-4 flex items-center gap-3">
                    <span className="text-sm text-gray-600">
                      {kmeansClusters.length} zone{kmeansClusters.length > 1 ? 's' : ''} identified from{' '}
                      <strong>{kmeansTotal}</strong> fine location{kmeansTotal > 1 ? 's' : ''}
                    </span>
                  </div>

                  {/* Global time inputs */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
                    <div>
                      <label className="block text-sm font-semibold text-blue-950 mb-1">Duty Start Time *</label>
                      <input
                        type="datetime-local"
                        value={kmStartTime}
                        onChange={(e) => setKmStartTime(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-blue-950 mb-1">Duty End Time *</label>
                      <input
                        type="datetime-local"
                        value={kmEndTime}
                        onChange={(e) => setKmEndTime(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                  </div>

                  {/* Cluster cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
                    {kmeansClusters.map((cluster) => {
                      const cid       = cluster.cluster_id;
                      const slotCount = clusterSlotCounts[cid] ?? cluster.suggested_officer_count;
                      const slots     = clusterOfficers[cid] ?? [];

                      const setSlot = (slotIdx: number, officerId: string) => {
                        setClusterOfficers((prev) => {
                          const arr = [...(prev[cid] ?? [])];
                          arr[slotIdx] = officerId;
                          return { ...prev, [cid]: arr };
                        });
                      };

                      const addSlot = () => {
                        setClusterSlotCounts((prev) => ({ ...prev, [cid]: slotCount + 1 }));
                        setClusterOfficers((prev) => ({ ...prev, [cid]: [...(prev[cid] ?? []), ''] }));
                      };

                      const removeSlot = (slotIdx: number) => {
                        if (slotCount <= 1) return;
                        setClusterSlotCounts((prev) => ({ ...prev, [cid]: slotCount - 1 }));
                        setClusterOfficers((prev) => {
                          const arr = [...(prev[cid] ?? [])];
                          arr.splice(slotIdx, 1);
                          return { ...prev, [cid]: arr };
                        });
                      };

                      return (
                        <div
                          key={cid}
                          className={`rounded-lg border p-4 ${
                            cluster.high_risk ? 'border-red-300 bg-red-50' : 'border-gray-200 bg-gray-50'
                          }`}
                        >
                          {/* Zone header */}
                          <div className="flex items-center justify-between mb-2">
                            <h3 className="font-bold text-blue-950 text-sm">Zone {cid + 1}</h3>
                            <span
                              className={`text-xs font-semibold px-2 py-0.5 rounded-full ${
                                cluster.high_risk ? 'bg-red-200 text-red-800' : 'bg-green-200 text-green-800'
                              }`}
                            >
                              {cluster.high_risk ? 'HIGH RISK' : 'Normal'}
                            </span>
                          </div>

                          {/* Stats */}
                          <div className="text-xs text-gray-600 space-y-0.5 mb-3">
                            <p>
                              <span className="font-semibold text-blue-900">{cluster.fine_count}</span> fines &nbsp;|&nbsp;
                              radius <span className="font-medium">{cluster.radius_km} km</span>
                            </p>
                            <p className="font-mono text-gray-400">
                              {cluster.center_lat.toFixed(5)}, {cluster.center_lng.toFixed(5)}
                            </p>
                            <p className="text-indigo-700 font-semibold">
                              Suggested: {cluster.suggested_officer_count} officer{cluster.suggested_officer_count > 1 ? 's' : ''}
                            </p>
                          </div>

                          {/* Officer slots */}
                          <div className="space-y-2 mb-2">
                            {Array.from({ length: slotCount }).map((_, slotIdx) => {
                              const selectedId = slots[slotIdx] ?? '';
                              return (
                                <div key={slotIdx} className="flex items-center gap-1">
                                  <select
                                    value={selectedId}
                                    onChange={(e) => setSlot(slotIdx, e.target.value)}
                                    className="flex-1 text-xs px-2 py-1.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 bg-white"
                                  >
                                    <option value="">— Officer {slotIdx + 1} —</option>
                                    {cluster.nearest_officers.map((o) => (
                                      <option key={o._id} value={o._id}>
                                        {o.name}
                                        {o.branch ? ` · ${o.branch}` : ''}
                                        {o.has_history && o.distance_km !== null
                                          ? ` (~${o.distance_km} km)`
                                          : ''}
                                      </option>
                                    ))}
                                  </select>
                                  {slotCount > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => removeSlot(slotIdx)}
                                      className="text-red-500 hover:text-red-700 text-lg leading-none px-1"
                                      title="Remove slot"
                                    >
                                      ×
                                    </button>
                                  )}
                                </div>
                              );
                            })}
                          </div>

                          {/* Add officer slot */}
                          <button
                            type="button"
                            onClick={addSlot}
                            className="text-xs text-indigo-600 hover:text-indigo-800 font-semibold"
                          >
                            + Add officer
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {/* Summary + Assign all button */}
                  <div className="flex flex-wrap items-center gap-4">
                    <div className="text-sm text-gray-600">
                      Total assignments to create:{' '}
                      <strong className="text-blue-950">
                        {kmeansClusters.reduce(
                          (sum, c) =>
                            sum + (clusterOfficers[c.cluster_id] ?? []).filter(Boolean).length,
                          0
                        )}
                      </strong>
                    </div>
                    <button
                      onClick={handleKMeansAssignAll}
                      disabled={kmAssigning}
                      className="px-8 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 transition font-semibold disabled:opacity-50 flex items-center gap-2"
                    >
                      {kmAssigning ? (
                        <>
                          <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          Creating assignments…
                        </>
                      ) : (
                        'Create All Assignments & Send SMS'
                      )}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Patrol Map */}
          {showMap && (
            <div className="bg-white rounded-lg shadow-lg p-6 mb-8">
              <h2 className="text-xl font-bold text-blue-950 mb-1">Patrol Map</h2>
              <p className="text-gray-500 text-sm mb-4">
                Red lines show road networks fetched from Overpass API. Circles mark 500m patrol zones.
              </p>
              <PatrolMap
                assignments={assignments
                  .filter((a) => a.latitude && a.longitude)
                  .map((a) => ({
                    _id: a._id,
                    duty_location: a.duty_location,
                    latitude: a.latitude,
                    longitude: a.longitude,
                    officer_name: a.officer_name,
                    high_risk_area: a.high_risk_area,
                  }))}
              />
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
