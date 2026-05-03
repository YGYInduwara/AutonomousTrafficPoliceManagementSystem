'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface Verdict {
  _id: string;
  verdict_type: string;
  final_fine_amount: number;
  is_appealable: boolean;
  appeal_deadline?: string;
  issued_at: string;
  court_schedule_id?: { case_number: string; court_name: string };
  fine_id?: { driver_name: string; vehicle_number: string; violation_name: string; fine_amount: number };
  citizen_id?: { name: string; nic: string; email: string };
  judge_id?: { name: string };
}

const CourtSidebar = ({ active }: { active: string }) => {
  const router = useRouter();
  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    router.push('/login');
  };
  return (
    <aside className="fixed inset-y-0 left-0 w-72 bg-blue-950 flex flex-col z-50 hidden lg:flex">
      <div className="p-6 border-b border-white/10">
        <Link href="/court/dashboard" className="flex items-center space-x-3">
          <div className="w-10 h-10 bg-white rounded-xl flex items-center justify-center overflow-hidden"><img src="/logo.png" alt="ATPMS" className="w-full h-full object-contain p-0.5" /></div>
          <div>
            <span className="text-white font-bold text-xl block">ATPMS</span>
            <span className="text-blue-200/60 text-xs">Court Portal</span>
          </div>
        </Link>
      </div>
      <nav className="flex-1 p-4 space-y-2">
        <Link href="/court/dashboard" className={`flex items-center space-x-3 px-4 py-3 rounded-xl transition-colors ${active === 'dashboard' ? 'bg-white/10 text-white font-semibold' : 'text-blue-200/70 hover:bg-white/10'}`}>
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
          <span>Dashboard</span>
        </Link>
        <Link href="/court/hearings" className={`flex items-center space-x-3 px-4 py-3 rounded-xl transition-colors ${active === 'hearings' ? 'bg-white/10 text-white font-semibold' : 'text-blue-200/70 hover:bg-white/10'}`}>
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
          <span>Hearings</span>
        </Link>
        <Link href="/court/verdicts" className={`flex items-center space-x-3 px-4 py-3 rounded-xl transition-colors ${active === 'verdicts' ? 'bg-white/10 text-white font-semibold' : 'text-blue-200/70 hover:bg-white/10'}`}>
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
          <span>Verdicts</span>
        </Link>
        <Link href="/court/appeals" className={`flex items-center space-x-3 px-4 py-3 rounded-xl transition-colors ${active === 'appeals' ? 'bg-white/10 text-white font-semibold' : 'text-blue-200/70 hover:bg-white/10'}`}>
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" /></svg>
          <span>Appeals</span>
        </Link>
      </nav>
      <div className="p-4 border-t border-white/10">
        <button onClick={handleLogout} className="w-full flex items-center space-x-2 px-4 py-3 bg-red-600/20 hover:bg-red-600/40 text-red-200 rounded-xl transition-colors font-medium">
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" /></svg>
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
};

