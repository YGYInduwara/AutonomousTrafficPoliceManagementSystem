'use client';

import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Circle, Polyline, Marker, Popup } from 'react-leaflet';
import type { LatLngExpression } from 'leaflet';
import 'leaflet/dist/leaflet.css';

export interface PatrolAssignment {
  _id: string;
  duty_location: string;
  latitude?: string;
  longitude?: string;
  officer_name: string;
  high_risk_area: boolean;
}

interface PatrolMapProps {
  assignments: PatrolAssignment[];
}

export default function PatrolMap({ assignments }: PatrolMapProps) {
  const [roadNetworks, setRoadNetworks] = useState<LatLngExpression[][]>([]);
  const [mapReady, setMapReady] = useState(false);
  const [roadsLoading, setRoadsLoading] = useState(false);

  // Fix Leaflet default icon (breaks in Next.js without this)
  useEffect(() => {
    import('leaflet').then((L) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      delete (L.Icon.Default.prototype as any)._getIconUrl;
      L.Icon.Default.mergeOptions({
        iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
        iconUrl:       'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
        shadowUrl:     'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
      });
      setMapReady(true);
    });
  }, []);

  // Batched Overpass API: ONE single request for ALL assignment locations
  useEffect(() => {
    const validDuties = assignments.filter((d) => {
      const lat = parseFloat(d.latitude || '');
      const lng = parseFloat(d.longitude || '');
      return !isNaN(lat) && !isNaN(lng);
    });

    if (validDuties.length === 0) return;

    setRoadsLoading(true);

    const fetchRoads = async () => {
      try {
        // Build ONE combined Overpass query for all hotspots (avoids 429 rate limits)
        const waysQuery = validDuties
          .map((d) => `way[highway](around:500,${d.latitude},${d.longitude});`)
          .join('');
        const fullQuery = `[out:json];(${waysQuery});out geom;`;
        const url = `https://lz4.overpass-api.de/api/interpreter?data=${encodeURIComponent(fullQuery)}`;

        const res = await fetch(url);
        if (!res.ok) {
          console.warn(`Overpass API returned HTTP ${res.status} — road overlay skipped.`);
          return;
        }

        const data = await res.json();

        const roads: LatLngExpression[][] = (data.elements || [])
          .filter((el: any) => el.type === 'way' && Array.isArray(el.geometry))
          .map((el: any) =>
            el.geometry.map((g: { lat: number; lon: number }) => [g.lat, g.lon] as LatLngExpression)
          )
          .filter((coords: LatLngExpression[]) => coords.length >= 2);

        setRoadNetworks(roads);
      } catch (err) {
        console.warn('Overpass API fetch failed — road overlay skipped:', err);
      } finally {
        setRoadsLoading(false);
      }
    };

    fetchRoads();
  }, [assignments]);

  const validAssignments = assignments.filter((d) => {
    const lat = parseFloat(d.latitude || '');
    const lng = parseFloat(d.longitude || '');
    return !isNaN(lat) && !isNaN(lng);
  });

  if (validAssignments.length === 0) {
    return (
      <div className="flex items-center justify-center h-64 bg-gray-100 rounded-lg text-gray-500 text-sm">
        No assignments with GPS coordinates to display on map.
      </div>
    );
  }

  const centerLat =
    validAssignments.reduce((s, d) => s + parseFloat(d.latitude!), 0) / validAssignments.length;
  const centerLng =
    validAssignments.reduce((s, d) => s + parseFloat(d.longitude!), 0) / validAssignments.length;

  if (!mapReady) {
    return (
      <div className="h-96 bg-gray-100 rounded-lg animate-pulse flex items-center justify-center text-gray-500 text-sm">
        Initialising map…
      </div>
    );
  }

  return (
    <div className="relative">
      {roadsLoading && (
        <div className="absolute top-2 right-2 z-[1000] bg-white px-3 py-1 rounded-full shadow text-xs text-indigo-700 font-semibold flex items-center gap-1.5">
          <span className="w-3 h-3 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin inline-block" />
          Loading road networks…
        </div>
      )}

      <MapContainer
        center={[centerLat, centerLng]}
        zoom={13}
        style={{ height: '500px', width: '100%', borderRadius: '0.5rem' }}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        />

        {/* Faint 500m boundary circle per assignment */}
        {validAssignments.map((d) => {
          const lat = parseFloat(d.latitude!);
          const lng = parseFloat(d.longitude!);
          return (
            <Circle
              key={`circle-${d._id}`}
              center={[lat, lng]}
              radius={500}
              fillOpacity={0.1}
              color={d.high_risk_area ? '#dc2626' : '#2563eb'}
              fillColor={d.high_risk_area ? '#dc2626' : '#2563eb'}
            />
          );
        })}

        {/* Marker + popup per assignment */}
        {validAssignments.map((d) => {
          const lat = parseFloat(d.latitude!);
          const lng = parseFloat(d.longitude!);
          return (
            <Marker key={`marker-${d._id}`} position={[lat, lng]}>
              <Popup>
                <div className="text-xs space-y-0.5">
                  <p className="font-bold">{d.duty_location}</p>
                  <p>Officer: {d.officer_name}</p>
                  {d.high_risk_area && (
                    <p className="text-red-600 font-semibold">HIGH RISK ZONE</p>
                  )}
                </div>
              </Popup>
            </Marker>
          );
        })}

        {/* Road networks from Overpass API — main visual highlight */}
        {roadNetworks.map((road, i) => (
          <Polyline key={`road-${i}`} positions={road} color="red" weight={4} opacity={0.85} />
        ))}
      </MapContainer>
    </div>
  );
}
