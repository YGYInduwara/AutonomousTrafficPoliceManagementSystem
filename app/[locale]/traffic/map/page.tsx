"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { LoadingSpinner } from "../components/LoadingSpinner";
import { StatsCard } from "../components/StatsCard";
import {
  MapPin,
  Navigation,
  TrafficCone,
  Car,
  AlertTriangle,
} from "lucide-react";

// Dynamically import Leaflet to avoid SSR issues
let L: any = null;
let leafletLoaded = false;

async function loadLeaflet() {
  if (leafletLoaded) return L;
  const mod = await import("leaflet");
  L = mod.default || mod;
  leafletLoaded = true;
  return L;
}

function createIcon(color: string) {
  if (!L) return undefined;
  const svgIcon = `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="40" viewBox="0 0 28 40">
    <path d="M14 0C6.268 0 0 6.268 0 14c0 10.5 14 26 14 26s14-15.5 14-26C28 6.268 21.732 0 14 0z" fill="${color}" stroke="white" stroke-width="2"/>
    <circle cx="14" cy="14" r="6" fill="white"/>
  </svg>`;
  return L.divIcon({
    html: svgIcon,
    className: "",
    iconSize: [28, 40],
    iconAnchor: [14, 40],
    popupAnchor: [0, -40],
  });
}