export default function AppealsPage() {
  const router = useRouter();
  const [appeals, setAppeals] = useState<Verdict[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Verdict | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    if (!token || !userData) { router.push('/login'); return; }
    const user = JSON.parse(userData);
    if (!['judge', 'court_staff', 'admin'].includes(user.role)) { router.push('/login'); return; }
    fetchAppeals(token);
  }, [router]);

  const fetchAppeals = async (token: string) => {
    try {
      const res = await fetch('/api/court/verdicts', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      // Filter only verdicts that are appealable and within deadline
      const appealable = (data.data || []).filter((v: Verdict) => v.is_appealable);
      setAppeals(appealable);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  const isExpired = (deadline?: string) => {
    if (!deadline) return false;
    return new Date(deadline) < new Date();
  };

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <CourtSidebar active="appeals" />
      <main className="flex-1 lg:ml-72">
        <header className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm px-6 py-4">
          <h1 className="text-2xl font-black text-blue-950">Appeals</h1>
          <p className="text-sm text-gray-500">Verdicts eligible for appeal</p>
        </header>

        <div className="p-6">
          {/* Summary cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 mb-6">
            <div className="bg-white rounded-2xl p-5 shadow-sm border-l-4 border-blue-500">
              <p className="text-sm text-gray-500">Total Appealable</p>
              <p className="text-3xl font-black text-blue-950">{appeals.length}</p>
            </div>
            <div className="bg-white rounded-2xl p-5 shadow-sm border-l-4 border-green-500">
              <p className="text-sm text-gray-500">Within Deadline</p>
              <p className="text-3xl font-black text-green-700">{appeals.filter(a => !isExpired(a.appeal_deadline)).length}</p>
            </div>
            <div className="bg-white rounded-2xl p-5 shadow-sm border-l-4 border-red-500">
              <p className="text-sm text-gray-500">Deadline Passed</p>
              <p className="text-3xl font-black text-red-600">{appeals.filter(a => isExpired(a.appeal_deadline)).length}</p>
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-20">
              <div className="w-10 h-10 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : appeals.length === 0 ? (
            <div className="text-center py-20 text-gray-400">No appealable verdicts found</div>
          ) : (
            <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
              <table className="w-full">
                <thead className="bg-blue-50">
                  <tr>
                    <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Case No.</th>
                    <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Citizen</th>
                    <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Verdict</th>
                    <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Final Amount</th>
                    <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Appeal Deadline</th>
                    <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Status</th>
                    <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {appeals.map(a => (
                    <tr key={a._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 font-bold text-blue-950">{a.court_schedule_id?.case_number || 'â€”'}</td>
                      <td className="px-6 py-4">
                        <div className="font-medium text-gray-900">{a.citizen_id?.name || 'â€”'}</div>
                        <div className="text-xs text-gray-500">{a.citizen_id?.nic || ''}</div>
                      </td>
                      <td className="px-6 py-4">
                        <span className="px-2 py-1 text-xs font-semibold rounded-full bg-orange-100 text-orange-700 capitalize">
                          {a.verdict_type.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-bold text-blue-950">LKR {a.final_fine_amount?.toLocaleString()}</td>
                      <td className="px-6 py-4 text-sm">
                        {a.appeal_deadline ? new Date(a.appeal_deadline).toLocaleDateString('en-LK', { year: 'numeric', month: 'short', day: 'numeric' }) : 'â€”'}
                      </td>
                      <td className="px-6 py-4">
                        {isExpired(a.appeal_deadline) ? (
                          <span className="px-2 py-1 text-xs font-semibold rounded-full bg-red-100 text-red-700">Expired</span>
                        ) : (
                          <span className="px-2 py-1 text-xs font-semibold rounded-full bg-green-100 text-green-700">Open</span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <button onClick={() => setSelected(a)} className="text-blue-950 font-semibold text-sm hover:underline">View</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </main>

      {selected && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4" onClick={() => setSelected(null)}>
          <div className="bg-white rounded-2xl max-w-lg w-full p-6" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-black text-blue-950">Appeal Details</h2>
              <button onClick={() => setSelected(null)} className="text-gray-400 hover:text-gray-600 text-2xl">Ã—</button>
            </div>
            <div className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div><p className="text-gray-500">Case Number</p><p className="font-semibold">{selected.court_schedule_id?.case_number || 'â€”'}</p></div>
                <div><p className="text-gray-500">Court</p><p className="font-semibold">{selected.court_schedule_id?.court_name || 'â€”'}</p></div>
                <div><p className="text-gray-500">Citizen</p><p className="font-semibold">{selected.citizen_id?.name || 'â€”'}</p></div>
                <div><p className="text-gray-500">Email</p><p className="font-semibold">{selected.citizen_id?.email || 'â€”'}</p></div>
                <div><p className="text-gray-500">Original Fine</p><p className="font-semibold">LKR {selected.fine_id?.fine_amount?.toLocaleString() || 'â€”'}</p></div>
                <div><p className="text-gray-500">Final Amount</p><p className="font-bold text-blue-950">LKR {selected.final_fine_amount?.toLocaleString()}</p></div>
                <div><p className="text-gray-500">Verdict</p>
                  <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-orange-100 text-orange-700 capitalize">{selected.verdict_type.replace('_', ' ')}</span>
                </div>
                <div><p className="text-gray-500">Issued By</p><p className="font-semibold">{selected.judge_id?.name || 'â€”'}</p></div>
                <div><p className="text-gray-500">Verdict Date</p><p className="font-semibold">{new Date(selected.issued_at).toLocaleDateString('en-LK')}</p></div>
                <div>
                  <p className="text-gray-500">Appeal Deadline</p>
                  <p className={`font-semibold ${isExpired(selected.appeal_deadline) ? 'text-red-600' : 'text-green-600'}`}>
                    {selected.appeal_deadline ? new Date(selected.appeal_deadline).toLocaleDateString('en-LK') : 'â€”'}
                    {isExpired(selected.appeal_deadline) ? ' (Expired)' : ' (Open)'}
                  </p>
                </div>
              </div>
            </div>
            <button onClick={() => setSelected(null)} className="mt-6 w-full py-2 bg-blue-950 text-white rounded-xl font-semibold">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
