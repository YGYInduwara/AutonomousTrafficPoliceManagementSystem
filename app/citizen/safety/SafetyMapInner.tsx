'use client';

// This file is imported ONLY via next/dynamic with ssr:false, so Leaflet is safe here.
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface SosCluster {
  lat: number;
  lng: number;
  count: number;
  weight: number;
  incident_types: string[];
  risk_level: 'safe' | 'caution' | 'danger';
}

interface HighRiskZone {
  lat: number;
  lng: number;
  name: string;
  officer_name: string;
  fines_in_area: number;
}

interface Props {
  sosClusters: SosCluster[];
  highRiskZones: HighRiskZone[];
  citizenCoords: { lat: number; lng: number } | null;
}

// Colour map for risk levels
const RISK_COLOR: Record<string, string> = {
  safe:    '#22c55e',
  caution: '#f59e0b',
  danger:  '#ef4444',
};

// SVG circle divIcon — coloured by risk
function makeCircleIcon(color: string, size = 28) {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <circle cx="${size / 2}" cy="${size / 2}" r="${size / 2 - 2}" fill="${color}" fill-opacity="0.85" stroke="white" stroke-width="2"/>
    </svg>`;
  return L.divIcon({
    html: svg,
    className: '',
    iconSize:   [size, size],
    iconAnchor: [size / 2, size / 2],
    popupAnchor: [0, -(size / 2 + 4)],
  });
}

// Patrol zone icon (purple pin)
function makePatrolIcon() {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="30" height="36" viewBox="0 0 30 36">
      <ellipse cx="15" cy="34" rx="5" ry="2" fill="rgba(0,0,0,0.15)"/>
      <path d="M15 2 C8 2 3 8 3 14 C3 22 15 34 15 34 C15 34 27 22 27 14 C27 8 22 2 15 2Z"
            fill="#7c3aed" stroke="white" stroke-width="1.5"/>
      <circle cx="15" cy="14" r="5" fill="white" fill-opacity="0.9"/>
    </svg>`;
  return L.divIcon({
    html: svg,
    className: '',
    iconSize:   [30, 36],
    iconAnchor: [15, 34],
    popupAnchor: [0, -34],
  });
}

// Your-location icon (blue pulsing)
function makeYouIcon() {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 22 22">
      <circle cx="11" cy="11" r="10" fill="#3b82f6" fill-opacity="0.25"/>
      <circle cx="11" cy="11" r="6"  fill="#3b82f6" stroke="white" stroke-width="2"/>
    </svg>`;
  return L.divIcon({
    html: svg,
    className: '',
    iconSize:   [22, 22],
    iconAnchor: [11, 11],
    popupAnchor: [0, -12],
  });
}

// Human-readable labels for incident types
const INCIDENT_LABELS: Record<string, string> = {
  robbery:          'Robbery',
  rape:             'Rape',
  harassment:       'Harassment',
  assault:          'Assault',
  kidnapping:       'Kidnapping',
  traffic_accident: 'Traffic Accident',
  vandalism:        'Vandalism',
  other:            'Other',
};

export default function SafetyMapInner({ sosClusters, highRiskZones, citizenCoords }: Props) {
  const containerRef     = useRef<HTMLDivElement>(null);
  const mapRef           = useRef<L.Map | null>(null);
  const clusterLayerRef  = useRef<L.LayerGroup | null>(null);
  const patrolLayerRef   = useRef<L.LayerGroup | null>(null);
  const citizenLayerRef  = useRef<L.Marker | null>(null);

  // Initialise map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    // Sri Lanka centre
    const map = L.map(containerRef.current, {
      center: [7.8731, 80.7718],
      zoom: 7,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 18,
    }).addTo(map);

    clusterLayerRef.current = L.layerGroup().addTo(map);
    patrolLayerRef.current  = L.layerGroup().addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Update SOS cluster markers
  useEffect(() => {
    const layer = clusterLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const c of sosClusters) {
      const color = RISK_COLOR[c.risk_level] ?? '#22c55e';

      // Draw a semi-transparent circle for the zone radius
      L.circle([c.lat, c.lng], {
        radius: 600,
        color,
        weight: 1.5,
        opacity: 0.5,
        fillColor: color,
        fillOpacity: c.risk_level === 'danger' ? 0.25 : 0.12,
      }).addTo(layer);

      // Draw the icon marker
      const marker = L.marker([c.lat, c.lng], {
        icon: makeCircleIcon(color, c.risk_level === 'danger' ? 34 : c.risk_level === 'caution' ? 28 : 22),
      }).addTo(layer);

      const label      = c.risk_level.toUpperCase();
      const incLabels  = c.incident_types
        .map((t) => INCIDENT_LABELS[t] ?? t)
        .join(', ');
      const typesText  = incLabels
        ? `<p style="font-size:11px;color:#4b5563;margin-top:4px">${incLabels}</p>`
        : '';

      marker.bindPopup(`
        <div style="min-width:160px">
          <strong style="color:${color}">${label} ZONE</strong>
          <p style="font-size:11px;margin-top:4px"><b>${c.count}</b> SOS report${c.count !== 1 ? 's' : ''} (last 180 days)</p>
          ${typesText}
          <p style="font-size:10px;color:#9ca3af;margin-top:4px">${c.lat.toFixed(4)}, ${c.lng.toFixed(4)}</p>
        </div>
      `);
    }
  }, [sosClusters]);

  // Update patrol zone markers
  useEffect(() => {
    const layer = patrolLayerRef.current;
    if (!layer) return;
    layer.clearLayers();

    for (const z of highRiskZones) {
      // Purple patrol radius
      L.circle([z.lat, z.lng], {
        radius: 1000,
        color: '#7c3aed',
        weight: 1.5,
        opacity: 0.5,
        fillColor: '#7c3aed',
        fillOpacity: 0.1,
        dashArray: '6 4',
      }).addTo(layer);

      const m = L.marker([z.lat, z.lng], { icon: makePatrolIcon() }).addTo(layer);
      m.bindPopup(`
        <div style="min-width:160px">
          <strong style="color:#7c3aed">ACTIVE PATROL</strong>
          <p class="text-sm mt-1">${z.name}</p>
          <p class="text-xs text-gray-600">Officer: ${z.officer_name}</p>
          ${z.fines_in_area > 0 ? `<p class="text-xs text-gray-500">${z.fines_in_area} fines in area</p>` : ''}
        </div>
      `);
    }
  }, [highRiskZones]);

  // Update citizen position marker
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (citizenLayerRef.current) {
      map.removeLayer(citizenLayerRef.current);
      citizenLayerRef.current = null;
    }

    if (citizenCoords) {
      const m = L.marker([citizenCoords.lat, citizenCoords.lng], {
        icon: makeYouIcon(),
        zIndexOffset: 1000,
      }).addTo(map);
      m.bindPopup('<div><strong style="color:#3b82f6">Your Location</strong></div>');
      citizenLayerRef.current = m;

      // Pan to citizen if they just enabled tracking
      map.setView([citizenCoords.lat, citizenCoords.lng], Math.max(map.getZoom(), 13), {
        animate: true,
      });
    } else {
      // Fly back to Sri Lanka overview
      map.flyTo([7.8731, 80.7718], 7, { animate: true, duration: 1 });
    }
  }, [citizenCoords]);

  return (
    <div
      ref={containerRef}
      style={{ width: '100%', height: '100%', borderRadius: '0.75rem', overflow: 'hidden' }}
    />
  );
}
