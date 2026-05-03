'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------
type RiskLevel = 'safe' | 'caution' | 'danger';

interface ZoneInfo {
  risk_level: RiskLevel;
  message: string;
  alert_count_nearby: number;
  incident_types: string[];
  incident_labels: string[];
  high_risk_duty_zones: number;
  zone_labels: string[];
}

interface AlertRecord {
  _id: string;
  status: 'pending' | 'dispatched' | 'resolved' | 'cancelled';
  latitude: number;
  longitude: number;
  description?: string;
  incident_type?: string;
  assigned_station_name?: string;
  assigned_station_division?: string;
  assigned_station_phone_mobile?: string;
  assigned_station_phone_office?: string;
  assigned_station_dist_km?: number;
  createdAt: string;
  resolved_at?: string;
}

interface SosCluster {
  lat: number;
  lng: number;
  count: number;
  weight: number;
  incident_types: string[];
  risk_level: RiskLevel;
}

interface HighRiskZone {
  lat: number;
  lng: number;
  name: string;
  officer_name: string;
  fines_in_area: number;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function Icon({ d, className = 'w-5 h-5' }: { d: string; className?: string }) {
  return (
    <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={d} />
    </svg>
  );
}

const P = {
  location: 'M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z M15 11a3 3 0 11-6 0 3 3 0 016 0z',
  shield:   'M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z',
  warn:     'M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z',
  bell:     'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9',
  phone:    'M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.948V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 7V5z',
  check:    'M5 13l4 4L19 7',
  x:        'M6 18L18 6M6 6l12 12',
  refresh:  'M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15',
  home:     'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6',
  clock:    'M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z',
  map:      'M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7',
};

const RISK_CONFIG: Record<RiskLevel, { label: string; bg: string; border: string; text: string; color: string }> = {
  safe:    { label: 'SAFE',    bg: 'bg-green-50',  border: 'border-green-400', text: 'text-green-700',  color: '#22c55e' },
  caution: { label: 'CAUTION', bg: 'bg-yellow-50', border: 'border-yellow-400', text: 'text-yellow-700', color: '#f59e0b' },
  danger:  { label: 'DANGER',  bg: 'bg-red-50',    border: 'border-red-500',   text: 'text-red-700',   color: '#ef4444' },
};

// Incident type definitions for the SOS selector
const INCIDENT_TYPES: { id: string; label: string; icon: string; color: string }[] = [
  { id: 'robbery',          label: 'Robbery',          icon: '🔫', color: 'border-red-500   bg-red-50   text-red-700'    },
  { id: 'rape',             label: 'Rape',             icon: '🚨', color: 'border-red-700   bg-red-100  text-red-900'    },
  { id: 'harassment',       label: 'Harassment',       icon: '⚠️',  color: 'border-orange-500 bg-orange-50 text-orange-700' },
  { id: 'assault',          label: 'Assault',          icon: '🤜',  color: 'border-orange-600 bg-orange-100 text-orange-800' },
  { id: 'kidnapping',       label: 'Kidnapping',       icon: '🔒', color: 'border-purple-600 bg-purple-50 text-purple-800' },
  { id: 'traffic_accident', label: 'Traffic Accident', icon: '🚗', color: 'border-yellow-500 bg-yellow-50 text-yellow-700' },
  { id: 'vandalism',        label: 'Vandalism',        icon: '🪓', color: 'border-gray-500   bg-gray-50  text-gray-700'   },
  { id: 'other',            label: 'Other',            icon: '📢', color: 'border-gray-400   bg-gray-50  text-gray-600'   },
];

const STATUS_BADGE: Record<string, string> = {
  pending:    'bg-yellow-100 text-yellow-800',
  dispatched: 'bg-blue-100   text-blue-800',
  resolved:   'bg-green-100  text-green-800',
  cancelled:  'bg-gray-100   text-gray-600',
};

function formatDate(s: string) {
  return new Date(s).toLocaleString('en-LK', { dateStyle: 'medium', timeStyle: 'short' });
}

// ---------------------------------------------------------------------------
// Safety Map — Leaflet (client-only via dynamic import)
// ---------------------------------------------------------------------------
const SafetyMap = dynamic(() => import('./SafetyMapInner'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-blue-50 rounded-xl">
      <div className="text-center">
        <div className="w-8 h-8 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
        <p className="text-sm text-blue-700">Loading map…</p>
      </div>
    </div>
  ),
});

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export default function SafetyHubPage() {
  const router = useRouter();
  const [token, setToken] = useState('');

  // Location
  const [tracking, setTracking]             = useState(false);
  const [coords, setCoords]                 = useState<{ lat: number; lng: number } | null>(null);
  const [locationError, setLocationError]   = useState('');
  const watchIdRef = useRef<number | null>(null);

  // Zone check
  const [zone, setZone]               = useState<ZoneInfo | null>(null);
  const [zoneLoading, setZoneLoading] = useState(false);
  const zoneTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Map zones
  const [sosClusters, setSosClusters]     = useState<SosCluster[]>([]);
  const [highRiskZones, setHighRiskZones] = useState<HighRiskZone[]>([]);
  const [mapLoading, setMapLoading]       = useState(false);

  // SOS
  const [sosIncidentType, setSosIncidentType] = useState<string>('');
  const [sosDesc, setSosDesc]                 = useState('');
  const [sosLoading, setSosLoading]           = useState(false);
  const [sosResult, setSosResult]     = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [activeAlert, setActiveAlert] = useState<AlertRecord | null>(null);
  const [cancelLoading, setCancelLoading] = useState(false);

  // History
  const [history, setHistory]             = useState<AlertRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);

  // ---------------------------------------------------------------------------
  // Bootstrap
  // ---------------------------------------------------------------------------
  useEffect(() => {
    const t        = localStorage.getItem('citizen_token') || localStorage.getItem('token') || '';
    const userData = localStorage.getItem('user') || localStorage.getItem('citizen_user');
    if (!t || !userData) { router.push('/login'); return; }
    try {
      const u = JSON.parse(userData);
      if (u.role !== 'user') { router.push('/login'); return; }
      setToken(t);
    } catch { router.push('/login'); }
  }, [router]);

  useEffect(() => {
    if (token) {
      fetchHistory();
      fetchZones();
    }
  }, [token]);

  // ---------------------------------------------------------------------------
  // Location tracking
  // ---------------------------------------------------------------------------
  const startTracking = useCallback(() => {
    if (!navigator.geolocation) {
      setLocationError('Geolocation is not supported by your browser.');
      return;
    }
    setLocationError('');
    setTracking(true);

    watchIdRef.current = navigator.geolocation.watchPosition(
      (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      (err) => { setLocationError(err.message); setTracking(false); },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, []);

  const stopTracking = useCallback(() => {
    if (watchIdRef.current !== null) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    setTracking(false);
    setCoords(null);
    setZone(null);
    if (zoneTimerRef.current) clearInterval(zoneTimerRef.current);
  }, []);

  // Re-check zone every 30 s when we have coordinates
  useEffect(() => {
    if (tracking && coords && token) {
      checkZone(coords.lat, coords.lng);
      if (zoneTimerRef.current) clearInterval(zoneTimerRef.current);
      zoneTimerRef.current = setInterval(() => checkZone(coords.lat, coords.lng), 30_000);
    }
    return () => { if (zoneTimerRef.current) clearInterval(zoneTimerRef.current); };
  }, [tracking, coords, token]);

  useEffect(() => () => stopTracking(), [stopTracking]);

  // ---------------------------------------------------------------------------
  // Zone check (citizen's current location)
  // ---------------------------------------------------------------------------
  async function checkZone(lat: number, lng: number) {
    setZoneLoading(true);
    try {
      const res  = await fetch(`/api/safety/check-zone?lat=${lat}&lng=${lng}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) setZone(data.data);
    } catch { /* silent */ }
    finally { setZoneLoading(false); }
  }

  // ---------------------------------------------------------------------------
  // Fetch all zones for the map
  // ---------------------------------------------------------------------------
  async function fetchZones() {
    setMapLoading(true);
    try {
      const res  = await fetch('/api/safety/zones', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setSosClusters(data.data.sos_clusters      ?? []);
        setHighRiskZones(data.data.high_risk_zones ?? []);
      }
    } catch { /* silent */ }
    finally { setMapLoading(false); }
  }

  // ---------------------------------------------------------------------------
  // SOS
  // ---------------------------------------------------------------------------
  async function sendSOS() {
    if (!coords) return;
    setSosLoading(true);
    setSosResult(null);
    try {
      const res  = await fetch('/api/safety/emergency', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          latitude: coords.lat,
          longitude: coords.lng,
          description: sosDesc.trim() || undefined,
          incident_type: sosIncidentType || 'other',
        }),
      });
      const data = await res.json();
      if (data.success) {
        setSosResult({ type: 'success', text: data.message });
        setActiveAlert(data.data);
        setSosDesc('');
        setSosIncidentType('');
        fetchHistory();
      } else {
        setSosResult({ type: 'error', text: data.message });
      }
    } catch {
      setSosResult({ type: 'error', text: 'Network error. Please try again.' });
    } finally {
      setSosLoading(false);
    }
  }

  // ---------------------------------------------------------------------------
  // Cancel alert
  // ---------------------------------------------------------------------------
  async function cancelAlert(alertId: string) {
    setCancelLoading(true);
    try {
      const res  = await fetch(`/api/safety/emergency/${alertId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: 'cancelled' }),
      });
      const data = await res.json();
      if (data.success) { setActiveAlert(null); setSosResult(null); fetchHistory(); }
      else setSosResult({ type: 'error', text: data.message });
    } catch {
      setSosResult({ type: 'error', text: 'Failed to cancel. Try again.' });
    } finally {
      setCancelLoading(false);
    }
  }

  // ---------------------------------------------------------------------------
  // History
  // ---------------------------------------------------------------------------
  async function fetchHistory() {
    setHistoryLoading(true);
    try {
      const res  = await fetch('/api/safety/emergency?limit=10', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (data.success) {
        setHistory(data.data);
        const active = (data.data as AlertRecord[]).find((a) =>
          ['pending', 'dispatched'].includes(a.status)
        );
        setActiveAlert(active ?? null);
      }
    } catch { /* silent */ }
    finally { setHistoryLoading(false); }
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  const riskCfg = zone ? RISK_CONFIG[zone.risk_level] : null;

  return (
    <div className="min-h-screen bg-gray-50">

      {/* Header */}
      <header className="bg-white shadow-sm sticky top-0 z-10">
        <div className="max-w-5xl mx-auto px-4 h-14 flex items-center justify-between">
          <button onClick={() => router.push('/citizen/dashboard')} className="flex items-center gap-2 text-gray-600 hover:text-gray-900">
            <Icon d={P.home} />
            <span className="font-semibold">Dashboard</span>
          </button>
          <h1 className="font-bold text-gray-800 flex items-center gap-2">
            <Icon d={P.shield} className="w-5 h-5 text-blue-600" />
            Safety Hub
          </h1>
          <div className="w-24" />
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6 space-y-6">

        {/* ── Sri Lanka Safety Map ────────────────────────────────────── */}
        <section className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          <div className="px-5 pt-4 pb-2 flex items-center justify-between">
            <h2 className="font-semibold text-gray-800 flex items-center gap-2">
              <Icon d={P.map} className="w-5 h-5 text-blue-500" />
              Sri Lanka Risk Zone Map
            </h2>
            <div className="flex items-center gap-4 text-xs">
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-full bg-green-500 inline-block" />
                Low risk
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-full bg-yellow-400 inline-block" />
                Caution
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-full bg-red-500 inline-block" />
                High risk
              </span>
              <span className="flex items-center gap-1">
                <span className="w-3 h-3 rounded-full bg-purple-600 inline-block" />
                Patrol zone
              </span>
              {coords && (
                <span className="flex items-center gap-1">
                  <span className="w-3 h-3 rounded-full bg-blue-500 inline-block animate-pulse" />
                  You
                </span>
              )}
              <button
                onClick={fetchZones}
                disabled={mapLoading}
                className="ml-2 text-blue-600 hover:underline disabled:opacity-50 flex items-center gap-1"
              >
                <Icon d={P.refresh} className="w-3.5 h-3.5" />
                {mapLoading ? 'Loading…' : 'Refresh'}
              </button>
            </div>
          </div>

          <div className="h-96 w-full px-2 pb-3">
            {token && (
              <SafetyMap
                sosClusters={sosClusters}
                highRiskZones={highRiskZones}
                citizenCoords={coords}
              />
            )}
          </div>

          <p className="text-xs text-gray-400 px-5 pb-3">
            Showing {sosClusters.length} incident hotspots and {highRiskZones.length} active patrol zones.
            Based on SOS reports from the last 180 days.
          </p>
        </section>

        {/* ── Location Panel + Zone Badge (side by side on wider screens) ── */}
        <div className="grid sm:grid-cols-2 gap-4">

          {/* Location */}
          <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-semibold text-gray-800 flex items-center gap-2">
                <Icon d={P.location} className="w-5 h-5 text-blue-500" />
                Live Location
              </h2>
              {tracking ? (
                <button
                  onClick={stopTracking}
                  className="text-sm px-3 py-1.5 rounded-lg bg-red-100 text-red-700 hover:bg-red-200 font-medium"
                >
                  Stop
                </button>
              ) : (
                <button
                  onClick={startTracking}
                  className="text-sm px-3 py-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-700 font-medium"
                >
                  Start Tracking
                </button>
              )}
            </div>

            {locationError && <p className="text-sm text-red-600 mb-3">{locationError}</p>}

            {coords ? (
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse shrink-0" />
                  <span className="text-sm text-gray-700 font-mono">{coords.lat.toFixed(6)}, {coords.lng.toFixed(6)}</span>
                </div>
                <button
                  onClick={() => checkZone(coords.lat, coords.lng)}
                  className="text-xs text-blue-600 hover:underline flex items-center gap-1 mt-1"
                >
                  <Icon d={P.refresh} className="w-3.5 h-3.5" />
                  Re-check zone now
                </button>
              </div>
            ) : (
              <p className="text-sm text-gray-500">
                {tracking ? 'Acquiring GPS signal…' : 'Enable tracking to monitor your position.'}
              </p>
            )}
          </section>

          {/* Zone Risk Badge */}
          <section
            className={`rounded-xl shadow-sm border-2 p-5 transition-all ${
              riskCfg ? `${riskCfg.bg} ${riskCfg.border}` : 'bg-gray-50 border-gray-200'
            }`}
          >
            <h2 className={`font-semibold mb-2 flex items-center gap-2 ${riskCfg?.text ?? 'text-gray-500'}`}>
              <Icon d={P.warn} className="w-5 h-5" />
              Your Zone Status
            </h2>
            {!tracking && (
              <p className="text-sm text-gray-400">Start location tracking to see your zone risk level.</p>
            )}
            {tracking && zoneLoading && (
              <p className={`text-sm ${riskCfg?.text ?? 'text-gray-500'}`}>Checking zone…</p>
            )}
            {tracking && zone && !zoneLoading && (
              <>
                <div className="flex items-center gap-2 mb-1">
                  <span className={`text-2xl font-extrabold tracking-wide ${riskCfg?.text}`}>
                    {riskCfg?.label}
                  </span>
                  {zone.risk_level === 'danger' && (
                    <span className="w-3 h-3 rounded-full bg-red-500 animate-ping" />
                  )}
                </div>
                <p className={`text-sm ${riskCfg?.text}`}>{zone.message}</p>

                {/* Incident type pills */}
                {zone.incident_labels && zone.incident_labels.length > 0 && (
                  <div className="mt-2">
                    <p className="text-xs font-semibold text-gray-500 mb-1">Reported nearby:</p>
                    <div className="flex flex-wrap gap-1.5">
                      {zone.incident_types.map((type, idx) => {
                        const inc = INCIDENT_TYPES.find(i => i.id === type);
                        return (
                          <span
                            key={type}
                            className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full border ${
                              zone.risk_level === 'danger'
                                ? 'bg-red-100 border-red-300 text-red-800'
                                : 'bg-yellow-100 border-yellow-300 text-yellow-800'
                            }`}
                          >
                            {inc?.icon ?? '⚠️'} {zone.incident_labels[idx]}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

                {zone.zone_labels.length > 0 && (
                  <p className="text-xs text-gray-500 mt-1.5">Patrol zones: {zone.zone_labels.join(' · ')}</p>
                )}
                <p className="text-xs text-gray-400 mt-1">Auto-refreshes every 30 s</p>
              </>
            )}
          </section>
        </div>

        {/* ── SOS Panel ─────────────────────────────────────────────────── */}
        <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <h2 className="font-semibold text-gray-800 flex items-center gap-2 mb-4">
            <Icon d={P.phone} className="w-5 h-5 text-red-500" />
            Emergency SOS
          </h2>

          {activeAlert && (
            <div className="mb-4 rounded-lg bg-blue-50 border border-blue-200 p-4">
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <span className="inline-block w-2.5 h-2.5 rounded-full bg-blue-500 animate-pulse shrink-0" />
                <p className="font-bold text-blue-800 text-sm">
                  Active Alert — {activeAlert.status.toUpperCase()}
                </p>
                {activeAlert.incident_type && (
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-red-100 text-red-800 border border-red-200">
                    {INCIDENT_TYPES.find(i => i.id === activeAlert.incident_type)?.icon ?? ''}{' '}
                    {INCIDENT_TYPES.find(i => i.id === activeAlert.incident_type)?.label ?? activeAlert.incident_type}
                  </span>
                )}
              </div>
              {activeAlert.assigned_station_name && (
                <div className="bg-white rounded-lg border border-blue-100 px-3 py-2 mb-2 space-y-0.5">
                  <p className="text-xs font-bold text-gray-500 uppercase tracking-wide">Nearest Police Station</p>
                  <p className="font-bold text-blue-800">{activeAlert.assigned_station_name}</p>
                  {activeAlert.assigned_station_division && (
                    <p className="text-xs text-gray-500">{activeAlert.assigned_station_division} Division</p>
                  )}
                  {activeAlert.assigned_station_dist_km !== undefined && (
                    <p className="text-xs text-gray-500">{activeAlert.assigned_station_dist_km} km from your location</p>
                  )}
                  <div className="flex gap-3 mt-1 flex-wrap">
                    {activeAlert.assigned_station_phone_mobile && (
                      <a href={`tel:${activeAlert.assigned_station_phone_mobile}`}
                        className="text-xs font-bold text-blue-700 hover:underline flex items-center gap-1">
                        <Icon d={P.phone} className="w-3.5 h-3.5" />
                        {activeAlert.assigned_station_phone_mobile}
                      </a>
                    )}
                    {activeAlert.assigned_station_phone_office && (
                      <a href={`tel:${activeAlert.assigned_station_phone_office}`}
                        className="text-xs font-bold text-blue-700 hover:underline flex items-center gap-1">
                        <Icon d={P.phone} className="w-3.5 h-3.5" />
                        {activeAlert.assigned_station_phone_office}
                      </a>
                    )}
                  </div>
                </div>
              )}
              <p className="text-xs text-blue-600">Sent: {formatDate(activeAlert.createdAt)}</p>
              <button
                onClick={() => cancelAlert(activeAlert._id)}
                disabled={cancelLoading}
                className="mt-3 text-xs px-3 py-1.5 rounded-lg bg-gray-200 text-gray-700 hover:bg-gray-300 disabled:opacity-60"
              >
                {cancelLoading ? 'Cancelling…' : 'Cancel Alert'}
              </button>
            </div>
          )}

          {!activeAlert && (
            <>
              {!coords && (
                <p className="text-sm text-yellow-700 bg-yellow-50 border border-yellow-200 rounded-lg px-3 py-2 mb-4">
                  Enable location tracking above before sending an SOS.
                </p>
              )}

              {/* Incident Type Selector */}
              <div className="mb-4">
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">
                  Select Incident Type <span className="text-red-500">*</span>
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {INCIDENT_TYPES.map((inc) => (
                    <button
                      key={inc.id}
                      onClick={() => setSosIncidentType(sosIncidentType === inc.id ? '' : inc.id)}
                      disabled={!coords || sosLoading}
                      className={`flex flex-col items-center gap-1 px-2 py-2.5 rounded-xl border-2 text-xs font-semibold transition-all active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed ${
                        sosIncidentType === inc.id
                          ? inc.color + ' ring-2 ring-offset-1 ring-current shadow-md scale-105'
                          : 'border-gray-200 bg-white text-gray-600 hover:border-gray-400'
                      }`}
                    >
                      <span className="text-xl leading-none">{inc.icon}</span>
                      <span>{inc.label}</span>
                    </button>
                  ))}
                </div>
                {!sosIncidentType && (
                  <p className="text-xs text-gray-400 mt-1.5">Tap an incident type to classify your emergency.</p>
                )}
              </div>

              <textarea
                rows={2}
                placeholder="Brief description of the emergency (optional)…"
                value={sosDesc}
                onChange={(e) => setSosDesc(e.target.value)}
                disabled={!coords || sosLoading}
                className="w-full text-sm border border-gray-300 rounded-lg px-3 py-2 mb-3 resize-none focus:outline-none focus:ring-2 focus:ring-red-300 disabled:bg-gray-50"
              />
              <button
                onClick={sendSOS}
                disabled={!coords || sosLoading || !sosIncidentType}
                className="w-full py-3 rounded-xl font-bold text-white text-lg bg-red-600 hover:bg-red-700 active:scale-95 transition disabled:opacity-50 disabled:cursor-not-allowed shadow-md"
              >
                {sosLoading ? 'Sending SOS…' : sosIncidentType
                  ? `SEND SOS — ${INCIDENT_TYPES.find(i => i.id === sosIncidentType)?.label ?? ''}`
                  : 'SELECT INCIDENT TYPE FIRST'}
              </button>
            </>
          )}

          {sosResult && (
            <div
              className={`mt-3 rounded-lg px-4 py-3 text-sm flex items-start gap-2 ${
                sosResult.type === 'success'
                  ? 'bg-green-50 border border-green-200 text-green-800'
                  : 'bg-red-50 border border-red-200 text-red-800'
              }`}
            >
              <Icon d={sosResult.type === 'success' ? P.check : P.x} className="w-4 h-4 mt-0.5 shrink-0" />
              {sosResult.text}
            </div>
          )}
        </section>

        {/* ── Alert History ──────────────────────────────────────────────── */}
        <section className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-semibold text-gray-800 flex items-center gap-2">
              <Icon d={P.clock} className="w-5 h-5 text-gray-500" />
              My SOS History
            </h2>
            <button onClick={fetchHistory} className="text-xs text-blue-600 hover:underline">Refresh</button>
          </div>

          {historyLoading ? (
            <p className="text-sm text-gray-500">Loading…</p>
          ) : history.length === 0 ? (
            <p className="text-sm text-gray-400">No emergency alerts yet.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {history.map((a) => (
                <li key={a._id} className="py-3">
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono text-gray-400">{formatDate(a.createdAt)}</span>
                      {a.incident_type && (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200">
                          {INCIDENT_TYPES.find(i => i.id === a.incident_type)?.icon ?? ''}{' '}
                          {INCIDENT_TYPES.find(i => i.id === a.incident_type)?.label ?? a.incident_type}
                        </span>
                      )}
                    </div>
                    <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${STATUS_BADGE[a.status]}`}>
                      {a.status.toUpperCase()}
                    </span>
                  </div>
                  {a.description && <p className="text-sm text-gray-700 mb-1">"{a.description}"</p>}
                  {a.assigned_station_name && (
                    <div className="text-xs text-gray-600">
                      <span className="font-semibold">{a.assigned_station_name}</span>
                      {a.assigned_station_division && <span className="text-gray-400"> · {a.assigned_station_division}</span>}
                      {a.assigned_station_dist_km !== undefined && <span className="text-gray-400"> · {a.assigned_station_dist_km} km</span>}
                      {a.assigned_station_phone_mobile && (
                        <span className="ml-1">·
                          <a href={`tel:${a.assigned_station_phone_mobile}`} className="text-blue-600 hover:underline ml-1">
                            {a.assigned_station_phone_mobile}
                          </a>
                        </span>
                      )}
                    </div>
                  )}
                  {a.resolved_at && (
                    <p className="text-xs text-green-700">Resolved: {formatDate(a.resolved_at)}</p>
                  )}
                  <p className="text-xs text-gray-400 font-mono mt-0.5">
                    {a.latitude.toFixed(5)}, {a.longitude.toFixed(5)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* ── Info panel ─────────────────────────────────────────────────── */}
        <section className="rounded-xl bg-blue-50 border border-blue-100 p-4 text-sm text-blue-800">
          <p className="font-semibold mb-1 flex items-center gap-1">
            <Icon d={P.bell} className="w-4 h-4" /> How it works
          </p>
          <ul className="list-disc list-inside space-y-1 text-blue-700 text-xs">
            <li>The map shows SOS incident hotspots (robbery, assault, etc.) and active police patrol zones across Sri Lanka.</li>
            <li>Enable location tracking — your position is checked against live zone data every 30 seconds.</li>
            <li>Select an incident type, then press <strong>SEND SOS</strong> to alert the nearest police station instantly.</li>
            <li>You receive an in-app notification with the station name and direct phone numbers.</li>
            <li>For life-threatening emergencies always call <strong>119</strong>.</li>
          </ul>
        </section>

      </main>
    </div>
  );
}
