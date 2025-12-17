'use client';

import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';

interface LocationMapProps {
  latitude?: string;
  longitude?: string;
  location?: string;
}

export default function LocationMap({ latitude, longitude, location }: LocationMapProps) {
  const [mounted, setMounted] = useState(false);
  const mapRef = useRef<L.Map | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Default location (Colombo, Sri Lanka)
  const defaultLat = latitude ? parseFloat(latitude) : 6.9271;
  const defaultLng = longitude ? parseFloat(longitude) : 80.7789;

  // Only mount on client
  useEffect(() => {
    setMounted(true);
  }, []);

  // Initialize/Update map
  useEffect(() => {
    if (!mounted || !containerRef.current) return;

    const timer = setTimeout(() => {
      try {
        // Remove existing map if it exists
        if (mapRef.current) {
          mapRef.current.off();
          mapRef.current.remove();
          mapRef.current = null;
        }

        // Clear container
        if (containerRef.current) {
          containerRef.current.innerHTML = '';
        }

        // Create new map
        const map = L.map(containerRef.current as HTMLDivElement).setView([defaultLat, defaultLng], 15);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          maxZoom: 19,
        }).addTo(map);

        // Add marker if coordinates are available
        if (latitude && longitude) {
          const customIcon = L.icon({
            iconUrl: 'data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="%231e40af" width="32" height="32"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm3.5-9c.83 0 1.5-.67 1.5-1.5S16.33 8 15.5 8 14 8.67 14 9.5s.67 1.5 1.5 1.5zm-7 0c.83 0 1.5-.67 1.5-1.5S9.33 8 8.5 8 7 8.67 7 9.5 7.67 11 8.5 11zm3.5 6.5c2.33 0 4.31-1.46 5.11-3.5H6.89c.8 2.04 2.78 3.5 5.11 3.5z"/></svg>',
            iconSize: [32, 32],
            iconAnchor: [16, 32],
            popupAnchor: [0, -32],
          });

          const marker = L.marker([defaultLat, defaultLng], { icon: customIcon }).addTo(map);

          let popupContent = '<div class="text-sm"><div class="font-semibold text-blue-950 mb-1">📍 Violation Location</div>';
          if (location) {
            popupContent += `<p class="text-blue-800/80 mb-1">${location}</p>`;
          }
          popupContent += `<p class="text-xs text-blue-800/60">${defaultLat.toFixed(6)}, ${defaultLng.toFixed(6)}</p></div>`;

          marker.bindPopup(popupContent);
        }

        mapRef.current = map;
      } catch (error) {
        console.error('Error initializing map:', error);
      }
    }, 50);

    return () => clearTimeout(timer);
  }, [mounted, latitude, longitude, location, defaultLat, defaultLng]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (mapRef.current) {
        try {
          mapRef.current.off();
          mapRef.current.remove();
        } catch (error) {
          console.error('Error cleaning up map:', error);
        }
        mapRef.current = null;
      }
    };
  }, []);

  if (!mounted) {
    return (
      <div className="bg-blue-50 rounded-xl h-96 flex items-center justify-center">
        <div className="text-center text-blue-800/60">
          <div className="animate-spin inline-block mb-2">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
          </div>
          <p className="text-sm font-medium">Loading map...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-xl overflow-hidden shadow-sm border-2 border-blue-200 h-96">
      <div ref={containerRef} className="w-full h-full"></div>
    </div>
  );
}
