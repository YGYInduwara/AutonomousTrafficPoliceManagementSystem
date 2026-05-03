"use client";

import { useState, useEffect, useRef, useCallback, use } from "react";
import { LoadingSpinner } from "../../components/LoadingSpinner";
import { StatsCard } from "../../components/StatsCard";
import { JunctionVisualizer } from "../../components/JunctionVisualizer";
import { TrafficLightVisualizer } from "../../components/TrafficLightVisualizer";
import { AlertBanner } from "../../components/AlertBanner";
import { 
  ArrowLeft, MapPin, Camera, Lightbulb, Link2, Save, Plus, Trash2, 
  Edit2, X, RefreshCw, Settings, Eye, Activity, Navigation
} from "lucide-react";
import { useRouter } from "next/navigation";

interface Props {
  params: Promise<{ id: string; locale: string }>;
}

interface CameraData {
  cameraId: string;
  direction: "NORTH" | "SOUTH" | "EAST" | "WEST";
  type: "ESP32-CAM" | "LAPTOP" | "IP_CAMERA";
  ip: string;
  streamUrl: string;
  isActive: boolean;
}

interface TrafficLightData {
  direction: "NORTH" | "SOUTH" | "EAST" | "WEST";
  currentPhase: "RED" | "YELLOW" | "GREEN";
  allowedMovements: ("LEFT" | "STRAIGHT" | "RIGHT")[];
  remainingTime: number;
  isActive: boolean;
}

interface ConnectionData {
  junctionId: string;
  direction: "NORTH" | "SOUTH" | "EAST" | "WEST";
  distance: number;
  estimatedTravelTime: number;
}

