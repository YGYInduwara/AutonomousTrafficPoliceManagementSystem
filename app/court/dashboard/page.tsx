'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function CourtDashboard() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Dashboard state
  const [metrics, setMetrics] = useState<any>({
    metrics: {},
    status_breakdown: {},
    recent_cases: [],
    pending_verdicts: [],
  });
  const [schedules, setSchedules] = useState<any[]>([]);
  const [dashboardLoading, setDashboardLoading] = useState(false);

  // Modal state
  const [selectedCase, setSelectedCase] = useState<any>(null);
  const [showCaseModal, setShowCaseModal] = useState(false);
  const [showVerdictForm, setShowVerdictForm] = useState(false);

  // Verdict form state
  const [verdictForm, setVerdictForm] = useState({
    verdict_type: '',
    explanation: '',
    reduced_fine_amount: '',
    penalty_points: '',
    license_suspension_days: '',
    community_service_hours: '',
    is_appealable: true,
  });
  const [verdictLoading, setVerdictLoading] = useState(false);
  const [verdictError, setVerdictError] = useState('');
  const [verdictSuccess, setVerdictSuccess] = useState('');

  // Error state
  const [error, setError] = useState('');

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
        if (!['judge', 'court_staff', 'admin'].includes(parsedUser.role)) {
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

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• FETCH DASHBOARD â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  useEffect(() => {
    if (!user) return;

    const fetchDashboard = async () => {
      setDashboardLoading(true);
      setError('');

      try {
        const token = localStorage.getItem('token');

        // Fetch metrics
        const metricsRes = await fetch('/api/court/dashboard', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const metricsData = await metricsRes.json();

        if (!metricsData.success) {
          setError(metricsData.message);
          return;
        }

        setMetrics(metricsData.data);

        // Fetch schedules
        const schedulesRes = await fetch('/api/court/schedules', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const schedulesData = await schedulesRes.json();

        if (schedulesData.success) {
          setSchedules(schedulesData.data || []);
        }
      } catch (err) {
        console.error('Dashboard fetch error:', err);
        setError('Failed to load dashboard data');
      } finally {
        setDashboardLoading(false);
      }
    };

    fetchDashboard();
  }, [user]);

  // â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• HANDLERS â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•
  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/login');
  };

  const openCase = (caseData: any) => {
    setSelectedCase(caseData);
    setShowCaseModal(true);
    setShowVerdictForm(false);
    setVerdictForm({
      verdict_type: '',
      explanation: '',
      reduced_fine_amount: '',
      penalty_points: '',
      license_suspension_days: '',
      community_service_hours: '',
      is_appealable: true,
    });
  };

  const closeCase = () => {
    setShowCaseModal(false);
    setSelectedCase(null);
    setShowVerdictForm(false);
  };

  const handleVerdictTypeChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setVerdictForm({ ...verdictForm, verdict_type: e.target.value });
  };

  const handleVerdictSubmit = async () => {
    setVerdictError('');
    setVerdictSuccess('');

    // Validation
    if (!verdictForm.verdict_type || !verdictForm.explanation.trim()) {
      setVerdictError('Verdict type and explanation are required');
      return;
    }

    if (verdictForm.verdict_type === 'reduced_fine' && !verdictForm.reduced_fine_amount) {
      setVerdictError('Reduced fine amount must be provided');
      return;
    }

    if (verdictForm.verdict_type === 'reduced_fine') {
      const reducedAmount = parseFloat(verdictForm.reduced_fine_amount);
      const originalAmount = selectedCase.fine_id?.fine_amount || 0;
      if (reducedAmount >= originalAmount) {
        setVerdictError('Reduced fine amount must be less than original fine amount');
        return;
      }
    }

    setVerdictLoading(true);

    try {
      const token = localStorage.getItem('token');

      const payload: any = {
        court_schedule_id: selectedCase._id,
        verdict_type: verdictForm.verdict_type,
        explanation: verdictForm.explanation,
        is_appealable: verdictForm.is_appealable,
      };

      if (verdictForm.verdict_type === 'reduced_fine') {
        payload.reduced_fine_amount = parseFloat(verdictForm.reduced_fine_amount);
      }

      if (verdictForm.penalty_points) {
        payload.penalty_points = parseInt(verdictForm.penalty_points);
      }

      if (verdictForm.license_suspension_days) {
        payload.license_suspension_days = parseInt(verdictForm.license_suspension_days);
      }

      if (verdictForm.community_service_hours) {
        payload.community_service_hours = parseInt(verdictForm.community_service_hours);
      }

      const res = await fetch('/api/court/verdicts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (!data.success) {
        setVerdictError(data.message);
        setVerdictLoading(false);
        return;
      }

      // Success!
      setVerdictSuccess('Verdict issued successfully!');
      setShowVerdictForm(false);

      // Refresh dashboard
      setTimeout(() => {
        window.location.reload();
      }, 1500);
    } catch (error) {
      console.error('Verdict submission error:', error);
      setVerdictError('Failed to issue verdict. Please try again.');
    } finally {
      setVerdictLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-blue-50">
        <div className="flex flex-col items-center space-y-4">
          <div className="w-12 h-12 border-4 border-blue-200 border-t-blue-950 rounded-full animate-spin" />
          <span className="text-blue-800">Loading court dashboard...</span>
        </div>
      </div>
    );
  }

  const formatDate = (dateStr: string) => {
    return new Date(dateStr).toLocaleDateString('en-LK', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'scheduled':
      case 'completed':
        return 'bg-green-100 text-green-700';
      case 'in_progress':
        return 'bg-blue-100 text-blue-700';
      case 'adjourned':
        return 'bg-yellow-100 text-yellow-700';
      default:
        return 'bg-gray-100 text-gray-700';
    }
  };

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
            <Link href="/court/dashboard" className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center overflow-hidden"><img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" /></div>
              <div>
                <span className="text-white font-bold text-xl block">ATPMS</span>
                <span className="text-blue-200/60 text-xs">Court Portal</span>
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
            <Link href="/court/dashboard" className="flex items-center space-x-3 px-4 py-3 rounded-xl bg-white/10 text-white font-semibold">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
              </svg>
              <span>Dashboard</span>
            </Link>

            <Link href="/court/hearings" className="flex items-center space-x-3 px-4 py-3 rounded-xl text-blue-200/70 hover:bg-white/10 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
              <span>Hearings</span>
            </Link>

            <Link href="/court/verdicts" className="flex items-center space-x-3 px-4 py-3 rounded-xl text-blue-200/70 hover:bg-white/10 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <span>Verdicts</span>
            </Link>

            <Link href="/court/appeals" className="flex items-center space-x-3 px-4 py-3 rounded-xl text-blue-200/70 hover:bg-white/10 transition-colors">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              <span>Appeals</span>
            </Link>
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
                <h1 className="text-2xl font-bold text-blue-950">Court Dashboard</h1>
                <p className="text-sm text-blue-800/60">Manage hearings and issue verdicts</p>
              </div>
            </div>
          </div>
        </header>

        {/* Content */}
        <div className="p-4 sm:p-6 lg:p-8">
          {/* Error Banner */}
          {error && (
            <div className="bg-red-50 border-2 border-red-200 rounded-xl p-4 mb-6 flex items-start space-x-3">
              <svg className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div className="flex-1">
                <p className="text-red-800 font-medium">Error</p>
                <p className="text-red-800 text-sm">{error}</p>
              </div>
              <button onClick={() => setError('')} className="text-red-400 hover:text-red-600">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          )}

          {/* Metrics Cards */}
          {!dashboardLoading && (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
              {/* Total Scheduled */}
              <div className="bg-white rounded-2xl shadow-sm p-6 border-l-4 border-green-500">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-green-700/60 text-sm font-semibold uppercase tracking-wider">Scheduled Hearings</p>
                    <p className="text-3xl font-bold text-green-700 mt-2">{metrics.metrics?.total_scheduled || 0}</p>
                  </div>
                  <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center">
                    <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Pending Verdicts */}
              <div className="bg-white rounded-2xl shadow-sm p-6 border-l-4 border-orange-500">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-orange-700/60 text-sm font-semibold uppercase tracking-wider">Pending Verdicts</p>
                    <p className="text-3xl font-bold text-orange-700 mt-2">{metrics.metrics?.pending_verdicts || 0}</p>
                  </div>
                  <div className="w-12 h-12 bg-orange-100 rounded-xl flex items-center justify-center">
                    <svg className="w-6 h-6 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Verdicts Issued */}
              <div className="bg-white rounded-2xl shadow-sm p-6 border-l-4 border-blue-500">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-blue-700/60 text-sm font-semibold uppercase tracking-wider">Verdicts Issued</p>
                    <p className="text-3xl font-bold text-blue-700 mt-2">{metrics.metrics?.verdicts_issued || 0}</p>
                  </div>
                  <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center">
                    <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                    </svg>
                  </div>
                </div>
              </div>

              {/* Avg Resolution */}
              <div className="bg-white rounded-2xl shadow-sm p-6 border-l-4 border-purple-500">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-purple-700/60 text-sm font-semibold uppercase tracking-wider">Avg Resolution</p>
                    <p className="text-3xl font-bold text-purple-700 mt-2">{metrics.metrics?.average_resolution_time || 'N/A'}</p>
                  </div>
                  <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center">
                    <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Case Queue Table */}
          <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-blue-100">
              <h2 className="text-lg font-bold text-blue-950 flex items-center space-x-2">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
                <span>Case Queue</span>
                <span className="bg-blue-100 text-blue-800 text-xs px-2 py-0.5 rounded-full font-semibold">
                  {schedules.length}
                </span>
              </h2>
            </div>

            {schedules.length === 0 ? (
              <div className="p-8 text-center text-blue-800/40">
                <svg className="w-12 h-12 mx-auto mb-3 opacity-40" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
                <p>No cases scheduled</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-blue-100 bg-blue-50/50">
                      <th className="px-6 py-3 text-left text-xs font-bold text-blue-950 uppercase tracking-wider">Case Number</th>
                      <th className="px-6 py-3 text-left text-xs font-bold text-blue-950 uppercase tracking-wider">Citizen</th>
                      <th className="px-6 py-3 text-left text-xs font-bold text-blue-950 uppercase tracking-wider">Fine Amount</th>
                      <th className="px-6 py-3 text-left text-xs font-bold text-blue-950 uppercase tracking-wider">Hearing Date</th>
                      <th className="px-6 py-3 text-left text-xs font-bold text-blue-950 uppercase tracking-wider">Status</th>
                      <th className="px-6 py-3 text-center text-xs font-bold text-blue-950 uppercase tracking-wider">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-blue-100">
                    {schedules.slice(0, 10).map((schedule: any) => (
                      <tr key={schedule._id} className="hover:bg-blue-50/50 transition-colors">
                        <td className="px-6 py-4">
                          <span className="font-semibold text-blue-950">{schedule.case_number}</span>
                        </td>
                        <td className="px-6 py-4 text-blue-800">{schedule.citizen_id?.name}</td>
                        <td className="px-6 py-4">
                          <span className="font-semibold text-red-600">LKR {schedule.fine_id?.fine_amount?.toLocaleString()}</span>
                        </td>
                        <td className="px-6 py-4 text-sm text-blue-800">{formatDate(schedule.hearing_date)}</td>
                        <td className="px-6 py-4">
                          <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold capitalize ${getStatusColor(schedule.status)}`}>
                            {schedule.status}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <button
                            onClick={() => openCase(schedule)}
                            className="inline-flex items-center space-x-1 px-3 py-1 bg-blue-950 text-white text-sm rounded-lg hover:bg-blue-900 transition-colors font-semibold"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                            <span>View</span>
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

      {/* â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• CASE DETAILS MODAL â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â•â• */}
      {showCaseModal && selectedCase && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="sticky top-0 bg-white border-b border-blue-100 px-6 py-4 flex items-center justify-between">
              <h2 className="text-2xl font-bold text-blue-950">Case Details</h2>
              <button
                onClick={closeCase}
                className="p-2 hover:bg-blue-50 rounded-lg transition-colors"
              >
                <svg className="w-6 h-6 text-blue-950" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6">
              {/* Case Information */}
              <div className="bg-blue-50 rounded-2xl p-6">
                <h3 className="font-bold text-blue-950 mb-4">Case Information</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-blue-800/60 uppercase tracking-wider font-semibold">Case Number</p>
                    <p className="font-bold text-blue-950 mt-1">{selectedCase.case_number}</p>
                  </div>
                  <div>
                    <p className="text-xs text-blue-800/60 uppercase tracking-wider font-semibold">Status</p>
                    <p className={`font-bold mt-1 capitalize ${getStatusColor(selectedCase.status)}`}>
                      {selectedCase.status}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-blue-800/60 uppercase tracking-wider font-semibold">Hearing Date</p>
                    <p className="font-bold text-blue-950 mt-1">{formatDate(selectedCase.hearing_date)}</p>
                  </div>
                  <div>
                    <p className="text-xs text-blue-800/60 uppercase tracking-wider font-semibold">Court Name</p>
                    <p className="font-bold text-blue-950 mt-1">{selectedCase.court_name}</p>
                  </div>
                </div>
              </div>

              {/* Fine Details */}
              <div className="bg-red-50 rounded-2xl p-6">
                <h3 className="font-bold text-red-950 mb-4">Fine Details</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-red-800/60 uppercase tracking-wider font-semibold">Driver Name</p>
                    <p className="font-bold text-red-950 mt-1">{selectedCase.fine_id?.driver_name}</p>
                  </div>
                  <div>
                    <p className="text-xs text-red-800/60 uppercase tracking-wider font-semibold">Vehicle</p>
                    <p className="font-bold text-red-950 mt-1">{selectedCase.fine_id?.vehicle_number}</p>
                  </div>
                  <div>
                    <p className="text-xs text-red-800/60 uppercase tracking-wider font-semibold">Violation</p>
                    <p className="font-bold text-red-950 mt-1">{selectedCase.fine_id?.violation_name}</p>
                  </div>
                  <div>
                    <p className="text-xs text-red-800/60 uppercase tracking-wider font-semibold">Fine Amount</p>
                    <p className="font-bold text-red-950 text-lg mt-1">LKR {selectedCase.fine_id?.fine_amount?.toLocaleString()}</p>
                  </div>
                </div>
              </div>

              {/* Citizen Details */}
              <div className="bg-green-50 rounded-2xl p-6">
                <h3 className="font-bold text-green-950 mb-4">Citizen Details</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-xs text-green-800/60 uppercase tracking-wider font-semibold">Name</p>
                    <p className="font-bold text-green-950 mt-1">{selectedCase.citizen_id?.name}</p>
                  </div>
                  <div>
                    <p className="text-xs text-green-800/60 uppercase tracking-wider font-semibold">NIC</p>
                    <p className="font-bold text-green-950 mt-1">{selectedCase.citizen_id?.nic}</p>
                  </div>
                  <div>
                    <p className="text-xs text-green-800/60 uppercase tracking-wider font-semibold">Email</p>
                    <p className="font-bold text-green-950 mt-1 text-sm">{selectedCase.citizen_id?.email}</p>
                  </div>
                  <div>
                    <p className="text-xs text-green-800/60 uppercase tracking-wider font-semibold">Phone</p>
                    <p className="font-bold text-green-950 mt-1">{selectedCase.citizen_id?.phone}</p>
                  </div>
                </div>
              </div>

              {/* Verdict Form - Only for judges when status is in_progress/completed */}
              {user?.role === 'judge' && ['in_progress', 'completed'].includes(selectedCase.status) && (
                <div>
                  {!showVerdictForm ? (
                    <button
                      onClick={() => setShowVerdictForm(true)}
                      className="w-full py-3 bg-orange-600 text-white font-bold rounded-xl hover:bg-orange-700 transition-all flex items-center justify-center space-x-2"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                      <span>Issue Verdict</span>
                    </button>
                  ) : (
                    <div className="bg-orange-50 rounded-2xl p-6 border-2 border-orange-200">
                      <h3 className="font-bold text-orange-950 mb-4">Issue Verdict</h3>

                      {verdictError && (
                        <div className="bg-red-100 border-l-4 border-red-600 text-red-700 p-4 mb-4 rounded">
                          <p className="font-semibold">{verdictError}</p>
                        </div>
                      )}

                      {verdictSuccess && (
                        <div className="bg-green-100 border-l-4 border-green-600 text-green-700 p-4 mb-4 rounded">
                          <p className="font-semibold">{verdictSuccess}</p>
                        </div>
                      )}

                      <div className="space-y-4">
                        {/* Verdict Type */}
                        <div>
                          <label className="block text-sm font-semibold text-orange-950 mb-2">
                            Verdict Type <span className="text-red-600">*</span>
                          </label>
                          <select
                            value={verdictForm.verdict_type}
                            onChange={handleVerdictTypeChange}
                            className="w-full px-4 py-3 bg-white border-2 border-orange-200 rounded-xl text-orange-950 focus:border-orange-950 focus:outline-none font-semibold"
                          >
                            <option value="">Select verdict type...</option>
                            <option value="guilty">Guilty</option>
                            <option value="not_guilty">Not Guilty</option>
                            <option value="dismissed">Dismissed</option>
                            <option value="settled">Settled</option>
                            <option value="reduced_fine">Reduced Fine</option>
                          </select>
                        </div>

                        {/* Reduced Fine Amount - Conditional */}
                        {verdictForm.verdict_type === 'reduced_fine' && (
                          <div>
                            <label className="block text-sm font-semibold text-orange-950 mb-2">
                              Reduced Fine Amount <span className="text-red-600">*</span>
                            </label>
                            <input
                              type="number"
                              value={verdictForm.reduced_fine_amount}
                              onChange={(e) =>
                                setVerdictForm({ ...verdictForm, reduced_fine_amount: e.target.value })
                              }
                              placeholder={`Must be less than LKR ${selectedCase.fine_id?.fine_amount}`}
                              max={selectedCase.fine_id?.fine_amount - 1}
                              className="w-full px-4 py-3 bg-white border-2 border-orange-200 rounded-xl text-orange-950 focus:border-orange-950 focus:outline-none"
                            />
                          </div>
                        )}

                        {/* Explanation */}
                        <div>
                          <label className="block text-sm font-semibold text-orange-950 mb-2">
                            Explanation <span className="text-red-600">*</span>
                          </label>
                          <textarea
                            value={verdictForm.explanation}
                            onChange={(e) =>
                              setVerdictForm({ ...verdictForm, explanation: e.target.value })
                            }
                            placeholder="Provide detailed explanation for this verdict..."
                            rows={4}
                            className="w-full px-4 py-3 bg-white border-2 border-orange-200 rounded-xl text-orange-950 placeholder-orange-800/40 focus:border-orange-950 focus:outline-none resize-none"
                          />
                        </div>

                        {/* Optional Fields */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div>
                            <label className="block text-sm font-semibold text-orange-950 mb-2">
                              Penalty Points
                            </label>
                            <input
                              type="number"
                              value={verdictForm.penalty_points}
                              onChange={(e) =>
                                setVerdictForm({ ...verdictForm, penalty_points: e.target.value })
                              }
                              min="0"
                              className="w-full px-4 py-3 bg-white border-2 border-orange-200 rounded-xl text-orange-950 focus:border-orange-950 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="block text-sm font-semibold text-orange-950 mb-2">
                              License Suspension (days)
                            </label>
                            <input
                              type="number"
                              value={verdictForm.license_suspension_days}
                              onChange={(e) =>
                                setVerdictForm({ ...verdictForm, license_suspension_days: e.target.value })
                              }
                              min="0"
                              className="w-full px-4 py-3 bg-white border-2 border-orange-200 rounded-xl text-orange-950 focus:border-orange-950 focus:outline-none"
                            />
                          </div>

                          <div>
                            <label className="block text-sm font-semibold text-orange-950 mb-2">
                              Community Service (hours)
                            </label>
                            <input
                              type="number"
                              value={verdictForm.community_service_hours}
                              onChange={(e) =>
                                setVerdictForm({
                                  ...verdictForm,
                                  community_service_hours: e.target.value,
                                })
                              }
                              min="0"
                              className="w-full px-4 py-3 bg-white border-2 border-orange-200 rounded-xl text-orange-950 focus:border-orange-950 focus:outline-none"
                            />
                          </div>
                        </div>

                        {/* Appealable */}
                        <div className="flex items-center space-x-3 bg-white p-3 rounded-xl border-2 border-orange-200">
                          <input
                            type="checkbox"
                            checked={verdictForm.is_appealable}
                            onChange={(e) =>
                              setVerdictForm({ ...verdictForm, is_appealable: e.target.checked })
                            }
                            className="w-4 h-4"
                          />
                          <label className="text-sm font-semibold text-orange-950 cursor-pointer">
                            This verdict is appealable (30 days appeal period)
                          </label>
                        </div>

                        {/* Buttons */}
                        <div className="flex space-x-3 pt-4">
                          <button
                            onClick={() => setShowVerdictForm(false)}
                            disabled={verdictLoading}
                            className="flex-1 py-3 border-2 border-orange-300 text-orange-950 font-bold rounded-xl hover:bg-orange-50 transition-all disabled:opacity-50"
                          >
                            Cancel
                          </button>
                          <button
                            onClick={handleVerdictSubmit}
                            disabled={verdictLoading || !verdictForm.verdict_type || !verdictForm.explanation}
                            className="flex-1 py-3 bg-orange-600 text-white font-bold rounded-xl hover:bg-orange-700 transition-all disabled:opacity-50 flex items-center justify-center space-x-2"
                          >
                            {verdictLoading ? (
                              <>
                                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                                <span>Submitting...</span>
                              </>
                            ) : (
                              <>
                                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                                </svg>
                                <span>Submit Verdict</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="sticky bottom-0 bg-blue-50 border-t border-blue-100 px-6 py-4 flex justify-end">
              <button
                onClick={closeCase}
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
