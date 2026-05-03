"use client";

import { useEffect, useMemo, useRef, useState } from "react";

interface JunctionData {
  junctionId: string;
  name: string;
  location: { lat: number; lng: number; address: string };
  status: string;
  mode: string;
}

interface ConnectionEdge {
  fromJunctionId: string;
  fromJunctionName: string;
  toJunctionId: string;
  direction: string;
  distance: number;
  estimatedTravelTime: number;
}

interface EdgeCongestion {
  congestionRatio: number;
  currentFlow: number;
  capacity: number;
  direction: string;
  level: string;
}

interface JunctionGeoTopologyMapProps {
  junctions: JunctionData[];
  connections: ConnectionEdge[];
  edgeCongestion: Record<string, EdgeCongestion>;
  selectedJunction: string | null;
  selectedEdge: string | null;
  onSelectJunction: (id: string | null) => void;
  onSelectEdge: (id: string | null) => void;
}

let leafletLoaded = false;
let leafletModule: any = null;

async function loadLeaflet() {
  if (leafletLoaded && leafletModule) {
    return leafletModule;
  }

  const mod = await import("leaflet");
  leafletModule = mod.default || mod;
  leafletLoaded = true;
  return leafletModule;
}

function getEdgeColor(ratio: number): string {
  if (ratio > 1.0) return "#ef4444";
  if (ratio > 0.85) return "#f97316";
  if (ratio > 0.6) return "#eab308";
  if (ratio > 0.3) return "#22c55e";
  return "#06b6d4";
}

function markerSvg(label: string): string {
  return `<div style="position:relative;display:flex;align-items:center;justify-content:center;">
    <div style="width:18px;height:18px;border-radius:999px;background:#0ea5e9;border:2px solid #ffffff;box-shadow:0 0 0 6px rgba(14,165,233,0.18);"></div>
    <span style="position:absolute;top:22px;left:50%;transform:translateX(-50%);font-size:10px;font-weight:700;color:#e2e8f0;white-space:nowrap;text-shadow:0 1px 3px rgba(0,0,0,0.65);">${label}</span>
  </div>`;
}

