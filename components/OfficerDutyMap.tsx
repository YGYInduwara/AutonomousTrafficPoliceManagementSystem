'use client';

import { useEffect, useState, useMemo } from 'react';
import L from 'leaflet';

/* ────────────────────────── Types ────────────────────────── */

interface OfficerDutyMapProps {
    latitude: number;
    longitude: number;
}

/** One road segment: an array of [lat, lng] pairs */
type RoadSegment = [number, number][];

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

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function fetchRoadNetwork(
    lat: number,
    lng: number,
    radius = 500
): Promise<RoadSegment[]> {
    const query = `[out:json];way[highway](around:${radius},${lat},${lng});out geom;`;
    const url = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`;

    try {
        await sleep(300); // small throttle for safety
        const res = await fetch(url);

        if (!res.ok) {
            console.warn(
                `[Overpass] HTTP ${res.status} (${res.statusText}) for (${lat}, ${lng}) — skipping road overlay.`
            );
            return [];
        }

        const data = await res.json();
        const roads: RoadSegment[] = [];

        for (const el of data.elements || []) {
            if (el.type === 'way' && el.geometry && el.geometry.length >= 2) {
                roads.push(
                    el.geometry.map(
                        (pt: { lat: number; lon: number }) => [pt.lat, pt.lon] as [number, number]
                    )
                );
            }
        }
        return roads;
    } catch (err) {
        console.warn(`[Overpass] Failed to fetch roads for (${lat}, ${lng}):`, err);
        return [];
    }
}

/* ────────────────── Custom marker icon ──────────────────── */

const dutyIcon = () =>
    L.divIcon({
        className: '',
        html: `
      <div style="
        width: 36px; height: 36px;
        background: linear-gradient(135deg, #1e40af, #3b82f6);
        border: 3px solid #fff;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        box-shadow: 0 3px 10px rgba(0,0,0,0.35);
        display: flex; align-items: center; justify-content: center;
      ">
        <svg style="transform: rotate(45deg);" width="16" height="16" viewBox="0 0 24 24" fill="white">
          <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 110-5 2.5 2.5 0 010 5z"/>
        </svg>
      </div>
    `,
        iconSize: [36, 36],
        iconAnchor: [18, 36],
        popupAnchor: [0, -38],
    });

/* ──────────────── Map inner content ─────────────────────── */

function MapContent({
    latitude,
    longitude,
    roads,
    loadingRoads,
    components,
}: {
    latitude: number;
    longitude: number;
    roads: RoadSegment[];
    loadingRoads: boolean;
    components: NonNullable<typeof RL>;
}) {
    const { TileLayer, Marker, Popup, Circle, Polyline } = components;
    const icon = useMemo(() => dutyIcon(), []);

    return (
        <>
            <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            />

            {/* Faint 500m patrol boundary */}
            <Circle
                center={[latitude, longitude]}
                radius={500}
                pathOptions={{
                    color: '#3b82f6',
                    weight: 1.5,
                    opacity: 0.5,
                    fillColor: '#3b82f6',
                    fillOpacity: 0.08,
                    dashArray: '6 4',
                }}
            />

            {/* Road Network — glow layer (beneath) */}
            {roads.map((segment, i) => (
                <Polyline
                    key={`glow-${i}`}
                    positions={segment}
                    pathOptions={{
                        color: '#ef4444',
                        weight: 8,
                        opacity: 0.18,
                        lineCap: 'round',
                        lineJoin: 'round',
                    }}
                />
            ))}

            {/* Road Network — main layer */}
            {roads.map((segment, i) => (
                <Polyline
                    key={`road-${i}`}
                    positions={segment}
                    pathOptions={{
                        color: '#ef4444',
                        weight: 4,
                        opacity: 0.85,
                        lineCap: 'round',
                        lineJoin: 'round',
                    }}
                />
            ))}

            {/* Centroid marker */}
            <Marker position={[latitude, longitude]} icon={icon}>
                <Popup minWidth={200}>
                    <div style={{ fontFamily: 'system-ui, sans-serif', padding: '4px 0' }}>
                        <div style={{
                            fontSize: '10px',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            color: '#6b7280',
                            marginBottom: '2px',
                        }}>🌐 Your Duty Location</div>
                        <div style={{
                            fontSize: '12px',
                            fontFamily: 'monospace',
                            color: '#374151',
                            background: '#f3f4f6',
                            padding: '4px 8px',
                            borderRadius: '4px',
                            display: 'inline-block',
                            marginBottom: '8px',
                        }}>
                            {latitude.toFixed(6)}, {longitude.toFixed(6)}
                        </div>
                        <div style={{
                            fontSize: '10px',
                            fontWeight: 700,
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            color: '#6b7280',
                            marginBottom: '4px',
                        }}>🛣️ Road Coverage</div>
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
                                ? '⏳ Loading…'
                                : roads.length > 0
                                    ? `${roads.length} road segments`
                                    : 'No road data'}
                        </div>
                    </div>
                </Popup>
            </Marker>
        </>
    );
}

/* ────────────────────── Main Component ───────────────────── */

export default function OfficerDutyMap({ latitude, longitude }: OfficerDutyMapProps) {
    const [isClient, setIsClient] = useState(false);
    const [components, setComponents] = useState<typeof RL>(null);
    const [roads, setRoads] = useState<RoadSegment[]>([]);
    const [loadingRoads, setLoadingRoads] = useState(false);

    // SSR guard
    useEffect(() => {
        setIsClient(true);
    }, []);

    // Load react-leaflet dynamically
    useEffect(() => {
        if (!isClient) return;
        loadReactLeaflet().then(setComponents);
    }, [isClient]);

    // Fetch road network for this single duty point
    useEffect(() => {
        if (!isClient || !components) return;
        if (!latitude || !longitude) return;

        let cancelled = false;
        setLoadingRoads(true);

        fetchRoadNetwork(latitude, longitude, 500).then((result) => {
            if (!cancelled) {
                setRoads(result);
                setLoadingRoads(false);
            }
        });

        return () => {
            cancelled = true;
        };
    }, [isClient, components, latitude, longitude]);

    // Loading state
    if (!isClient || !components) {
        return (
            <div className="w-full h-full min-h-[350px] bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center rounded-2xl border border-gray-200">
                <div className="text-center">
                    <div className="w-10 h-10 border-4 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                    <p className="text-blue-900 font-semibold text-sm">Loading Map…</p>
                </div>
            </div>
        );
    }

    const { MapContainer } = components;

    return (
        <div className="w-full h-full min-h-[350px] relative">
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
                    Mapping roads…
                </div>
            )}
            <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
            <MapContainer
                center={[latitude, longitude]}
                zoom={15}
                style={{ width: '100%', height: '100%', borderRadius: '1rem' }}
                scrollWheelZoom={true}
            >
                <MapContent
                    latitude={latitude}
                    longitude={longitude}
                    roads={roads}
                    loadingRoads={loadingRoads}
                    components={components}
                />
            </MapContainer>
        </div>
    );
}
