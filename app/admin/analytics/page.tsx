'use client'
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  BarChart, Bar, LineChart, Line, AreaChart, Area, ScatterChart, Scatter, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, ComposedChart,
} from 'recharts';

interface OfficerAnalytics {
  officer_id: string;
  officer_name: string;
  department: string;
  total_fines_issued: number;
  accuracy_rate: number;
  false_fine_rate: number;
  complaint_rate: number;
  total_complaints: number;
  trend: 'improving' | 'stable' | 'declining';
}

export default function AnalyticsDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [analyticsData, setAnalyticsData] = useState<OfficerAnalytics[]>([]);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  // Filter state
  const [period, setPeriod] = useState('last_month');
  const [selectedOfficer, setSelectedOfficer] = useState<string>('');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('');

  // Modal state
  const [selectedOfficerDetail, setSelectedOfficerDetail] = useState<OfficerAnalytics | null>(null);
  const [showOfficerModal, setShowOfficerModal] = useState(false);

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• AUTH CHECK â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  useEffect(() => {
    const checkAuth = () => {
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
      } catch {
        router.push('/login');
      } finally {
        setLoading(false);
      }
    };

    checkAuth();
  }, [router]);

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• FETCH ANALYTICS â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  const fetchAnalytics = useCallback(async () => {
    if (!user) return;

    setAnalyticsLoading(true);

    try {
      const token = localStorage.getItem('token');
      let url = `/api/analytics/officers?period=${period}`;
      if (selectedOfficer) url += `&officer_id=${selectedOfficer}`;

      const res = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const data = await res.json();

      if (!data.success) {
        console.error('Failed to fetch analytics:', data.message);
        return;
      }

      setAnalyticsData(Array.isArray(data.data) ? data.data : [data.data]);
    } catch (err) {
      console.error('Analytics fetch error:', err);
    } finally {
      setAnalyticsLoading(false);
    }
  }, [user, period, selectedOfficer]);

  useEffect(() => {
    if (user) {
      fetchAnalytics();
    }
  }, [user, period, selectedOfficer, fetchAnalytics]);

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• HANDLERS â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/login');
  };

  const openOfficerDetails = (officer: OfficerAnalytics) => {
    setSelectedOfficerDetail(officer);
    setShowOfficerModal(true);
  };

  const closeOfficerDetails = () => {
    setShowOfficerModal(false);
    setSelectedOfficerDetail(null);
  };

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• CALCULATIONS â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  const departments = [...new Set(analyticsData.map((o) => o.department))];
  const filteredOfficers = selectedDepartment
    ? analyticsData.filter((o) => o.department === selectedDepartment)
    : analyticsData;

  const kpis = {
    totalOfficers: filteredOfficers.length,
    avgAccuracy:
      filteredOfficers.length > 0
        ? Math.round(
            (filteredOfficers.reduce((sum, o) => sum + o.accuracy_rate, 0) /
              filteredOfficers.length) *
              100
          ) / 100
        : 0,
    avgComplaintRate:
      filteredOfficers.length > 0
        ? Math.round(
            (filteredOfficers.reduce((sum, o) => sum + o.complaint_rate, 0) /
              filteredOfficers.length) *
              100
          ) / 100
        : 0,
    totalComplaints: filteredOfficers.reduce((sum, o) => sum + o.total_complaints, 0),
    totalFines: filteredOfficers.reduce((sum, o) => sum + o.total_fines_issued, 0),
  };

  const getTrendIcon = (trend: string) => {
    switch (trend) {
      case 'improving':
        return 'ðŸ“ˆ';
      case 'declining':
        return 'ðŸ“‰';
      default:
        return 'â†’';
    }
  };

  const getAccuracyColor = (rate: number) => {
    if (rate >= 80) return '#10b981';
    if (rate >= 60) return '#eab308';
    return '#ef4444';
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-blue-50">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-950 rounded-full animate-spin" />
          <span className="text-blue-800">Loading analytics...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-50/30">
      {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• SIDEBAR â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
      <aside
        className={`fixed inset-y-0 left-0 w-72 bg-blue-950 transform ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        } lg:translate-x-0 transition-transform duration-300 z-50`}
      >
        <div className="flex flex-col h-full">
          {/* Logo */}
          <div className="p-6 border-b border-white/10">
            <Link href="/admin/dashboard" className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center overflow-hidden"><img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" /></div>
              <div>
                <span className="text-white font-bold text-xl block">ATPMS</span>
                <span className="text-blue-200/60 text-xs">Admin Portal</span>
              </div>
            </Link>
          </div>

          {/* User Info */}
          <div className="p-6 border-b border-white/10">
            <div className="flex items-center space-x-3">
              <div className="w-12 h-12 bg-blue-800 rounded-full flex items-center justify-center">
                <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                </svg>
              </div>
              <div>
                <div className="text-white font-semibold">{user?.name}</div>
                <div className="text-blue-200/60 text-sm capitalize">{user?.role}</div>
              </div>
            </div>
          </div>

          {/* Navigation */}
          <nav className="flex-1 p-4 space-y-2">
            <Link href="/admin/dashboard" className="flex items-center space-x-3 px-4 py-3 rounded-xl text-blue-200/70 hover:bg-white/10 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              <span>Dashboard</span>
            </Link>

            <button className="w-full flex items-center space-x-3 px-4 py-3 rounded-xl bg-white/10 text-white font-semibold">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              <span>Analytics</span>
            </button>
          </nav>

          {/* Logout */}
          <div className="p-4 border-t border-white/10">
            <button
              onClick={handleLogout}
              className="w-full flex items-center space-x-2 px-4 py-3 bg-red-600/20 hover:bg-red-600/40 text-red-200 rounded-xl transition-colors font-medium"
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

      {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• MAIN CONTENT â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
      <main className="lg:ml-72">
        {/* Header */}
        <header className="sticky top-0 z-30 bg-white border-b border-blue-100 shadow-sm">
          <div className="flex items-center justify-between px-4 sm:px-6 lg:px-8 py-4">
            <div className="flex items-center space-x-4">
              <button
                onClick={() => setSidebarOpen(true)}
                className="lg:hidden p-2 rounded-lg hover:bg-blue-50 transition-colors"
              >
                <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              <div>
                <h1 className="text-2xl font-bold text-blue-950">Officer Analytics</h1>
                <p className="text-sm text-blue-800/60">Performance metrics and complaint analysis</p>
              </div>
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="p-4 sm:p-6 lg:p-8">
          {/* Filters */}
          <div className="bg-white rounded-2xl shadow-sm p-6 mb-8">
            <h2 className="text-lg font-bold text-blue-950 mb-4">Filters</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-semibold text-blue-950 mb-2">Period</label>
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  className="w-full px-4 py-2 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 focus:border-blue-950 focus:bg-white focus:outline-none"
                >
                  <option value="last_month">Last Month</option>
                  <option value="last_quarter">Last Quarter</option>
                  <option value="last_year">Last Year</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-blue-950 mb-2">Department</label>
                <select
                  value={selectedDepartment}
                  onChange={(e) => setSelectedDepartment(e.target.value)}
                  className="w-full px-4 py-2 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 focus:border-blue-950 focus:bg-white focus:outline-none"
                >
                  <option value="">All Departments</option>
                  {departments
                    .filter((d) => d !== 'N/A')
                    .map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="block text-sm font-semibold text-blue-950 mb-2">Officer</label>
                <select
                  value={selectedOfficer}
                  onChange={(e) => setSelectedOfficer(e.target.value)}
                  className="w-full px-4 py-2 bg-blue-50 border-2 border-transparent rounded-xl text-blue-950 focus:border-blue-950 focus:bg-white focus:outline-none"
                >
                  <option value="">All Officers</option>
                  {analyticsData.map((officer) => (
                    <option key={officer.officer_id} value={officer.officer_id}>
                      {officer.officer_name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* KPI Cards */}
          {!analyticsLoading && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 mb-8">
              <div className="bg-white rounded-2xl shadow-sm p-6 border-l-4 border-blue-500">
                <p className="text-blue-700/60 text-xs font-semibold uppercase tracking-wider">Total Officers</p>
                <p className="text-3xl font-bold text-blue-700 mt-2">{kpis.totalOfficers}</p>
              </div>

              <div className="bg-white rounded-2xl shadow-sm p-6 border-l-4 border-green-500">
                <p className="text-green-700/60 text-xs font-semibold uppercase tracking-wider">Avg Accuracy</p>
                <p className="text-3xl font-bold text-green-700 mt-2">{kpis.avgAccuracy}%</p>
              </div>

              <div className="bg-white rounded-2xl shadow-sm p-6 border-l-4 border-orange-500">
                <p className="text-orange-700/60 text-xs font-semibold uppercase tracking-wider">Avg Complaint Rate</p>
                <p className="text-3xl font-bold text-orange-700 mt-2">{kpis.avgComplaintRate}%</p>
              </div>

              <div className="bg-white rounded-2xl shadow-sm p-6 border-l-4 border-red-500">
                <p className="text-red-700/60 text-xs font-semibold uppercase tracking-wider">Total Complaints</p>
                <p className="text-3xl font-bold text-red-700 mt-2">{kpis.totalComplaints}</p>
              </div>

              <div className="bg-white rounded-2xl shadow-sm p-6 border-l-4 border-purple-500">
                <p className="text-purple-700/60 text-xs font-semibold uppercase tracking-wider">Total Fines</p>
                <p className="text-3xl font-bold text-purple-700 mt-2">{kpis.totalFines}</p>
              </div>
            </div>
          )}

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
            {/* Accuracy Rate Chart */}
            <div className="bg-white rounded-2xl shadow-sm p-6">
              <h3 className="text-lg font-bold text-blue-950 mb-4">Accuracy Rate by Officer</h3>
              {analyticsLoading ? (
                <div className="h-80 flex items-center justify-center text-blue-800/40">Loading...</div>
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <BarChart data={filteredOfficers.slice(0, 10)}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="officer_name" angle={-45} textAnchor="end" />
                    <YAxis />
                    <Tooltip formatter={(value: any) => `${value.toFixed(1)}%`} />
                    <Bar
                      dataKey="accuracy_rate"
                      fill="#3b82f6"
                      isAnimationActive={true}
                      radius={[8, 8, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Complaints Over Time */}
            <div className="bg-white rounded-2xl shadow-sm p-6">
              <h3 className="text-lg font-bold text-blue-950 mb-4">Complaint vs Fine Rates</h3>
              {analyticsLoading ? (
                <div className="h-80 flex items-center justify-center text-blue-800/40">Loading...</div>
              ) : (
                <ResponsiveContainer width="100%" height={300}>
                  <ScatterChart margin={{ top: 20, right: 20, bottom: 20, left: 20 }}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="false_fine_rate" name="False Fine Rate %" />
                    <YAxis dataKey="complaint_rate" name="Complaint Rate %" />
                    <Tooltip cursor={{ strokeDasharray: '3 3' }} />
                    <Scatter
                      name="Officers"
                      data={filteredOfficers}
                      fill="#ef4444"
                      fillOpacity={0.6}
                    />
                  </ScatterChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Officer Table */}
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-blue-100">
              <h2 className="text-lg font-bold text-blue-950">Officers Summary</h2>
            </div>

            {filteredOfficers.length === 0 ? (
              <div className="p-8 text-center text-blue-800/40">No officers found</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-blue-100 bg-blue-50/50">
                      <th className="px-6 py-3 text-left text-xs font-bold text-blue-950 uppercase tracking-wider">Officer</th>
                      <th className="px-6 py-3 text-left text-xs font-bold text-blue-950 uppercase tracking-wider">Accuracy</th>
                      <th className="px-6 py-3 text-left text-xs font-bold text-blue-950 uppercase tracking-wider">Complaint Rate</th>
                      <th className="px-6 py-3 text-left text-xs font-bold text-blue-950 uppercase tracking-wider">Fines</th>
                      <th className="px-6 py-3 text-left text-xs font-bold text-blue-950 uppercase tracking-wider">Complaints</th>
                      <th className="px-6 py-3 text-left text-xs font-bold text-blue-950 uppercase tracking-wider">Trend</th>
                      <th className="px-6 py-3 text-center text-xs font-bold text-blue-950 uppercase tracking-wider">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-blue-100">
                    {filteredOfficers.map((officer) => (
                      <tr key={officer.officer_id} className="hover:bg-blue-50/50 transition-colors">
                        <td className="px-6 py-4">
                          <div className="font-semibold text-blue-950">{officer.officer_name}</div>
                          <p className="text-sm text-blue-800/60">{officer.department}</p>
                        </td>
                        <td className="px-6 py-4">
                          <span
                            className="inline-block px-3 py-1 rounded-full text-sm font-semibold text-white"
                            style={{ backgroundColor: getAccuracyColor(officer.accuracy_rate) }}
                          >
                            {officer.accuracy_rate.toFixed(1)}%
                          </span>
                        </td>
                        <td className="px-6 py-4 font-semibold text-blue-950">{officer.complaint_rate.toFixed(1)}%</td>
                        <td className="px-6 py-4 font-semibold text-blue-950">{officer.total_fines_issued}</td>
                        <td className="px-6 py-4 font-semibold text-red-600">{officer.total_complaints}</td>
                        <td className="px-6 py-4 text-2xl">{getTrendIcon(officer.trend)}</td>
                        <td className="px-6 py-4 text-center">
                          <button
                            onClick={() => openOfficerDetails(officer)}
                            className="inline-flex items-center space-x-1 px-3 py-1 bg-blue-950 text-white text-sm rounded-lg hover:bg-blue-900 transition-colors font-semibold"
                          >
                            <span>Details</span>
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

      {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• OFFICER DETAILS MODAL â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
      {showOfficerModal && selectedOfficerDetail && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="sticky top-0 bg-white border-b border-blue-100 px-6 py-4 flex items-center justify-between rounded-t-3xl">
              <h2 className="text-2xl font-bold text-blue-950">Officer Details</h2>
              <button
                onClick={closeOfficerDetails}
                className="p-2 hover:bg-blue-50 rounded-lg transition-colors"
              >
                <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6">
              {/* Officer Profile */}
              <div className="bg-blue-50 rounded-2xl p-6">
                <h3 className="font-bold text-blue-950 mb-4">{selectedOfficerDetail.officer_name}</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-blue-800/60 uppercase tracking-wider font-semibold">Department</p>
                    <p className="font-bold text-blue-950 mt-1">{selectedOfficerDetail.department}</p>
                  </div>
                  <div>
                    <p className="text-xs text-blue-800/60 uppercase tracking-wider font-semibold">Total Fines</p>
                    <p className="font-bold text-blue-950 mt-1">{selectedOfficerDetail.total_fines_issued}</p>
                  </div>
                </div>
              </div>

              {/* Performance Metrics */}
              <div className="grid grid-cols-3 gap-4">
                <div className="bg-green-50 rounded-2xl p-4">
                  <p className="text-xs text-green-800/60 uppercase tracking-wider font-semibold">Accuracy</p>
                  <p className="font-bold text-green-950 text-xl mt-1">{selectedOfficerDetail.accuracy_rate.toFixed(1)}%</p>
                </div>

                <div className="bg-orange-50 rounded-2xl p-4">
                  <p className="text-xs text-orange-800/60 uppercase tracking-wider font-semibold">False Fine Rate</p>
                  <p className="font-bold text-orange-950 text-xl mt-1">{selectedOfficerDetail.false_fine_rate.toFixed(1)}%</p>
                </div>

                <div className="bg-red-50 rounded-2xl p-4">
                  <p className="text-xs text-red-800/60 uppercase tracking-wider font-semibold">Complaint Rate</p>
                  <p className="font-bold text-red-950 text-xl mt-1">{selectedOfficerDetail.complaint_rate.toFixed(1)}%</p>
                </div>
              </div>

              {/* Complaints */}
              <div className="bg-yellow-50 rounded-2xl p-6">
                <h4 className="font-bold text-yellow-950 mb-4">Complaints ({selectedOfficerDetail.total_complaints})</h4>
                <p className="text-sm text-yellow-800">Review complaints through the Complaints section to take action</p>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="sticky bottom-0 bg-blue-50 border-t border-blue-100 px-6 py-4 flex justify-end rounded-b-3xl">
              <button
                onClick={closeOfficerDetails}
                className="px-6 py-2 bg-blue-950 text-white font-semibold rounded-xl hover:bg-blue-900 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
