'use client';

import { useEffect, useState, useMemo } from 'react';
import L from 'leaflet';

/* ────────────────────────── Types ────────────────────────── */

interface OfficerInfo {
    name: string;
    phone: string;
}

export interface PatrolAssignment {
    _id?: string;
    centroidLat: number;
    centroidLng: number;
    officers: OfficerInfo[];
    timeWindow: string;
    patrolRadius: number;
    locationName: string;
    createdAt?: string;
}

interface PatrolMapProps {
    assignments: PatrolAssignment[];
}

/* ───────────── Dynamic react-leaflet loader ─────────────── */

let RL: {
    MapContainer: any;
    TileLayer: any;
    Marker: any;
    Popup: any;
    Circle: any;
} | null = null;

const loadReactLeaflet = async () => {
    if (RL) return RL;
    const mod = await import('react-leaflet');
    RL = {
        MapContainer: mod.MapContainer,
        TileLayer: mod.TileLayer,
        Marker: mod.Marker,
        Popup: mod.Popup,
        Circle: mod.Circle,
    };
    return RL;
};

/* ────────────────── Custom marker icon ──────────────────── */

const patrolIcon = () =>
    L.divIcon({
        className: '',
        html: `
      <div style="
        width: 32px; height: 32px;
        background: linear-gradient(135deg, #1e3a5f, #3b82f6);
        border: 3px solid #fff;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        display: flex; align-items: center; justify-content: center;
      ">
        <svg style="transform: rotate(45deg);" width="14" height="14" viewBox="0 0 24 24" fill="white">
          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 110-5 2.5 2.5 0 010 5z"/>
        </svg>
      </div>
    `,
        iconSize: [32, 32],
        iconAnchor: [16, 32],
        popupAnchor: [0, -34],
    });

/* ──────────────── Coordinate helpers ───────────────────── */

const DEFAULT_CENTER: [number, number] = [6.9271, 79.8612]; // Colombo, Sri Lanka

/**
 * Validates geographic coordinates for:
 * - Type correctness (number)
 * - No NaN values
 * - Finite values (not Infinity)
 * - Reasonable geographic bounds (-90 to 90 for lat, -180 to 180 for lng)
 */
const isValidCoord = (lat: any, lng: any): boolean => {
    // Type and NaN checks
    if (typeof lat !== 'number' || typeof lng !== 'number') return false;
    if (isNaN(lat) || isNaN(lng)) return false;
    if (!isFinite(lat) || !isFinite(lng)) return false;

    // Geographic bounds
    if (lat < -90 || lat > 90) return false;
    if (lng < -180 || lng > 180) return false;

    return true;
};

/**
 * Safely computes map center from assignments
 * Falls back to Colombo if no valid coordinates exist
 */
const computeMapCenter = (validAssignments: PatrolAssignment[]): [number, number] => {
    if (!validAssignments.length) return DEFAULT_CENTER;

    const avgLat = validAssignments.reduce((s, a) => s + a.centroidLat, 0) / validAssignments.length;
    const avgLng = validAssignments.reduce((s, a) => s + a.centroidLng, 0) / validAssignments.length;

    return isValidCoord(avgLat, avgLng) ? [avgLat, avgLng] : DEFAULT_CENTER;
};

/* ──────────────── Map inner content ─────────────────────── */

