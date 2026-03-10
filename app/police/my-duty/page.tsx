'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';

// Dynamic import with SSR disabled — required because Leaflet uses window/document
const OfficerDutyMap = dynamic(() => import('@/components/OfficerDutyMap'), {
  ssr: false,
  loading: () => (
    <div className="h-96 bg-gray-100 rounded-xl animate-pulse flex items-center justify-center text-gray-500 text-sm">
      Loading map…
    </div>
  ),
});

interface Duty {
  _id: string;
  duty_location: string;
  latitude?: string;
  longitude?: string;
  duty_start_time: string;
  duty_end_time: string;
  high_risk_area: boolean;
  fines_in_area: number;
}

function formatDateTime(iso: string) {
  return new Date(iso).toLocaleString('en-US', {
    weekday: 'short',
    month:   'short',
    day:     'numeric',
    hour:    '2-digit',
    minute:  '2-digit',
  });
}

export default function MyDutyPage() {
  const router = useRouter();
  const [duties, setDuties]   = useState<Duty[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState('');

  useEffect(() => {
    const token    = localStorage.getItem('token');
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
    } catch {
      router.push('/login');
      return;
    }

    fetch('/api/police/my-duties', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) setDuties(data.duties || []);
        else setError(data.error || 'Failed to load duties.');
      })
      .catch(() => setError('Network error — could not reach the server.'))
      .finally(() => setLoading(false));
  }, [router]);

  // ── Loading state ──────────────────────────────────────────────────────────
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="w-14 h-14 border-4 border-blue-950 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-blue-950 font-semibold text-sm">Loading your duties…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-4xl mx-auto">

        {/* Page header */}
        <div className="mb-8">
          <h1 className="text-3xl md:text-4xl font-bold text-blue-950">My Duty Assignments</h1>
          <p className="text-gray-500 mt-1 text-sm">
            Today's and upcoming patrol duties assigned to you.
          </p>
        </div>

        {/* Error banner */}
        {error && (
          <div className="mb-6 p-4 bg-red-50 border-l-4 border-red-500 text-red-700 rounded-lg text-sm">
            {error}
          </div>
        )}

        {/* Empty state */}
        {!error && duties.length === 0 && (
          <div className="bg-white rounded-xl shadow p-12 text-center">
            <svg className="w-16 h-16 text-gray-300 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
                d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7" />
            </svg>
            <p className="text-gray-500 text-lg font-medium">No assigned duties at the moment.</p>
            <p className="text-gray-400 text-sm mt-1">Check back later or contact your admin.</p>
          </div>
        )}

        {/* Duty cards */}
        {duties.map((duty) => {
          const lat      = parseFloat(duty.latitude || '');
          const lng      = parseFloat(duty.longitude || '');
          const hasCoords = !isNaN(lat) && !isNaN(lng);

          return (
            <div key={duty._id} className="bg-white rounded-xl shadow-lg mb-8 overflow-hidden">

              {/* Info strip */}
              <div className={`p-6 border-l-4 ${duty.high_risk_area ? 'border-red-500 bg-red-50' : 'border-blue-500 bg-blue-50'}`}>
                <div className="flex items-start justify-between gap-3 mb-4">
                  <h2 className="text-xl font-bold text-blue-950 leading-snug">
                    {duty.duty_location}
                  </h2>
                  <span className={`shrink-0 px-3 py-1 rounded-full text-xs font-bold uppercase ${
                    duty.high_risk_area ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
                  }`}>
                    {duty.high_risk_area ? 'High Risk' : 'Normal'}
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm">
                  <div>
                    <p className="text-gray-400 text-xs font-semibold uppercase mb-0.5">Start</p>
                    <p className="text-blue-950 font-semibold">{formatDateTime(duty.duty_start_time)}</p>
                  </div>
                  <div>
                    <p className="text-gray-400 text-xs font-semibold uppercase mb-0.5">End</p>
                    <p className="text-blue-950 font-semibold">{formatDateTime(duty.duty_end_time)}</p>
                  </div>
                  <div>
                    <p className="text-gray-400 text-xs font-semibold uppercase mb-0.5">Fines in Area</p>
                    <p className="text-blue-950 font-bold text-lg">{duty.fines_in_area}</p>
                  </div>
                  {hasCoords && (
                    <div>
                      <p className="text-gray-400 text-xs font-semibold uppercase mb-0.5">Coordinates</p>
                      <p className="text-gray-600 font-mono text-xs">
                        {lat.toFixed(5)}, {lng.toFixed(5)}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Map */}
              <div className="p-4">
                {hasCoords ? (
                  <>
                    <p className="text-xs text-gray-400 font-semibold uppercase mb-2">
                      Patrol Zone — 500 m radius · Road network highlighted
                    </p>
                    <OfficerDutyMap latitude={lat} longitude={lng} locationLabel={duty.duty_location} />
                  </>
                ) : (
                  <div className="p-6 text-center text-gray-400 text-sm">
                    No GPS coordinates available for this duty assignment.
                  </div>
                )}
              </div>

            </div>
          );
        })}
      </div>
    </div>
  );
}
