'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import L from 'leaflet';

/* ────────────────────────── Types ────────────────────────── */

interface OfficerInfo {
    name: string;
    phone: string;
}

export interface PatrolAssignment {
    centroidLat: number;
    centroidLng: number;
    officers: OfficerInfo[];
    timeWindow: string;
    patrolRadius: number;
    locationName: string;
}

interface PatrolMapProps {
    assignments: PatrolAssignment[];
}

/** One road segment: an array of [lat, lng] pairs */
type RoadSegment = [number, number][];

/** Road network for a single duty assignment */
interface RoadNetwork {
    assignmentIdx: number;
    roads: RoadSegment[];
}

/* ───────────── Dynamic react-leaflet loader ─────────────── */

let RL: {
    MapContainer: any;
    TileLayer: any;
    Marker: any;
    Popup: any;
    Circle: any;
    Polyline: any;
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
        Polyline: mod.Polyline,
    };
    return RL;
};

/* ──────────── Overpass API road fetcher ──────────────────── */

/** Rate-limit helper: pause between Overpass requests to avoid 429s */
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Fetch road geometries within `radius` metres of (lat, lng)
 * from the Overpass API (OpenStreetMap).
 *
 * Gracefully handles 429 (Too Many Requests) and 504 (Gateway Timeout)
 * by returning an empty array — the faint Circle boundary still renders.
 */
