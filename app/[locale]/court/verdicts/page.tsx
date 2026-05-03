'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

interface Verdict {
  _id: string;
  verdict_type: string;
  explanation?: string;
  final_fine_amount: number;
  penalty_points?: number;
  license_suspension_days?: number;
  is_appealable: boolean;
  appeal_deadline?: string;
  issued_at: string;
  court_schedule_id?: { case_number: string; hearing_date: string; court_name: string };
  fine_id?: { driver_name: string; vehicle_number: string; violation_name: string; fine_amount: number };
  citizen_id?: { name: string; nic: string };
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

const verdictColor: Record<string, string> = {
  guilty: 'bg-red-100 text-red-700',
  not_guilty: 'bg-green-100 text-green-700',
  dismissed: 'bg-gray-100 text-gray-600',
  settled: 'bg-blue-100 text-blue-700',
  reduced_fine: 'bg-yellow-100 text-yellow-700',
};

export default function VerdictsPage() {
  const router = useRouter();
  const [verdicts, setVerdicts] = useState<Verdict[]>([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState<Verdict | null>(null);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const userData = localStorage.getItem('user');
    if (!token || !userData) { router.push('/login'); return; }
    const user = JSON.parse(userData);
    if (!['judge', 'court_staff', 'admin'].includes(user.role)) { router.push('/login'); return; }
    fetchVerdicts(token);
  }, [router]);

  const fetchVerdicts = async (token: string) => {
    try {
      const res = await fetch('/api/court/verdicts', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      setVerdicts(data.data || []);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex">
      <CourtSidebar active="verdicts" />
      <main className="flex-1 lg:ml-72">
        <header className="sticky top-0 z-30 bg-white border-b border-gray-200 shadow-sm px-6 py-4">
          <h1 className="text-2xl font-black text-blue-950">Verdicts</h1>
          <p className="text-sm text-gray-500">All issued court verdicts</p>
        </header>

        <div className="p-6">
          {loading ? (
            <div className="flex justify-center py-20">
              <div className="w-10 h-10 border-4 border-blue-950 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : verdicts.length === 0 ? (
            <div className="text-center py-20 text-gray-400">No verdicts issued yet</div>
          ) : (
            <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
              <table className="w-full">
                <thead className="bg-blue-50">
                  <tr>
                    <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Case No.</th>
                    <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Citizen</th>
                    <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Verdict</th>
                    <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Final Amount</th>
                    <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Judge</th>
                    <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Issued</th>
                    <th className="text-left px-6 py-4 text-sm font-bold text-blue-950">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {verdicts.map(v => (
                    <tr key={v._id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 font-bold text-blue-950">{v.court_schedule_id?.case_number || 'â€”'}</td>
                      <td className="px-6 py-4">
                        <div className="font-medium text-gray-900">{v.citizen_id?.name || 'â€”'}</div>
                        <div className="text-xs text-gray-500">{v.citizen_id?.nic || ''}</div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-3 py-1 text-xs font-semibold rounded-full capitalize ${verdictColor[v.verdict_type] || 'bg-gray-100 text-gray-600'}`}>
                          {v.verdict_type.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="px-6 py-4 font-bold text-blue-950">LKR {v.final_fine_amount?.toLocaleString()}</td>
                      <td className="px-6 py-4 text-gray-700">{v.judge_id?.name || 'â€”'}</td>
                      <td className="px-6 py-4 text-sm text-gray-600">{new Date(v.issued_at).toLocaleDateString('en-LK', { year: 'numeric', month: 'short', day: 'numeric' })}</td>
                      <td className="px-6 py-4">
                        <button onClick={() => setSelected(v)} className="text-blue-950 font-semibold text-sm hover:underline">View</button>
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
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-black text-blue-950">Verdict Details</h2>
              <button onClick={() => setSelected(null)} className="text-gray-400 hover:text-gray-600 text-2xl">Ã—</button>
            </div>
            <div className="space-y-3 text-sm">
              <div className="flex items-center gap-3">
                <span className={`px-3 py-1 rounded-full text-xs font-bold capitalize ${verdictColor[selected.verdict_type]}`}>{selected.verdict_type.replace('_', ' ')}</span>
                <span className="text-gray-500 text-xs">{new Date(selected.issued_at).toLocaleString('en-LK')}</span>
              </div>
              <div className="grid grid-cols-2 gap-3 mt-2">
                <div><p className="text-gray-500">Case Number</p><p className="font-semibold">{selected.court_schedule_id?.case_number || 'â€”'}</p></div>
                <div><p className="text-gray-500">Judge</p><p className="font-semibold">{selected.judge_id?.name || 'â€”'}</p></div>
                <div><p className="text-gray-500">Citizen</p><p className="font-semibold">{selected.citizen_id?.name || 'â€”'}</p></div>
                <div><p className="text-gray-500">Final Amount</p><p className="font-bold text-blue-950">LKR {selected.final_fine_amount?.toLocaleString()}</p></div>
                {selected.penalty_points && <div><p className="text-gray-500">Penalty Points</p><p className="font-semibold">{selected.penalty_points}</p></div>}
                {selected.license_suspension_days && <div><p className="text-gray-500">License Suspended</p><p className="font-semibold">{selected.license_suspension_days} days</p></div>}
                <div><p className="text-gray-500">Appealable</p><p className="font-semibold">{selected.is_appealable ? 'Yes' : 'No'}</p></div>
                {selected.appeal_deadline && <div><p className="text-gray-500">Appeal Deadline</p><p className="font-semibold">{new Date(selected.appeal_deadline).toLocaleDateString('en-LK')}</p></div>}
              </div>
              {selected.explanation && (
                <div className="mt-3 p-3 bg-gray-50 rounded-xl">
                  <p className="text-gray-500 font-semibold mb-1">Judgment</p>
                  <p className="text-gray-800">{selected.explanation}</p>
                </div>
              )}
            </div>
            <button onClick={() => setSelected(null)} className="mt-6 w-full py-2 bg-blue-950 text-white rounded-xl font-semibold">Close</button>
          </div>
        </div>
      )}
    </div>
  );
}
