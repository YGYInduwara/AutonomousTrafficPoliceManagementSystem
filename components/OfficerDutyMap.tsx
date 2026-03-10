'use client';

import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Circle, Polyline, Marker, Popup } from 'react-leaflet';
import type { LatLngExpression } from 'leaflet';
import 'leaflet/dist/leaflet.css';

interface OfficerDutyMapProps {
  latitude: number;
  longitude: number;
  locationLabel?: string;
}

export default function OfficerDutyMap({ latitude, longitude, locationLabel }: OfficerDutyMapProps) {
  const [roadNetworks, setRoadNetworks] = useState<LatLngExpression[][]>([]);
  const [mapReady, setMapReady] = useState(false);
  const [roadsLoading, setRoadsLoading] = useState(true);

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

  // Single Overpass API query — fast because it's only ONE location
  useEffect(() => {
    const fetchRoads = async () => {
      try {
        const query = `[out:json];way[highway](around:500,${latitude},${longitude});out geom;`;
        const url   = `https://overpass-api.de/api/interpreter?data=${encodeURIComponent(query)}`;

        const res = await fetch(url);
        if (!res.ok) {
          console.warn(`Overpass returned HTTP ${res.status}`);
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
        console.warn('Overpass road fetch failed — patrol boundary still visible:', err);
      } finally {
        setRoadsLoading(false);
      }
    };

    fetchRoads();
  }, [latitude, longitude]);

  if (!mapReady) {
    return (
      <div className="h-96 bg-gray-100 rounded-xl animate-pulse flex items-center justify-center text-gray-500 text-sm">
        Initialising map…
      </div>
    );
  }

  return (
    <div className="relative">
      {roadsLoading && (
        <div className="absolute top-2 right-2 z-[1000] bg-white px-3 py-1 rounded-full shadow text-xs text-blue-700 font-semibold flex items-center gap-1.5">
          <span className="w-3 h-3 border-2 border-blue-600 border-t-transparent rounded-full animate-spin inline-block" />
          Loading road network…
        </div>
      )}

      <MapContainer
        center={[latitude, longitude]}
        zoom={15}
        style={{ height: '420px', width: '100%', borderRadius: '0.75rem' }}
      >
        <TileLayer
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        />

        {/* 500m patrol zone boundary */}
        <Circle
          center={[latitude, longitude]}
          radius={500}
          color="blue"
          fillColor="blue"
          fillOpacity={0.12}
          weight={2}
        />

        {/* Officer assignment marker */}
        <Marker position={[latitude, longitude]}>
          <Popup>
            <div className="text-xs font-semibold">
              {locationLabel || 'Your assigned patrol zone'}
            </div>
          </Popup>
        </Marker>

        {/* Road network from Overpass API — highlighted in red */}
        {roadNetworks.map((road, i) => (
          <Polyline key={`road-${i}`} positions={road} color="red" weight={4} opacity={0.85} />
        ))}
      </MapContainer>
    </div>
  );
}
