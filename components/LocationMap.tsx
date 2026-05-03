'use client';

import { useEffect, useState, useMemo } from 'react';
// Removed top-level Leaflet import to fix SSR issues

interface LocationMarker {
    id: string;
    lat: number;
    lng: number;
    title: string;
    type: 'checkpoint' | 'patrol' | 'speed-trap' | 'incident';
    color?: string;
    radius?: number;
    onClick?: () => void;
}

interface LocationMapProps {
    markers: LocationMarker[];
    selectedMarker?: LocationMarker | null;
    heatmapMode?: boolean;
    onMarkerClick?: (marker: LocationMarker) => void;
    zoom?: number;
    center?: [number, number];
}

// Dynamically import components only on client
let MapContainerComponent: any = null;
let TileLayerComponent: any = null;
let MarkerComponent: any = null;
let PopupComponent: any = null;
let CircleComponent: any = null;
let LeafletL: any = null;

const initializeComponents = async () => {
    if (MapContainerComponent) return;
    
    try {
        const reactLeaflet = await import('react-leaflet');
        const L = await import('leaflet');
        MapContainerComponent = reactLeaflet.MapContainer;
        TileLayerComponent = reactLeaflet.TileLayer;
        MarkerComponent = reactLeaflet.Marker;
        PopupComponent = reactLeaflet.Popup;
        CircleComponent = reactLeaflet.Circle;
        LeafletL = L.default || L;
    } catch (error) {
        console.error('Failed to load Leaflet components:', error);
    }
};

// Map content component
function MapContent({
     markers = [],
     heatmapMode,
     onMarkerClick,
     TileLayer,
     Marker,
     Popup,
     Circle,
 }: {
     markers?: LocationMarker[];
     heatmapMode?: boolean;
     onMarkerClick?: (marker: LocationMarker) => void;
     TileLayer: any;
     Marker: any;
     Popup: any;
     Circle: any;
     L: any;
 }) {
     // Early return if components not ready
     if (!TileLayer || !Marker || !markers || !L) return null;

     const displayMarkers = useMemo(
         () => (heatmapMode ? markers.filter((m) => m.type === 'incident' || m.radius) : markers),
         [markers, heatmapMode]
     );

     const heatmapCircles = useMemo(() => markers.filter((m) => m.radius), [markers]);

     // Create custom icon with placeholder image
     const customIcon = useMemo(() => {
         return L.icon({
             iconUrl: '/placeholder.png',
             iconSize: [32, 32],
             iconAnchor: [16, 32],
             popupAnchor: [0, -32],
         });
     }, []);

     return (
         <>
             <TileLayer
                 url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                 attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
             />

             {heatmapMode &&
                 heatmapCircles.map((marker) => (
                     <Circle
                         key={`circle-${marker.id}`}
                         center={[marker.lat, marker.lng]}
                         radius={marker.radius || 500}
                         pathOptions={{
                             color: marker.color || '#ef4444',
                             weight: 2,
                             opacity: 0.6,
                             fillOpacity: 0.3,
                             fillColor: marker.color || '#ef4444',
                         }}
                     />
                 ))}

             {displayMarkers.map((marker) => (
                 <Marker
                     key={marker.id}
                     position={[marker.lat, marker.lng]}
                     icon={customIcon}
                     eventHandlers={{
                         click: () => {
                             // Call both the marker's onClick and the component's onMarkerClick
                             if (marker.onClick) {
                                 marker.onClick();
                             }
                             if (onMarkerClick) {
                                 onMarkerClick(marker);
                             }
                         },
                     }}
                 >
                     <Popup>
                         <div className="text-sm">
                             <strong>{marker.title}</strong>
                             <p className="text-gray-600 text-xs mt-1">
                                 {marker.type === 'checkpoint' && '🚧 Checkpoint'}
                                 {marker.type === 'patrol' && '🚔 Patrol Point'}
                                 {marker.type === 'speed-trap' && '📸 Speed Trap'}
                                 {marker.type === 'incident' && '🚨 Incident'}
                             </p>
                             <p className="text-gray-600 text-xs mt-1">
                                 {marker.lat.toFixed(4)}, {marker.lng.toFixed(4)}
                             </p>
                         </div>
                     </Popup>
                 </Marker>
             ))}
         </>
     );
 }

export default function LocationMap({
    markers,
    selectedMarker,
    heatmapMode = false,
    onMarkerClick,
    zoom = 12,
    center = [6.9271, 79.8612],
}: LocationMapProps) {
    const [isClient, setIsClient] = useState(false);
    const [mapReady, setMapReady] = useState(false);
    const [components, setComponents] = useState<{
        MapContainer: any;
        TileLayer: any;
        Marker: any;
        Popup: any;
        Circle: any;
        L: any;
    }>({
        MapContainer: null,
        TileLayer: null,
        Marker: null,
        Popup: null,
        Circle: null,
        L: null,
    });

    // Initialize on client
    useEffect(() => {
        setIsClient(true);
    }, []);

    // Load components once
    useEffect(() => {
        if (!isClient) return;

        const loadComponents = async () => {
            await initializeComponents();
            
            if (MapContainerComponent) {
                setComponents({
                    MapContainer: MapContainerComponent,
                    TileLayer: TileLayerComponent,
                    Marker: MarkerComponent,
                    Popup: PopupComponent,
                    Circle: CircleComponent,
                    L: LeafletL,
                });
                setMapReady(true);
            }
        };

        loadComponents();
    }, [isClient]);

    if (!isClient || !mapReady || !components) {
        return (
            <div className="w-full h-full bg-gradient-to-br from-blue-100 to-blue-200 flex items-center justify-center rounded-lg">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-950 mx-auto mb-2"></div>
                    <p className="text-blue-950 text-sm">Loading map...</p>
                </div>
            </div>
        );
    }

    const { MapContainer, TileLayer, Marker, Popup, Circle, L } = components;

    // Double check all components are loaded
    if (!MapContainer || !TileLayer || !Marker || !Popup || !Circle) {
        return (
            <div className="w-full h-full bg-gradient-to-br from-blue-100 to-blue-200 flex items-center justify-center rounded-lg">
                <div className="text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-950 mx-auto mb-2"></div>
                    <p className="text-blue-950 text-sm">Loading map...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full h-full">
            <MapContainer
                center={[center[0], center[1]]}
                zoom={zoom}
                style={{ width: '100%', height: '100%', borderRadius: '0.5rem' }}
                className="map-container"
            >
                <MapContent
                    markers={markers || []}
                    heatmapMode={heatmapMode}
                    onMarkerClick={onMarkerClick}
                    TileLayer={TileLayer}
                    Marker={Marker}
                    Popup={Popup}
                    Circle={Circle}
                    L={L}
                />
            </MapContainer>
        </div>
    );
}