export default function JunctionDetailPage({ params }: Props) {
  const { id, locale } = use(params);
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const [junctionId, setJunctionId] = useState<string | null>(null);
  const [junction, setJunction] = useState<any>(null);
  const [allJunctions, setAllJunctions] = useState<any[]>([]);
  const [vehicleCounts, setVehicleCounts] = useState<any>(null);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Tab state
  const [activeTab, setActiveTab] = useState<"overview" | "location" | "connections" | "cameras" | "lights">("overview");

  // Edit states
  const [editingLocation, setEditingLocation] = useState(false);
  const [locationForm, setLocationForm] = useState({ lat: 0, lng: 0, address: "" });

  // Camera modal
  const [showCameraModal, setShowCameraModal] = useState(false);
  const [editingCamera, setEditingCamera] = useState<CameraData | null>(null);
  const [cameraForm, setCameraForm] = useState<CameraData>({
    cameraId: "",
    direction: "NORTH",
    type: "IP_CAMERA",
    ip: "",
    streamUrl: "",
    isActive: true
  });

  // Connection modal
  const [showConnectionModal, setShowConnectionModal] = useState(false);
  const [connectionForm, setConnectionForm] = useState<ConnectionData>({
    junctionId: "",
    direction: "NORTH",
    distance: 0,
    estimatedTravelTime: 0
  });

  // Traffic light state
  const [trafficLights, setTrafficLights] = useState<TrafficLightData[]>([]);

  useEffect(() => {
    setJunctionId(id);
  }, [id]);

  useEffect(() => {
    if (!junctionId) return;

    const fetchData = async () => {
      setLoading(true);
      try {
        const [jRes, allJRes, vRes, aRes] = await Promise.all([
          fetch(`/api/traffic/junctions/${junctionId}`),
          fetch(`/api/traffic/junctions`),
          fetch(`/api/traffic/vehicle-count?junctionId=${junctionId}&limit=100`),
          fetch(`/api/traffic/alerts?junctionId=${junctionId}`),
        ]);

        if (jRes.ok) {
          const data = await jRes.json();
          const jData = data.data;
          setJunction(jData);
          setLocationForm({
            lat: jData.location?.lat || 0,
            lng: jData.location?.lng || 0,
            address: jData.location?.address || ""
          });
          setTrafficLights(jData.trafficLights || [
            { direction: "NORTH", currentPhase: "RED", allowedMovements: ["STRAIGHT", "LEFT", "RIGHT"], remainingTime: 0, isActive: true },
            { direction: "SOUTH", currentPhase: "RED", allowedMovements: ["STRAIGHT", "LEFT", "RIGHT"], remainingTime: 0, isActive: true },
            { direction: "EAST", currentPhase: "RED", allowedMovements: ["STRAIGHT", "LEFT", "RIGHT"], remainingTime: 0, isActive: true },
            { direction: "WEST", currentPhase: "RED", allowedMovements: ["STRAIGHT", "LEFT", "RIGHT"], remainingTime: 0, isActive: true },
          ]);
        }
        if (allJRes.ok) {
          const data = await allJRes.json();
          setAllJunctions((data.data || []).filter((j: any) => j.junctionId !== junctionId));
        }
        if (vRes.ok) {
          const data = await vRes.json();
          setVehicleCounts(data.data);
        }
        if (aRes.ok) {
          const data = await aRes.json();
          setAlerts(Array.isArray(data.data) ? data.data : []);
        }
      } catch (error) {
        console.error("Failed to fetch junction data", error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [junctionId]);

  // Draw connection map
  const drawConnectionMap = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !junction) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = canvas.width;
    const height = canvas.height;
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) / 3;

    // Clear
    ctx.clearRect(0, 0, width, height);

    // Background
    ctx.fillStyle = "#0a1628";
    ctx.fillRect(0, 0, width, height);

    // Draw grid
    ctx.strokeStyle = "#1e3a5f";
    ctx.lineWidth = 0.5;
    for (let i = 0; i < width; i += 40) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, height);
      ctx.stroke();
    }
    for (let i = 0; i < height; i += 40) {
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(width, i);
      ctx.stroke();
    }

    // Direction positions
    const directionPositions: Record<string, { x: number; y: number; angle: number }> = {
      NORTH: { x: centerX, y: centerY - radius, angle: -90 },
      SOUTH: { x: centerX, y: centerY + radius, angle: 90 },
      EAST: { x: centerX + radius, y: centerY, angle: 0 },
      WEST: { x: centerX - radius, y: centerY, angle: 180 },
    };

    // Draw connections (edges)
    const connections = junction.connectedJunctions || [];
    connections.forEach((conn: ConnectionData) => {
      const dirPos = directionPositions[conn.direction];
      if (!dirPos) return;

      // Calculate end point (further out)
      const endX = centerX + (dirPos.x - centerX) * 1.6;
      const endY = centerY + (dirPos.y - centerY) * 1.6;

      // Draw connection line with gradient
      const gradient = ctx.createLinearGradient(centerX, centerY, endX, endY);
      gradient.addColorStop(0, "#0ea5e9");
      gradient.addColorStop(1, "#22c55e");

      ctx.beginPath();
      ctx.moveTo(centerX, centerY);
      ctx.lineTo(endX, endY);
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 3;
      ctx.stroke();

      // Draw arrow at end
      const arrowSize = 10;
      const angle = Math.atan2(endY - centerY, endX - centerX);
      ctx.beginPath();
      ctx.moveTo(endX, endY);
      ctx.lineTo(
        endX - arrowSize * Math.cos(angle - Math.PI / 6),
        endY - arrowSize * Math.sin(angle - Math.PI / 6)
      );
      ctx.lineTo(
        endX - arrowSize * Math.cos(angle + Math.PI / 6),
        endY - arrowSize * Math.sin(angle + Math.PI / 6)
      );
      ctx.closePath();
      ctx.fillStyle = "#22c55e";
      ctx.fill();

      // Draw connected junction circle
      ctx.beginPath();
      ctx.arc(endX, endY, 20, 0, 2 * Math.PI);
      ctx.fillStyle = "#1a3a5c";
      ctx.fill();
      ctx.strokeStyle = "#22c55e";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Draw junction ID
      ctx.fillStyle = "#f0f4f8";
      ctx.font = "bold 10px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(conn.junctionId, endX, endY);

      // Draw distance label
      const midX = (centerX + endX) / 2;
      const midY = (centerY + endY) / 2;
      ctx.fillStyle = "#0f2847";
      ctx.fillRect(midX - 25, midY - 10, 50, 20);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "10px Arial";
      ctx.fillText(`${conn.distance}m`, midX, midY);
    });

    // Draw center junction
    ctx.beginPath();
    ctx.arc(centerX, centerY, 35, 0, 2 * Math.PI);
    ctx.fillStyle = "#0ea5e9";
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Draw junction ID in center
    ctx.fillStyle = "#fff";
    ctx.font = "bold 12px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(junction.junctionId, centerX, centerY);

    // Draw direction indicators
    Object.entries(directionPositions).forEach(([dir, pos]) => {
      // Direction circle
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 15, 0, 2 * Math.PI);
      ctx.fillStyle = "#1a3a5c";
      ctx.fill();
      ctx.strokeStyle = "#0ea5e9";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Direction letter
      ctx.fillStyle = "#0ea5e9";
      ctx.font = "bold 12px Arial";
      ctx.fillText(dir[0], pos.x, pos.y);
    });

  }, [junction]);

  useEffect(() => {
    if (activeTab === "connections") {
      drawConnectionMap();
    }
  }, [activeTab, junction, drawConnectionMap]);

  // Save location
  const handleSaveLocation = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/traffic/junctions/${junctionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ location: locationForm })
      });
      if (res.ok) {
        const data = await res.json();
        setJunction(data.data);
        setEditingLocation(false);
      }
    } catch (err) {
      console.error("Failed to save location:", err);
    } finally {
      setSaving(false);
    }
  };

  // Add/Edit camera
  const handleSaveCamera = async () => {
    if (!cameraForm.cameraId || !cameraForm.ip) {
      alert("Camera ID and IP are required");
      return;
    }

    setSaving(true);
    try {
      const cameras = [...(junction.cameras || [])];
      
      if (editingCamera) {
        // Update existing
        const idx = cameras.findIndex(c => c.cameraId === editingCamera.cameraId);
        if (idx >= 0) cameras[idx] = cameraForm;
      } else {
        // Add new
        cameras.push(cameraForm);
      }

      const res = await fetch(`/api/traffic/junctions/${junctionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cameras })
      });

      if (res.ok) {
        const data = await res.json();
        setJunction(data.data);
        setShowCameraModal(false);
        setEditingCamera(null);
        setCameraForm({
          cameraId: "",
          direction: "NORTH",
          type: "IP_CAMERA",
          ip: "",
          streamUrl: "",
          isActive: true
        });
      }
    } catch (err) {
      console.error("Failed to save camera:", err);
    } finally {
      setSaving(false);
    }
  };

  // Delete camera
  const handleDeleteCamera = async (cameraId: string) => {
    if (!confirm("Delete this camera?")) return;

    setSaving(true);
    try {
      const cameras = (junction.cameras || []).filter((c: any) => c.cameraId !== cameraId);
      
      const res = await fetch(`/api/traffic/junctions/${junctionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cameras })
      });

      if (res.ok) {
        const data = await res.json();
        setJunction(data.data);
      }
    } catch (err) {
      console.error("Failed to delete camera:", err);
    } finally {
      setSaving(false);
    }
  };

  // Add connection
  const handleSaveConnection = async () => {
    if (!connectionForm.junctionId) {
      alert("Select a junction to connect");
      return;
    }

    setSaving(true);
    try {
      const connections = [...(junction.connectedJunctions || [])];
      
      // Check if connection already exists
      const exists = connections.find(c => c.junctionId === connectionForm.junctionId);
      if (exists) {
        alert("Connection to this junction already exists");
        setSaving(false);
        return;
      }

      connections.push(connectionForm);

      const res = await fetch(`/api/traffic/junctions/${junctionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectedJunctions: connections })
      });

      if (res.ok) {
        const data = await res.json();
        setJunction(data.data);
        setShowConnectionModal(false);
        setConnectionForm({
          junctionId: "",
          direction: "NORTH",
          distance: 0,
          estimatedTravelTime: 0
        });
      }
    } catch (err) {
      console.error("Failed to save connection:", err);
    } finally {
      setSaving(false);
    }
  };

  // Delete connection
  const handleDeleteConnection = async (targetJunctionId: string) => {
    if (!confirm("Remove this connection?")) return;

    setSaving(true);
    try {
      const connections = (junction.connectedJunctions || []).filter(
        (c: any) => c.junctionId !== targetJunctionId
      );
      
      const res = await fetch(`/api/traffic/junctions/${junctionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ connectedJunctions: connections })
      });

      if (res.ok) {
        const data = await res.json();
        setJunction(data.data);
      }
    } catch (err) {
      console.error("Failed to delete connection:", err);
    } finally {
      setSaving(false);
    }
  };

  // Update traffic light
  const handleUpdateTrafficLight = async (direction: string, updates: Partial<TrafficLightData>) => {
    const newLights = trafficLights.map(light => 
      light.direction === direction ? { ...light, ...updates } : light
    );
    setTrafficLights(newLights);

    try {
      await fetch(`/api/traffic/junctions/${junctionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trafficLights: newLights })
      });
    } catch (err) {
      console.error("Failed to update traffic light:", err);
    }
  };

  // Cycle traffic light phase
  const cyclePhase = (currentPhase: string): "RED" | "YELLOW" | "GREEN" => {
    switch (currentPhase) {
      case "RED": return "GREEN";
      case "GREEN": return "YELLOW";
      case "YELLOW": return "RED";
      default: return "RED";
    }
  };

  if (loading) return <LoadingSpinner text="Loading junction details..." />;
  if (!junction) return <div className="text-[#f0f4f8]">Junction not found</div>;

  const data = junction;
  const counts = Array.isArray(vehicleCounts) ? vehicleCounts : [];
  const totalVehicles = counts.reduce((sum: number, c: any) => sum + (c.count || 0), 0);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button
            onClick={() => router.push(`/${locale}/traffic/junctions`)}
            className="p-2 hover:bg-[#1a3a5c] rounded-lg transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-[#94a3b8]" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-[#f0f4f8]">{data.name}</h1>
            <p className="text-[#0ea5e9] font-mono text-sm">{data.junctionId}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className={`px-3 py-1 rounded-full text-sm font-medium ${
            data.status === "ACTIVE" 
              ? "bg-green-500/20 text-green-400" 
              : "bg-red-500/20 text-red-400"
          }`}>
            {data.status}
          </span>
          <span className="px-3 py-1 bg-[#1a3a5c] rounded-full text-sm text-[#94a3b8]">
            {data.mode}
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-[#1e3a5f] pb-2">
        {[
          { key: "overview", label: "Overview", icon: Eye },
          { key: "location", label: "Location", icon: MapPin },
          { key: "connections", label: "Connections", icon: Link2 },
          { key: "cameras", label: "Cameras", icon: Camera },
          { key: "lights", label: "Traffic Lights", icon: Lightbulb },
        ].map(tab => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={`flex items-center gap-2 px-4 py-2 rounded-t-lg font-medium transition-colors ${
              activeTab === tab.key
                ? "bg-[#0ea5e9] text-white"
                : "bg-[#1a3a5c] text-[#94a3b8] hover:bg-[#1e3a5c]"
            }`}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          {/* Stats */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <StatsCard icon={<span>🚗</span>} title="Total Vehicles" value={totalVehicles} />
            <StatsCard icon={<span>📹</span>} title="Cameras" value={data.cameras?.length || 0} />
            <StatsCard icon={<span>🔗</span>} title="Connections" value={data.connectedJunctions?.length || 0} />
            <StatsCard icon={<span>💡</span>} title="Traffic Lights" value={trafficLights.length} />
          </div>

          {/* Visualization */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
              <h2 className="text-[#f0f4f8] font-bold mb-4">Junction Layout</h2>
              <div className="flex justify-center">
                <JunctionVisualizer
                  junction={data}
                  vehicleCounts={{
                    NORTH: counts.filter((c: any) => c.direction === "NORTH").reduce((s: number, c: any) => s + c.count, 0),
                    SOUTH: counts.filter((c: any) => c.direction === "SOUTH").reduce((s: number, c: any) => s + c.count, 0),
                    EAST: counts.filter((c: any) => c.direction === "EAST").reduce((s: number, c: any) => s + c.count, 0),
                    WEST: counts.filter((c: any) => c.direction === "WEST").reduce((s: number, c: any) => s + c.count, 0),
                  }}
                  size="lg"
                />
              </div>
            </div>

            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
              <h2 className="text-[#f0f4f8] font-bold mb-4">Traffic Lights</h2>
              <div className="grid grid-cols-2 gap-4">
                {trafficLights.map((light) => (
                  <div key={light.direction} className="flex flex-col items-center gap-2">
                    <p className="text-[#94a3b8] text-sm">{light.direction}</p>
                    <TrafficLightVisualizer
                      direction={light.direction}
                      currentPhase={light.currentPhase}
                      remainingTime={light.remainingTime}
                      allowedMovements={light.allowedMovements}
                      size="sm"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "location" && (
        <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-[#f0f4f8] font-bold text-lg">Junction Location</h2>
            {!editingLocation && (
              <button
                onClick={() => setEditingLocation(true)}
                className="flex items-center gap-2 px-4 py-2 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded-lg text-sm font-medium"
              >
                <Edit2 className="w-4 h-4" />
                Edit Location
              </button>
            )}
          </div>

          {editingLocation ? (
            <div className="space-y-4 max-w-xl">
              <div>
                <label className="block text-sm text-[#94a3b8] mb-2">Address</label>
                <input
                  type="text"
                  value={locationForm.address}
                  onChange={(e) => setLocationForm(prev => ({ ...prev, address: e.target.value }))}
                  className="w-full px-4 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-[#94a3b8] mb-2">Latitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    value={locationForm.lat}
                    onChange={(e) => setLocationForm(prev => ({ ...prev, lat: parseFloat(e.target.value) || 0 }))}
                    className="w-full px-4 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  />
                </div>
                <div>
                  <label className="block text-sm text-[#94a3b8] mb-2">Longitude</label>
                  <input
                    type="number"
                    step="0.000001"
                    value={locationForm.lng}
                    onChange={(e) => setLocationForm(prev => ({ ...prev, lng: parseFloat(e.target.value) || 0 }))}
                    className="w-full px-4 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  />
                </div>
              </div>
              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => setEditingLocation(false)}
                  className="px-4 py-2 bg-[#1a3a5c] hover:bg-[#1e3a5c] text-[#f0f4f8] rounded-lg"
                >
                  Cancel
                </button>
                <button
                  onClick={handleSaveLocation}
                  disabled={saving}
                  className="flex items-center gap-2 px-4 py-2 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded-lg disabled:opacity-50"
                >
                  <Save className="w-4 h-4" />
                  {saving ? "Saving..." : "Save Location"}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#0ea5e9] mt-0.5" />
                <div>
                  <p className="text-[#f0f4f8]">{data.location?.address || "No address set"}</p>
                  <p className="text-[#64748b] text-sm font-mono mt-1">
                    {data.location?.lat?.toFixed(6)}, {data.location?.lng?.toFixed(6)}
                  </p>
                </div>
              </div>
              {/* Simple Map Preview */}
              <div className="mt-4 h-64 bg-[#1a3a5c] rounded-lg flex items-center justify-center">
                <div className="text-center">
                  <Navigation className="w-12 h-12 text-[#0ea5e9] mx-auto mb-2" />
                  <p className="text-[#94a3b8] text-sm">Coordinates: {data.location?.lat?.toFixed(4)}, {data.location?.lng?.toFixed(4)}</p>
                  <a
                    href={`https://www.google.com/maps?q=${data.location?.lat},${data.location?.lng}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[#0ea5e9] text-sm hover:underline mt-2 inline-block"
                  >
                    Open in Google Maps →
                  </a>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === "connections" && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-[#f0f4f8] font-bold text-lg">Junction Connections</h2>
            <button
              onClick={() => setShowConnectionModal(true)}
              className="flex items-center gap-2 px-4 py-2 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded-lg text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              Add Connection
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Connection Map Visualization */}
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4">
              <h3 className="text-[#94a3b8] text-sm mb-3">Connection Map</h3>
              <canvas
                ref={canvasRef}
                width={400}
                height={400}
                className="w-full rounded-lg"
              />
            </div>

            {/* Connection List */}
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4">
              <h3 className="text-[#94a3b8] text-sm mb-3">Connected Junctions ({data.connectedJunctions?.length || 0})</h3>
              <div className="space-y-3">
                {(data.connectedJunctions || []).length === 0 ? (
                  <p className="text-[#64748b] text-sm py-8 text-center">No connections yet</p>
                ) : (
                  (data.connectedJunctions || []).map((conn: ConnectionData) => {
                    const targetJunction = allJunctions.find(j => j.junctionId === conn.junctionId);
                    return (
                      <div
                        key={conn.junctionId}
                        className="flex items-center justify-between p-3 bg-[#1a3a5c] rounded-lg"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 bg-[#0ea5e9]/20 rounded-full flex items-center justify-center">
                            <Link2 className="w-5 h-5 text-[#0ea5e9]" />
                          </div>
                          <div>
                            <p className="text-[#f0f4f8] font-medium">
                              {targetJunction?.name || conn.junctionId}
                            </p>
                            <p className="text-[#64748b] text-xs">
                              {conn.direction} • {conn.distance}m • ~{conn.estimatedTravelTime}s
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => handleDeleteConnection(conn.junctionId)}
                          className="p-2 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "cameras" && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-[#f0f4f8] font-bold text-lg">Cameras ({data.cameras?.length || 0})</h2>
            <button
              onClick={() => {
                setEditingCamera(null);
                setCameraForm({
                  cameraId: `CAM-${Date.now()}`,
                  direction: "NORTH",
                  type: "IP_CAMERA",
                  ip: "",
                  streamUrl: "",
                  isActive: true
                });
                setShowCameraModal(true);
              }}
              className="flex items-center gap-2 px-4 py-2 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded-lg text-sm font-medium"
            >
              <Plus className="w-4 h-4" />
              Add Camera
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(data.cameras || []).length === 0 ? (
              <div className="col-span-2 bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-12 text-center">
                <Camera className="w-12 h-12 text-[#1e3a5f] mx-auto mb-3" />
                <p className="text-[#94a3b8]">No cameras configured</p>
                <p className="text-[#64748b] text-sm mt-1">Add cameras to enable vehicle detection</p>
              </div>
            ) : (
              (data.cameras || []).map((cam: CameraData) => (
                <div
                  key={cam.cameraId}
                  className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4"
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                        cam.isActive ? "bg-green-500/20" : "bg-red-500/20"
                      }`}>
                        <Camera className={`w-5 h-5 ${cam.isActive ? "text-green-400" : "text-red-400"}`} />
                      </div>
                      <div>
                        <p className="text-[#f0f4f8] font-medium">{cam.cameraId}</p>
                        <p className="text-[#64748b] text-xs">{cam.type}</p>
                      </div>
                    </div>
                    <div className="flex gap-1">
                      <button
                        onClick={() => {
                          setEditingCamera(cam);
                          setCameraForm(cam);
                          setShowCameraModal(true);
                        }}
                        className="p-2 hover:bg-[#1a3a5c] text-[#94a3b8] rounded-lg transition-colors"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteCamera(cam.cameraId)}
                        className="p-2 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-[#94a3b8]">Direction:</span>
                      <span className="text-[#f0f4f8]">{cam.direction}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#94a3b8]">IP:</span>
                      <span className="text-[#f0f4f8] font-mono text-xs">{cam.ip}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[#94a3b8]">Status:</span>
                      <span className={cam.isActive ? "text-green-400" : "text-red-400"}>
                        {cam.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === "lights" && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-[#f0f4f8] font-bold text-lg">Traffic Light Control</h2>
            <p className="text-[#94a3b8] text-sm">Click on a light to change its phase</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {trafficLights.map((light) => (
              <div
                key={light.direction}
                className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6"
              >
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-[#f0f4f8] font-bold">{light.direction}</h3>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={light.isActive}
                      onChange={(e) => handleUpdateTrafficLight(light.direction, { isActive: e.target.checked })}
                      className="w-4 h-4 accent-[#0ea5e9]"
                    />
                    <span className="text-[#94a3b8] text-sm">Active</span>
                  </label>
                </div>

                <div className="flex items-center gap-6">
                  {/* Traffic Light Visual */}
                  <div className="flex flex-col gap-2 p-3 bg-[#0a1628] rounded-lg">
                    {(["RED", "YELLOW", "GREEN"] as const).map((color) => (
                      <button
                        key={color}
                        onClick={() => handleUpdateTrafficLight(light.direction, { currentPhase: color })}
                        className={`w-12 h-12 rounded-full transition-all ${
                          light.currentPhase === color
                            ? color === "RED" ? "bg-red-500 shadow-lg shadow-red-500/50"
                              : color === "YELLOW" ? "bg-yellow-500 shadow-lg shadow-yellow-500/50"
                              : "bg-green-500 shadow-lg shadow-green-500/50"
                            : color === "RED" ? "bg-red-900/30"
                              : color === "YELLOW" ? "bg-yellow-900/30"
                              : "bg-green-900/30"
                        }`}
                      />
                    ))}
                  </div>

                  {/* Controls */}
                  <div className="flex-1 space-y-3">
                    <div>
                      <p className="text-[#94a3b8] text-sm mb-2">Current Phase</p>
                      <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                        light.currentPhase === "RED" ? "bg-red-500/20 text-red-400"
                          : light.currentPhase === "YELLOW" ? "bg-yellow-500/20 text-yellow-400"
                          : "bg-green-500/20 text-green-400"
                      }`}>
                        {light.currentPhase}
                      </span>
                    </div>

                    <div>
                      <p className="text-[#94a3b8] text-sm mb-2">Allowed Movements</p>
                      <div className="flex gap-2">
                        {(["LEFT", "STRAIGHT", "RIGHT"] as const).map((movement) => (
                          <button
                            key={movement}
                            onClick={() => {
                              const current = light.allowedMovements || [];
                              const newMovements = current.includes(movement)
                                ? current.filter(m => m !== movement)
                                : [...current, movement];
                              handleUpdateTrafficLight(light.direction, { allowedMovements: newMovements });
                            }}
                            className={`px-2 py-1 rounded text-xs font-medium transition-colors ${
                              light.allowedMovements?.includes(movement)
                                ? "bg-[#0ea5e9] text-white"
                                : "bg-[#1a3a5c] text-[#94a3b8]"
                            }`}
                          >
                            {movement === "LEFT" ? "↰" : movement === "STRAIGHT" ? "↑" : "↱"} {movement}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      onClick={() => handleUpdateTrafficLight(light.direction, { currentPhase: cyclePhase(light.currentPhase) })}
                      className="flex items-center gap-2 px-3 py-2 bg-[#1a3a5c] hover:bg-[#1e3a5c] text-[#f0f4f8] rounded-lg text-sm"
                    >
                      <RefreshCw className="w-4 h-4" />
                      Cycle Phase
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Camera Modal */}
      {showCameraModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b border-[#1e3a5f]">
              <h2 className="text-lg font-bold text-[#f0f4f8]">
                {editingCamera ? "Edit Camera" : "Add Camera"}
              </h2>
              <button onClick={() => setShowCameraModal(false)} className="p-2 hover:bg-[#1a3a5c] rounded-lg">
                <X className="w-5 h-5 text-[#94a3b8]" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-sm text-[#94a3b8] mb-2">Camera ID</label>
                <input
                  type="text"
                  value={cameraForm.cameraId}
                  onChange={(e) => setCameraForm(prev => ({ ...prev, cameraId: e.target.value }))}
                  className="w-full px-4 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8]"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-[#94a3b8] mb-2">Direction</label>
                  <select
                    value={cameraForm.direction}
                    onChange={(e) => setCameraForm(prev => ({ ...prev, direction: e.target.value as any }))}
                    className="w-full px-4 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8]"
                  >
                    {["NORTH", "SOUTH", "EAST", "WEST"].map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-[#94a3b8] mb-2">Type</label>
                  <select
                    value={cameraForm.type}
                    onChange={(e) => setCameraForm(prev => ({ ...prev, type: e.target.value as any }))}
                    className="w-full px-4 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8]"
                  >
                    <option value="IP_CAMERA">IP Camera</option>
                    <option value="ESP32-CAM">ESP32-CAM</option>
                    <option value="LAPTOP">Laptop Webcam</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm text-[#94a3b8] mb-2">IP Address</label>
                <input
                  type="text"
                  value={cameraForm.ip}
                  onChange={(e) => setCameraForm(prev => ({ ...prev, ip: e.target.value }))}
                  placeholder="192.168.1.100"
                  className="w-full px-4 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8]"
                />
              </div>
              <div>
                <label className="block text-sm text-[#94a3b8] mb-2">Stream URL</label>
                <input
                  type="text"
                  value={cameraForm.streamUrl}
                  onChange={(e) => setCameraForm(prev => ({ ...prev, streamUrl: e.target.value }))}
                  placeholder="http://192.168.1.100:81/stream"
                  className="w-full px-4 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8]"
                />
              </div>
              <label className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={cameraForm.isActive}
                  onChange={(e) => setCameraForm(prev => ({ ...prev, isActive: e.target.checked }))}
                  className="w-4 h-4 accent-[#0ea5e9]"
                />
                <span className="text-[#94a3b8] text-sm">Camera Active</span>
              </label>
            </div>
            <div className="flex gap-3 p-5 border-t border-[#1e3a5f]">
              <button
                onClick={() => setShowCameraModal(false)}
                className="flex-1 px-4 py-2.5 bg-[#1a3a5c] hover:bg-[#1e3a5c] text-[#f0f4f8] rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveCamera}
                disabled={saving}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded-lg disabled:opacity-50"
              >
                <Save className="w-4 h-4" />
                {saving ? "Saving..." : "Save Camera"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Connection Modal */}
      {showConnectionModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-5 border-b border-[#1e3a5f]">
              <h2 className="text-lg font-bold text-[#f0f4f8]">Add Connection</h2>
              <button onClick={() => setShowConnectionModal(false)} className="p-2 hover:bg-[#1a3a5c] rounded-lg">
                <X className="w-5 h-5 text-[#94a3b8]" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div>
                <label className="block text-sm text-[#94a3b8] mb-2">Connect to Junction</label>
                <select
                  value={connectionForm.junctionId}
                  onChange={(e) => setConnectionForm(prev => ({ ...prev, junctionId: e.target.value }))}
                  className="w-full px-4 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8]"
                >
                  <option value="">Select Junction</option>
                  {allJunctions.map(j => (
                    <option key={j.junctionId} value={j.junctionId}>
                      {j.name} ({j.junctionId})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm text-[#94a3b8] mb-2">Direction from this junction</label>
                <select
                  value={connectionForm.direction}
                  onChange={(e) => setConnectionForm(prev => ({ ...prev, direction: e.target.value as any }))}
                  className="w-full px-4 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8]"
                >
                  {["NORTH", "SOUTH", "EAST", "WEST"].map(d => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-[#94a3b8] mb-2">Distance (m)</label>
                  <input
                    type="number"
                    value={connectionForm.distance}
                    onChange={(e) => setConnectionForm(prev => ({ ...prev, distance: parseInt(e.target.value) || 0 }))}
                    className="w-full px-4 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8]"
                  />
                </div>
                <div>
                  <label className="block text-sm text-[#94a3b8] mb-2">Travel Time (s)</label>
                  <input
                    type="number"
                    value={connectionForm.estimatedTravelTime}
                    onChange={(e) => setConnectionForm(prev => ({ ...prev, estimatedTravelTime: parseInt(e.target.value) || 0 }))}
                    className="w-full px-4 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8]"
                  />
                </div>
              </div>
            </div>
            <div className="flex gap-3 p-5 border-t border-[#1e3a5f]">
              <button
                onClick={() => setShowConnectionModal(false)}
                className="flex-1 px-4 py-2.5 bg-[#1a3a5c] hover:bg-[#1e3a5c] text-[#f0f4f8] rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveConnection}
                disabled={saving}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded-lg disabled:opacity-50"
              >
                <Link2 className="w-4 h-4" />
                {saving ? "Saving..." : "Add Connection"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
