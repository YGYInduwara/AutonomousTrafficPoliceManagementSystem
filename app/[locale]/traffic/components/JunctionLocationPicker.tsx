"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin } from "lucide-react";

interface JunctionLocationPickerProps {
  lat: number;
  lng: number;
  onSelect: (location: { lat: number; lng: number; address?: string }) => void;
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

async function reverseGeocode(lat: number, lng: number): Promise<string | undefined> {
  try {
    const response = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`,
      {
        headers: {
          Accept: "application/json",
        },
      }
    );

    if (!response.ok) return undefined;
    const data = await response.json();
    return data?.display_name;
  } catch {
    return undefined;
  }
}

export function JunctionLocationPicker({ lat, lng, onSelect }: JunctionLocationPickerProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const onSelectRef = useRef(onSelect);
  const [ready, setReady] = useState(false);
  const [resolving, setResolving] = useState(false);

  useEffect(() => {
    onSelectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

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

      const map = L.map(mapContainerRef.current, {
        center: [lat, lng],
        zoom: 14,
        zoomControl: true,
      });

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
        maxZoom: 19,
      }).addTo(map);

      const marker = L.marker([lat, lng], { draggable: true }).addTo(map);
      markerRef.current = marker;

      const updateLocation = async (nextLat: number, nextLng: number) => {
        setResolving(true);
        const address = await reverseGeocode(nextLat, nextLng);
        onSelectRef.current({ lat: nextLat, lng: nextLng, address });
        setResolving(false);
      };

      map.on("click", async (event: any) => {
        const { lat: nextLat, lng: nextLng } = event.latlng;
        marker.setLatLng([nextLat, nextLng]);
        await updateLocation(nextLat, nextLng);
      });

      marker.on("dragend", async () => {
        const position = marker.getLatLng();
        await updateLocation(position.lat, position.lng);
      });

      mapRef.current = map;
      setReady(true);

      setTimeout(() => {
        if (mapRef.current) {
          mapRef.current.invalidateSize();
        }
      }, 200);
    };

    init();

    return () => {
      disposed = true;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
      markerRef.current = null;
      setReady(false);
    };
  }, []);

  useEffect(() => {
    if (!ready || !mapRef.current || !markerRef.current) return;
    markerRef.current.setLatLng([lat, lng]);
    mapRef.current.flyTo([lat, lng], Math.max(mapRef.current.getZoom(), 14), {
      duration: 0.4,
    });
  }, [lat, lng, ready]);

  return (
    <div className="rounded-xl border border-[#1e3a5f] bg-[#0b1b30] overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#1e3a5f] bg-[#10233d]">
        <div className="flex items-center gap-2 text-[#f0f4f8] text-sm font-semibold">
          <MapPin className="w-4 h-4 text-cyan-300" />
          Select Location On Map
        </div>
        <div className="text-xs text-[#94a3b8]">
          {resolving ? "Resolving address..." : "Click map or drag marker"}
        </div>
      </div>
      <div ref={mapContainerRef} style={{ height: "320px", width: "100%" }} />
    </div>
  );
}