async function fetchRoadNetwork(
    lat: number,
    lng: number,
    radius = 500
): Promise<RoadSegment[]> {
    const query = `[out:json];way[highway](around:${radius},${lat},${lng});out geom;`;
    const url = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`;

    try {
        // Throttle: wait before each request to respect Overpass rate limits
        await sleep(1500);

        const res = await fetch(url);

        if (!res.ok) {
            // Graceful degradation: warn but don't crash
            console.warn(
                `[Overpass] HTTP ${res.status} (${res.statusText}) for (${lat}, ${lng}) — skipping road overlay for this hotspot.`
            );
            return [];
        }

        const data = await res.json();

        const roads: RoadSegment[] = [];
        for (const el of data.elements || []) {
            if (el.type === 'way' && el.geometry && el.geometry.length >= 2) {
                const segment: RoadSegment = el.geometry.map(
                    (pt: { lat: number; lon: number }) => [pt.lat, pt.lon] as [number, number]
                );
                roads.push(segment);
            }
        }
        return roads;
    } catch (err) {
        // Network failure, timeout, JSON parse error — none should crash the map
        console.warn(`[Overpass] Failed to fetch roads for (${lat}, ${lng}):`, err);
        return [];
    }
}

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

/* ─────────── Road network colour palette ────────────────── */

const ROAD_COLORS = [
    '#ef4444', // red
    '#f97316', // orange
    '#eab308', // yellow
    '#22c55e', // green
    '#06b6d4', // cyan
    '#8b5cf6', // violet
    '#ec4899', // pink
];

/* ──────────────── Map inner content ─────────────────────── */

function MapContent({
    assignments,
    components,
    roadNetworks,
    loadingRoads,
}: {
    assignments: PatrolAssignment[];
    components: NonNullable<typeof RL>;
    roadNetworks: RoadNetwork[];
    loadingRoads: boolean;
}) {
    const { TileLayer, Marker, Popup, Circle, Polyline } = components;
    const icon = useMemo(() => patrolIcon(), []);

    // Build a lookup: assignmentIdx → roads
    const roadsByIdx = useMemo(() => {
        const m = new Map<number, RoadSegment[]>();
        for (const rn of roadNetworks) {
            m.set(rn.assignmentIdx, rn.roads);
        }
        return m;
    }, [roadNetworks]);

    return (
        <>
            <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            />

            {assignments.map((a, idx) => {
                const color = ROAD_COLORS[idx % ROAD_COLORS.length];
                const roads = roadsByIdx.get(idx) || [];

                return (
                    <span key={idx}>
                        {/* ── Faint 500m boundary circle ── */}
                        <Circle
                            center={[a.centroidLat, a.centroidLng]}
                            radius={a.patrolRadius}
                            pathOptions={{
                                color: color,
                                weight: 1.5,
                                opacity: 0.4,
                                fillColor: color,
                                fillOpacity: 0.06,
                                dashArray: '6 4',
                            }}
                        />

                        {/* ── Road Network Polylines ── */}
                        {roads.map((segment, si) => (
                            <Polyline
                                key={`road-${idx}-${si}`}
                                positions={segment}
                                pathOptions={{
                                    color: color,
                                    weight: 4,
                                    opacity: 0.85,
                                    lineCap: 'round',
                                    lineJoin: 'round',
                                }}
                            />
                        ))}

                        {/* ── Road Network Glow (shadow polyline for depth) ── */}
                        {roads.map((segment, si) => (
                            <Polyline
                                key={`glow-${idx}-${si}`}
                                positions={segment}
                                pathOptions={{
                                    color: color,
                                    weight: 8,
                                    opacity: 0.2,
                                    lineCap: 'round',
                                    lineJoin: 'round',
                                }}
                            />
                        ))}

                        {/* ── Centroid marker with popup ── */}
                        <Marker position={[a.centroidLat, a.centroidLng]} icon={icon}>
                            <Popup minWidth={260} maxWidth={340}>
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
                                        }}>{a.locationName}</div>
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

                                    {/* Road Network Stats */}
                                    <div style={{ marginBottom: '10px' }}>
                                        <div style={{
                                            fontSize: '10px',
                                            fontWeight: 700,
                                            textTransform: 'uppercase',
                                            letterSpacing: '0.05em',
                                            color: '#6b7280',
                                            marginBottom: '4px',
                                        }}>🛣️ Spatial Network Analysis</div>
                                        <div style={{
                                            display: 'inline-block',
                                            background: roads.length > 0
                                                ? 'linear-gradient(135deg, #ecfdf5, #d1fae5)'
                                                : 'linear-gradient(135deg, #fef3c7, #fde68a)',
                                            border: roads.length > 0
                                                ? '1px solid #10b981'
                                                : '1px solid #f59e0b',
                                            borderRadius: '999px',
                                            padding: '3px 12px',
                                            fontSize: '11px',
                                            fontWeight: 700,
                                            color: roads.length > 0 ? '#065f46' : '#92400e',
                                        }}>
                                            {loadingRoads
                                                ? '⏳ Fetching roads…'
                                                : roads.length > 0
                                                    ? `${roads.length} road segments mapped`
                                                    : 'No road data available'}
                                        </div>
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
                                            {a.officers.map((o, oi) => (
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
                                                        {o.name.charAt(0).toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <div style={{
                                                            fontSize: '12px',
                                                            fontWeight: 600,
                                                            color: '#111827',
                                                        }}>{o.name}</div>
                                                        <div style={{
                                                            fontSize: '11px',
                                                            color: '#6b7280',
                                                        }}>{o.phone}</div>
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {/* Peak Time Shift */}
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
                                </div>
                            </Popup>
                        </Marker>
                    </span>
                );
            })}
        </>
    );
}

/* ────────────────── Coordinate helpers ───────────────────── */

const DEFAULT_CENTER: [number, number] = [6.9271, 79.8612]; // Colombo, Sri Lanka

const isValidCoord = (lat: any, lng: any): boolean =>
    typeof lat === 'number' && typeof lng === 'number' &&
    !isNaN(lat) && !isNaN(lng) && isFinite(lat) && isFinite(lng);

/* ────────────────────── Main Component ───────────────────── */

export default function PatrolMap({ assignments }: PatrolMapProps) {
    const [isClient, setIsClient] = useState(false);
    const [components, setComponents] = useState<typeof RL>(null);
    const [roadNetworks, setRoadNetworks] = useState<RoadNetwork[]>([]);
    const [loadingRoads, setLoadingRoads] = useState(false);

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

    // ── Fetch road networks from Overpass API for each assignment ──
    const fetchAllRoads = useCallback(async (duties: PatrolAssignment[]) => {
        if (duties.length === 0) {
            setRoadNetworks([]);
            return;
        }

        setLoadingRoads(true);
        const results: RoadNetwork[] = [];

        // Fetch sequentially to avoid hammering the Overpass API
        for (let i = 0; i < duties.length; i++) {
            const duty = duties[i];
            const roads = await fetchRoadNetwork(
                duty.centroidLat,
                duty.centroidLng,
                duty.patrolRadius || 500
            );
            results.push({ assignmentIdx: i, roads });

            // Progressive update: show roads as they arrive
            setRoadNetworks([...results]);
        }

        setLoadingRoads(false);
    }, []);

    useEffect(() => {
        if (!isClient || !components) return;
        fetchAllRoads(validAssignments);
    }, [isClient, components, validAssignments, fetchAllRoads]);

    // Compute map center from valid assignments, always fall back to Colombo
    const mapCenter = useMemo<[number, number]>(() => {
        if (!validAssignments.length) return DEFAULT_CENTER;

        const avgLat = validAssignments.reduce((s, a) => s + a.centroidLat, 0) / validAssignments.length;
        const avgLng = validAssignments.reduce((s, a) => s + a.centroidLng, 0) / validAssignments.length;

        return isValidCoord(avgLat, avgLng) ? [avgLat, avgLng] : DEFAULT_CENTER;
    }, [validAssignments]);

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
        <div className="w-full h-full min-h-[400px] relative">
            {/* Road loading indicator */}
            {loadingRoads && (
                <div
                    style={{
                        position: 'absolute',
                        top: '12px',
                        right: '12px',
                        zIndex: 1000,
                        background: 'rgba(15, 23, 42, 0.85)',
                        backdropFilter: 'blur(8px)',
                        color: '#fff',
                        padding: '8px 16px',
                        borderRadius: '999px',
                        fontSize: '12px',
                        fontWeight: 600,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.25)',
                    }}
                >
                    <div
                        style={{
                            width: '14px',
                            height: '14px',
                            border: '2px solid rgba(255,255,255,0.3)',
                            borderTopColor: '#fff',
                            borderRadius: '50%',
                            animation: 'spin 0.8s linear infinite',
                        }}
                    />
                    Mapping road networks…
                </div>
            )}
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            <MapContainer
                center={mapCenter}
                zoom={13}
                style={{ width: '100%', height: '100%', borderRadius: '1rem' }}
                scrollWheelZoom={true}
            >
                <MapContent
                    assignments={validAssignments}
                    components={components}
                    roadNetworks={roadNetworks}
                    loadingRoads={loadingRoads}
                />
            </MapContainer>
        </div>
    );
}