export default function MapPage() {
  const [junctions, setJunctions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedJunction, setSelectedJunction] = useState<any>(null);
  const [realTimeData, setRealTimeData] = useState<any>({});
  const [mapReady, setMapReady] = useState(false);
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);

  useEffect(() => {
    fetch("/api/traffic/junctions")
      .then((r) => r.json())
      .then((data) => setJunctions(data.data || []))
      .catch((err) => console.error("Failed to fetch junctions:", err))
      .finally(() => setLoading(false));
  }, []);

  // Real-time data updates
  useEffect(() => {
    if (!junctions.length) return;
    const fetchRealtime = async () => {
      try {
        const promises = junctions.map(async (junction) => {
          const res = await fetch(`/api/traffic/junctions/${junction.junctionId}/realtime`);
          if (res.ok) {
            const data = await res.json();
            return { junctionId: junction.junctionId, ...data };
          }
          return null;
        });
        const results = await Promise.all(promises);
        const dataMap: any = {};
        results.forEach((r) => { if (r) dataMap[r.junctionId] = r; });
        setRealTimeData(dataMap);
      } catch (err) {
        console.error("Failed to fetch real-time data:", err);
      }
    };
    fetchRealtime();
    const interval = setInterval(fetchRealtime, 5000);
    return () => clearInterval(interval);
  }, [junctions]);

  const getJunctionStatus = useCallback((junctionId: string) => {
    const data = realTimeData[junctionId];
    if (!data) return { status: "unknown", color: "#6b7280" };
    const density = data.trafficDensity || 0;
    const alerts = data.alerts || 0;
    if (alerts > 0) return { status: "alert", color: "#ef4444" };
    if (density > 80) return { status: "heavy", color: "#f97316" };
    if (density > 50) return { status: "moderate", color: "#eab308" };
    return { status: "light", color: "#22c55e" };
  }, [realTimeData]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "alert": return "bg-red-500";
      case "heavy": return "bg-orange-500";
      case "moderate": return "bg-yellow-500";
      case "light": return "bg-green-500";
      default: return "bg-gray-500";
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case "alert": return "Alert";
      case "heavy": return "Heavy Traffic";
      case "moderate": return "Moderate Traffic";
      case "light": return "Light Traffic";
      default: return "Unknown";
    }
  };

  // Initialize Leaflet map
  useEffect(() => {
    if (loading || !junctions.length || !mapContainerRef.current || mapInstanceRef.current) return;

    const initMap = async () => {
      await loadLeaflet();

      // Import Leaflet CSS
      if (!document.querySelector('link[href*="leaflet.css"]')) {
        const link = document.createElement("link");
        link.rel = "stylesheet";
        link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
        link.integrity = "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY=";
        link.crossOrigin = "";
        document.head.appendChild(link);
      }

      // Calculate center from junction locations
      const validJunctions = junctions.filter((j) => j.location?.lat && j.location?.lng);
      const centerLat = validJunctions.reduce((s, j) => s + j.location.lat, 0) / (validJunctions.length || 1);
      const centerLng = validJunctions.reduce((s, j) => s + j.location.lng, 0) / (validJunctions.length || 1);

      const map = L.map(mapContainerRef.current, {
        center: [centerLat || 7.2906, centerLng || 80.6337],
        zoom: 13,
        zoomControl: true,
      });

      // OpenStreetMap tiles
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(map);

      mapInstanceRef.current = map;
      setMapReady(true);

      // Fix map size after render
      setTimeout(() => map.invalidateSize(), 200);
    };

    initMap();

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        setMapReady(false);
      }
    };
  }, [loading, junctions]);

  // Update markers when data changes
  useEffect(() => {
    if (!mapReady || !mapInstanceRef.current || !L) return;
    const map = mapInstanceRef.current;

    // Clear old markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    junctions.forEach((junction) => {
      if (!junction.location?.lat || !junction.location?.lng) return;
      const { status, color } = getJunctionStatus(junction.junctionId);
      const rtData = realTimeData[junction.junctionId];

      const icon = createIcon(color);
      const marker = L.marker([junction.location.lat, junction.location.lng], { icon }).addTo(map);

      // Build popup content
      const lightsHtml = (junction.trafficLights || [])
        .map((lt: any) => {
          const phaseColor = lt.currentPhase === "GREEN" ? "#22c55e" : lt.currentPhase === "YELLOW" ? "#eab308" : "#ef4444";
          return `<span style="display:inline-flex;align-items:center;gap:4px;margin-right:8px;"><span style="width:8px;height:8px;border-radius:50%;background:${phaseColor};display:inline-block;"></span>${lt.direction}</span>`;
        }).join("");

      marker.bindPopup(`
        <div style="min-width:200px;">
          <h3 style="margin:0 0 4px;font-weight:bold;">${junction.name}</h3>
          <p style="margin:0 0 4px;color:#666;font-size:12px;">${junction.location.address || ""}</p>
          <p style="margin:0 0 4px;font-size:12px;"><b>ID:</b> ${junction.junctionId}</p>
          <p style="margin:0 0 4px;font-size:12px;"><b>Status:</b> <span style="color:${color};font-weight:bold;">${getStatusText(status)}</span></p>
          <p style="margin:0 0 4px;font-size:12px;"><b>Density:</b> ${rtData?.trafficDensity || 0}%</p>
          <p style="margin:0 0 4px;font-size:12px;"><b>Vehicles:</b> ${rtData?.totalCount || 0}</p>
          ${lightsHtml ? `<div style="margin-top:4px;font-size:12px;">${lightsHtml}</div>` : ""}
        </div>
      `);

      marker.on("click", () => setSelectedJunction(junction));

      // Traffic density circle
      const circle = L.circle([junction.location.lat, junction.location.lng], {
        radius: Math.max(100, (rtData?.trafficDensity || 0) * 5),
        color: color,
        fillColor: color,
        fillOpacity: 0.15,
        weight: 1,
      }).addTo(map);

      markersRef.current.push(marker, circle);
    });

    // Draw connection lines between connected junctions
    junctions.forEach((junction) => {
      if (!junction.connectedJunctions?.length) return;
      junction.connectedJunctions.forEach((connection: any) => {
        const targetId = typeof connection === "string" ? connection : connection?.junctionId;
        const target = junctions.find((j) => j.junctionId === targetId);
        if (!target?.location?.lat || !junction.location?.lat) return;
        // Only draw if this junction ID is alphabetically first (avoid duplicates)
        if (!targetId || junction.junctionId > targetId) return;

        const line = L.polyline(
          [
            [junction.location.lat, junction.location.lng],
            [target.location.lat, target.location.lng],
          ],
          { color: "#0ea5e9", weight: 2, opacity: 0.5, dashArray: "8 4" }
        ).addTo(map);
        line.bindTooltip(
          `${junction.name} → ${target.name}${connection?.direction ? ` (${connection.direction})` : ""}`,
          { sticky: true }
        );
        markersRef.current.push(line);
      });
    });
  }, [mapReady, junctions, realTimeData, getJunctionStatus]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner text="Loading map..." />
      </div>
    );
  }

  const stats = {
    totalJunctions: junctions.length,
    activeJunctions: Object.values(realTimeData).filter((d: any) => d?.status === "active").length,
    alerts: Object.values(realTimeData).reduce((sum: number, d: any) => sum + (d?.alerts || 0), 0),
    avgDensity: junctions.length > 0
      ? Math.round(Object.values(realTimeData).reduce((sum: number, d: any) => sum + (d?.trafficDensity || 0), 0) / junctions.length)
      : 0,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-[#f0f4f8]">Traffic Map</h1>
          <p className="text-[#94a3b8] mt-2">Real-time geographic view of traffic junctions and conditions</p>
        </div>
        <div className="flex items-center gap-2">
          <Navigation className="w-5 h-5 text-[#0ea5e9]" />
          <span className="text-[#94a3b8] text-sm">Live Updates</span>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard title="Total Junctions" value={stats.totalJunctions} icon={<MapPin className="w-6 h-6" />} color="blue" />
        <StatsCard title="Active Junctions" value={stats.activeJunctions} icon={<TrafficCone className="w-6 h-6" />} color="green" />
        <StatsCard title="Active Alerts" value={stats.alerts} icon={<AlertTriangle className="w-6 h-6" />} color="red" />
        <StatsCard title="Avg Traffic Density" value={`${stats.avgDensity}%`} icon={<Car className="w-6 h-6" />} color="yellow" />
      </div>

      {/* Leaflet Map Container */}
      <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-[#f0f4f8]">Interactive Map</h2>
          <div className="text-sm text-[#94a3b8]">Click on junction markers for details</div>
        </div>
        <div ref={mapContainerRef} className="rounded-lg overflow-hidden" style={{ height: "600px", width: "100%" }} />
      </div>

      {/* Selected Junction Details */}
      {selectedJunction && (
        <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-xl font-bold text-[#f0f4f8]">{selectedJunction.name}</h3>
            <button onClick={() => setSelectedJunction(null)} className="text-[#94a3b8] hover:text-[#f0f4f8]">✕</button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
            <div className="text-center">
              <p className="text-[#94a3b8] text-sm">Status</p>
              <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-sm font-semibold ${
                getStatusColor(getJunctionStatus(selectedJunction.junctionId).status)
              } text-white`}>
                <div className="w-2 h-2 rounded-full bg-white"></div>
                {getStatusText(getJunctionStatus(selectedJunction.junctionId).status)}
              </div>
            </div>
            <div className="text-center">
              <p className="text-[#94a3b8] text-sm">Traffic Density</p>
              <p className="text-2xl font-bold text-[#f0f4f8]">{realTimeData[selectedJunction.junctionId]?.trafficDensity || 0}%</p>
            </div>
            <div className="text-center">
              <p className="text-[#94a3b8] text-sm">Current Vehicles</p>
              <p className="text-2xl font-bold text-[#f0f4f8]">{realTimeData[selectedJunction.junctionId]?.totalCount || 0}</p>
            </div>
            <div className="text-center">
              <p className="text-[#94a3b8] text-sm">Active Alerts</p>
              <p className="text-2xl font-bold text-[#f0f4f8]">{realTimeData[selectedJunction.junctionId]?.alerts || 0}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h4 className="text-[#f0f4f8] font-semibold mb-2">Location</h4>
              <p className="text-[#94a3b8] text-sm">{selectedJunction.location?.address}</p>
              <p className="text-[#64748b] text-xs mt-1">
                {selectedJunction.location?.lat}, {selectedJunction.location?.lng}
              </p>
            </div>
            <div>
              <h4 className="text-[#f0f4f8] font-semibold mb-2">Traffic Lights</h4>
              <div className="flex gap-2 flex-wrap">
                {selectedJunction.trafficLights?.map((light: any, idx: number) => (
                  <div key={idx} className="flex items-center gap-1 bg-[#1a3a5c] px-2 py-1 rounded">
                    <div className={`w-2 h-2 rounded-full ${
                      light.currentPhase === "GREEN" ? "bg-green-500" :
                      light.currentPhase === "YELLOW" ? "bg-yellow-500" : "bg-red-500"
                    }`}></div>
                    <span className="text-[#94a3b8] text-xs">{light.direction}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Junctions List */}
      <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
        <h3 className="text-xl font-bold text-[#f0f4f8] mb-4">All Junctions</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {junctions.map((junction) => {
            const { status } = getJunctionStatus(junction.junctionId);
            return (
              <div
                key={junction.junctionId}
                className="bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg p-4 cursor-pointer hover:bg-[#1e3a5c] transition-colors"
                onClick={() => {
                  setSelectedJunction(junction);
                  if (mapInstanceRef.current && junction.location?.lat) {
                    mapInstanceRef.current.setView([junction.location.lat, junction.location.lng], 15);
                  }
                }}
              >
                <div className="flex items-center justify-between mb-2">
                  <p className="text-[#f0f4f8] font-semibold">{junction.name}</p>
                  <div className={`w-3 h-3 rounded-full ${getStatusColor(status)}`}></div>
                </div>
                <p className="text-[#94a3b8] text-sm mb-2">{junction.location?.address}</p>
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[#64748b]">Density: {realTimeData[junction.junctionId]?.trafficDensity || 0}%</span>
                  <span className="text-[#64748b]">Vehicles: {realTimeData[junction.junctionId]?.totalCount || 0}</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