const ROUTE_BASE_URLS = [
  "https://router.project-osrm.org/route/v1/driving",
  "https://routing.openstreetmap.de/routed-car/route/v1/driving",
  "https://router.openstreetmap.fr/route/v1/driving",
];

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchRoadRoute(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number }
): Promise<[number, number][] | null> {
  const query = `${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;

  for (const baseUrl of ROUTE_BASE_URLS) {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      try {
        const response = await fetch(`${baseUrl}/${query}`);
        if (!response.ok) {
          if (response.status === 429) {
            await sleep(450);
            continue;
          }
          break;
        }

        const data = await response.json();
        const coordinates = data?.routes?.[0]?.geometry?.coordinates;
        if (Array.isArray(coordinates) && coordinates.length > 1) {
          return coordinates.map((point: [number, number]) => [point[1], point[0]]);
        }
      } catch {
        // Try the next provider.
      }
      await sleep(220);
    }
  }

  return null;
}

export function JunctionGeoTopologyMap({
  junctions,
  connections,
  edgeCongestion,
  selectedJunction,
  selectedEdge,
  onSelectJunction,
  onSelectEdge,
}: JunctionGeoTopologyMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const layersRef = useRef<any[]>([]);
  const hasInitialFitRef = useRef(false);
  const [ready, setReady] = useState(false);
  const [routeGeometries, setRouteGeometries] = useState<Record<string, [number, number][]>>({});
  const routeCacheRef = useRef<Record<string, [number, number][]>>({});

  const junctionMap = useMemo(() => {
    const map = new Map<string, JunctionData>();
    junctions.forEach((j) => map.set(j.junctionId, j));
    return map;
  }, [junctions]);

  const validJunctions = useMemo(
    () => junctions.filter((j) => Number.isFinite(j.location?.lat) && Number.isFinite(j.location?.lng)),
    [junctions]
  );

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current || validJunctions.length === 0) return;

    let disposed = false;

    const init = async () => {
      const L = await loadLeaflet();

      if (!document.querySelector('link[href*="leaflet.css"]')) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        link.integrity = "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=";
        link.crossOrigin = "";
        document.head.appendChild(link);
      }

      if (disposed || !mapContainerRef.current) return;

      const centerLat = validJunctions.reduce((sum, j) => sum + j.location.lat, 0) / validJunctions.length;
      const centerLng = validJunctions.reduce((sum, j) => sum + j.location.lng, 0) / validJunctions.length;

      const map = L.map(mapContainerRef.current, {
        center: [centerLat, centerLng],
        zoom: 13,
        zoomControl: true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(map);

      mapRef.current = map;
      setReady(true);

      setTimeout(() => {
        if (mapRef.current) {
          mapRef.current.invalidateSize();
        }
      }, 250);
    };

    init();

    return () => {
      disposed = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      layersRef.current = [];
      hasInitialFitRef.current = false;
      setReady(false);
    };
  }, [validJunctions]);

  useEffect(() => {
    if (connections.length === 0) return;

    let cancelled = false;

    const fetchRoutes = async () => {
      const nextRoutes: Record<string, [number, number][]> = { ...routeCacheRef.current };

      for (const conn of connections) {
        const edgeKey = `${conn.fromJunctionId}->${conn.toJunctionId}`;
        if (nextRoutes[edgeKey]) continue;

        const from = junctionMap.get(conn.fromJunctionId);
        const to = junctionMap.get(conn.toJunctionId);
        if (!from || !to) continue;

        const route = await fetchRoadRoute(
          { lat: from.location.lat, lng: from.location.lng },
          { lat: to.location.lat, lng: to.location.lng }
        );
        if (route) {
          nextRoutes[edgeKey] = route;
        }

        // Avoid hammering free routers with burst traffic.
        await sleep(140);
      }

      if (cancelled) return;
      routeCacheRef.current = nextRoutes;
      setRouteGeometries(nextRoutes);
    };

    fetchRoutes();

    return () => {
      cancelled = true;
    };
  }, [connections, junctionMap]);

  useEffect(() => {
    if (!ready || !mapRef.current || validJunctions.length === 0) return;

    const L = leafletModule;
    const map = mapRef.current;

    layersRef.current.forEach((layer) => layer.remove());
    layersRef.current = [];

    const boundsPoints: [number, number][] = [];

    connections.forEach((conn) => {
      const from = junctionMap.get(conn.fromJunctionId);
      const to = junctionMap.get(conn.toJunctionId);
      if (!from || !to) return;

      const edgeKey = `${conn.fromJunctionId}->${conn.toJunctionId}`;
      const edge = edgeCongestion[edgeKey];
      const ratio = edge?.congestionRatio || 0;
      const color = getEdgeColor(ratio);
      const routePath = routeGeometries[edgeKey];
      if (!routePath || routePath.length < 2) return;

      const polyline = L.polyline(
        routePath,
        {
          color,
          weight: selectedEdge === edgeKey ? 6 : 3,
          opacity: selectedEdge === edgeKey ? 0.95 : 0.72,
          dashArray: null,
        }
      ).addTo(map);

      polyline.bindTooltip(
        `<div style="min-width:180px;">
          <div style="font-weight:700;margin-bottom:4px;">${from.name} → ${to.name}</div>
          <div>Direction: ${conn.direction}</div>
          <div>Distance: ${(conn.distance / 1000).toFixed(2)} km</div>
          <div>Travel: ${Math.round(conn.estimatedTravelTime / 60)} min</div>
          <div>Congestion: ${(ratio * 100).toFixed(0)}%</div>
        </div>`
      );

      polyline.on("click", () => onSelectEdge(edgeKey));
      layersRef.current.push(polyline);

      routePath.forEach((point) => boundsPoints.push(point));
    });

    validJunctions.forEach((junction) => {
      const marker = L.marker([junction.location.lat, junction.location.lng], {
        icon: L.divIcon({
          html: markerSvg(junction.junctionId),
          className: "",
          iconSize: [24, 40],
          iconAnchor: [12, 12],
          popupAnchor: [0, -6],
        }),
      }).addTo(map);

      marker.bindPopup(
        `<div style="min-width:190px;">
          <div style="font-weight:700;margin-bottom:4px;">${junction.name}</div>
          <div style="font-size:12px;color:#475569;margin-bottom:3px;">${junction.junctionId}</div>
          <div style="font-size:12px;margin-bottom:3px;">Mode: ${junction.mode}</div>
          <div style="font-size:12px;margin-bottom:3px;">Status: ${junction.status}</div>
          <div style="font-size:12px;color:#64748b;">${junction.location.address || "No address"}</div>
        </div>`
      );

      marker.on("click", () => {
        onSelectJunction(junction.junctionId);
      });

      layersRef.current.push(marker);
      boundsPoints.push([junction.location.lat, junction.location.lng]);
    });

    if (boundsPoints.length > 1 && !hasInitialFitRef.current) {
      const bounds = L.latLngBounds(boundsPoints);
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
      hasInitialFitRef.current = true;
    }
  }, [
    ready,
    validJunctions,
    connections,
    edgeCongestion,
    routeGeometries,
    selectedEdge,
    junctionMap,
    onSelectEdge,
    onSelectJunction,
  ]);

  useEffect(() => {
    if (!mapRef.current || !selectedJunction) return;
    const junction = junctionMap.get(selectedJunction);
    if (!junction) return;
    mapRef.current.flyTo([junction.location.lat, junction.location.lng], Math.max(mapRef.current.getZoom(), 15), {
      duration: 0.7,
    });
  }, [selectedJunction, junctionMap]);

  return (
    <div className="relative">
      <div ref={mapContainerRef} className="rounded-xl overflow-hidden border border-[#1e3a5f]" style={{ height: "560px", width: "100%" }} />
      <div className="absolute top-3 left-3 rounded-lg bg-[#07162a]/85 border border-cyan-400/30 px-3 py-1.5 text-xs text-cyan-200 backdrop-blur-sm">
        Geo Topology View • Road-aligned routes • Zoom & Pan Enabled
      </div>
    </div>
  );
}