function MapContent({
    assignments,
    components,
}: {
    assignments: PatrolAssignment[];
    components: NonNullable<typeof RL>;
}) {
    const { TileLayer, Marker, Popup, Circle } = components;
    const icon = useMemo(() => patrolIcon(), []);

    return (
        <>
            <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            />

            {assignments.map((a, idx) => {
                // Additional safeguard: skip if coordinates are somehow invalid at render time
                if (!isValidCoord(a.centroidLat, a.centroidLng)) {
                    console.warn(`Skipping assignment ${a._id || idx}: invalid coordinates (${a.centroidLat}, ${a.centroidLng})`);
                    return null;
                }

                return (
                    <div key={a._id || idx}>
                        {/* 500m patrol zone circle */}
                        <Circle
                            center={[a.centroidLat, a.centroidLng]}
                            radius={a.patrolRadius || 500} // Default to 500m if not set
                            pathOptions={{
                                color: '#ef4444',
                                weight: 2,
                                opacity: 0.7,
                                fillColor: '#ef4444',
                                fillOpacity: 0.15,
                            }}
                        />

                        {/* Centroid marker with popup */}
                        <Marker position={[a.centroidLat, a.centroidLng]} icon={icon}>
                            <Popup minWidth={240} maxWidth={320}>
                                <div style={{ fontFamily: 'system-ui, sans-serif', padding: '4px 0' }}>
                                    {/* Location Name */}
                                    <div style={{ marginBottom: '10px' }}>
                                        <div style={{
                                            fontSize: '10px',
                                            fontWeight: 700,
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.05em',
                                            color: '#6b7280',
                                            marginBottom: '2px',
                                        }}>📍 Location Name</div>
                                        <div style={{
                                            fontSize: '14px',
                                            fontWeight: 700,
                                            color: '#111827',
                                            lineHeight: 1.3,
                                        }}>{a.locationName || 'Unknown Location'}</div>
                                    </div>

                                    {/* Coordinates */}
                                    <div style={{ marginBottom: '10px' }}>
                                        <div style={{
                                            fontSize: '10px',
                                            fontWeight: 700,
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.05em',
                                            color: '#6b7280',
                                            marginBottom: '2px',
                                        }}>🌐 Exact Coordinates</div>
                                        <div style={{
                                            fontSize: '12px',
                                            fontFamily: 'monospace',
                                            color: '#374151',
                                            background: '#f3f4f6',
                                            padding: '4px 8px',
                                            borderRadius: '4px',
                                            display: 'inline-block',
                                        }}>
                                            {a.centroidLat.toFixed(6)}, {a.centroidLng.toFixed(6)}
                                        </div>
                                    </div>

                                    {/* Patrol Radius */}
                                    <div style={{ marginBottom: '10px' }}>
                                        <div style={{
                                            fontSize: '10px',
                                            fontWeight: 700,
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.05em',
                                            color: '#6b7280',
                                            marginBottom: '2px',
                                        }}>📏 Patrol Radius</div>
                                        <div style={{
                                            fontSize: '13px',
                                            fontWeight: 600,
                                            color: '#111827',
                                        }}>{a.patrolRadius || 500}m</div>
                                    </div>

                                    {/* Divider */}
                                    <div style={{
                                        height: '1px',
                                        background: '#e5e7eb',
                                        margin: '8px 0',
                                    }} />

                                    {/* Assigned Buddies */}
                                    <div style={{ marginBottom: '10px' }}>
                                        <div style={{
                                            fontSize: '10px',
                                            fontWeight: 700,
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.05em',
                                            color: '#6b7280',
                                            marginBottom: '6px',
                                        }}>👮 Assigned Buddies</div>
                                        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                                            {a.officers && a.officers.length > 0 ? (
                                                a.officers.map((o, oi) => (
                                                    <div
                                                        key={oi}
                                                        style={{
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            gap: '8px',
                                                        }}
                                                    >
                                                        <div style={{
                                                            width: '28px',
                                                            height: '28px',
                                                            borderRadius: '50%',
                                                            background: oi === 0
                                                                ? 'linear-gradient(135deg, #1e3a5f, #3b82f6)'
                                                                : 'linear-gradient(135deg, #065f46, #10b981)',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            color: '#fff',
                                                            fontSize: '11px',
                                                            fontWeight: 700,
                                                            flexShrink: 0,
                                                        }}>
                                                            {o.name?.charAt(0).toUpperCase() || '?'}
                                                        </div>
                                                        <div>
                                                            <div style={{
                                                                fontSize: '12px',
                                                                fontWeight: 600,
                                                                color: '#111827',
                                                            }}>{o.name || 'Unknown'}</div>
                                                            <div style={{
                                                                fontSize: '11px',
                                                                color: '#6b7280',
                                                            }}>{o.phone || 'N/A'}</div>
                                                        </div>
                                                    </div>
                                                ))
                                            ) : (
                                                <div style={{ fontSize: '12px', color: '#6b7280' }}>No officers assigned</div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Peak Time Shift */}
                                    {a.timeWindow && (
                                        <div>
                                            <div style={{
                                                fontSize: '10px',
                                                fontWeight: 700,
                                                textTransform: 'uppercase',
                                                letterSpacing: '0.05em',
                                                color: '#6b7280',
                                                marginBottom: '4px',
                                            }}>⏰ Peak Time Shift</div>
                                            <div style={{
                                                display: 'inline-block',
                                                background: 'linear-gradient(135deg, #fef3c7, #fde68a)',
                                                border: '1px solid #f59e0b',
                                                borderRadius: '999px',
                                                padding: '3px 12px',
                                                fontSize: '12px',
                                                fontWeight: 700,
                                                color: '#92400e',
                                            }}>
                                                {a.timeWindow}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </Popup>
                        </Marker>
                    </div>
                );
            })}
        </>
    );
}

/* ────────────────────── Main Component ───────────────────── */

export default function PatrolMap({ assignments }: PatrolMapProps) {
    const [isClient, setIsClient] = useState(false);
    const [components, setComponents] = useState<typeof RL>(null);

    useEffect(() => {
        setIsClient(true);
    }, []);

    useEffect(() => {
        if (!isClient) return;
        loadReactLeaflet().then(setComponents);
    }, [isClient]);

    // Filter assignments with valid coordinates
    const validAssignments = useMemo(
        () => assignments.filter(a => isValidCoord(a.centroidLat, a.centroidLng)),
        [assignments]
    );

    // Compute map center with fallback
    const mapCenter = useMemo<[number, number]>(
        () => computeMapCenter(validAssignments),
        [validAssignments]
    );

    // Debug logging (remove in production)
    useEffect(() => {
        if (assignments.length > 0) {
            const invalid = assignments.filter(a => !isValidCoord(a.centroidLat, a.centroidLng));
            if (invalid.length > 0) {
                console.warn(`PatrolMap: ${invalid.length} assignment(s) with invalid coordinates:`, invalid);
            }
        }
    }, [assignments]);

    // Loading state
    if (!isClient || !components) {
        return (
            <div className="w-full h-full min-h-[400px] bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center rounded-2xl border border-gray-200">
                <div className="text-center">
                    <div className="w-10 h-10 border-4 border-blue-950 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                    <p className="text-blue-950 font-semibold text-sm">Loading Patrol Map…</p>
                </div>
            </div>
        );
    }

    const { MapContainer } = components;

    return (
        <div className="w-full h-full min-h-[400px]">
            <MapContainer
                center={mapCenter}
                zoom={13}
                style={{ width: '100%', height: '100%', borderRadius: '1rem' }}
                scrollWheelZoom={true}
            >
                <MapContent assignments={validAssignments} components={components} />
            </MapContainer>
        </div>
    );
}
