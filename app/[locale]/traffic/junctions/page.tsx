"use client";

import { useState, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { LoadingSpinner } from "../components/LoadingSpinner";
import { JunctionCard } from "../components/JunctionCard";
import { JunctionGeoTopologyMap } from "../components/JunctionGeoTopologyMap";
import { JunctionLocationPicker } from "../components/JunctionLocationPicker";
import { useMemo } from "react";
import { 
  Search, Plus, MapPin, Activity, AlertTriangle, X, Save, 
  Edit2, Trash2, Settings, Camera, Compass
} from "lucide-react";

interface JunctionFormData {
  junctionId: string;
  name: string;
  location: {
    lat: number;
    lng: number;
    address: string;
  };
  status: string;
  mode: string;
}

const initialFormData: JunctionFormData = {
  junctionId: "",
  name: "",
  location: {
    lat: 6.9271,
    lng: 79.8612,
    address: ""
  },
  status: "ACTIVE",
  mode: "AUTO"
};

export default function JunctionsPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  
  const [junctions, setJunctions] = useState<any[]>([]);
  const [filtered, setFiltered] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [viewMode, setViewMode] = useState<"grid" | "map">("grid");
  const [realTimeStats, setRealTimeStats] = useState<any>({});
  const [selectedMapJunction, setSelectedMapJunction] = useState<string | null>(null);
  const [selectedMapEdge, setSelectedMapEdge] = useState<string | null>(null);

  // Modal state
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<"add" | "edit">("add");
  const [formData, setFormData] = useState<JunctionFormData>(initialFormData);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showLocationPicker, setShowLocationPicker] = useState(false);

  // Check for action param on load
  useEffect(() => {
    const action = searchParams.get("action");
    const editId = searchParams.get("edit");
    
    if (action === "add") {
      setModalMode("add");
      setFormData(initialFormData);
      setShowModal(true);
    } else if (editId) {
      // Load junction data for editing
      loadJunctionForEdit(editId);
    }
  }, [searchParams]);

  const loadJunctionForEdit = async (junctionId: string) => {
    try {
      const res = await fetch(`/api/traffic/junctions/${junctionId}`);
      if (res.ok) {
        const data = await res.json();
        if (data.success && data.data) {
          setFormData({
            junctionId: data.data.junctionId,
            name: data.data.name,
            location: data.data.location || initialFormData.location,
            status: data.data.status || "ACTIVE",
            mode: data.data.mode || "AUTO"
          });
          setModalMode("edit");
          setShowModal(true);
        }
      }
    } catch (err) {
      console.error("Failed to load junction:", err);
    }
  };

  useEffect(() => {
    const fetchJunctions = async () => {
      try {
        const res = await fetch("/api/traffic/junctions");
        if (res.ok) {
          const data = await res.json();
          setJunctions(data.data || []);
          setFiltered(data.data || []);
        }
      } catch (error) {
        console.error("Failed to fetch junctions:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchJunctions();
  }, []);

  // Real-time stats update
  useEffect(() => {
    if (junctions.length === 0) return;
    
    const interval = setInterval(async () => {
      try {
        const statsPromises = junctions.map(async (junction) => {
          const res = await fetch(`/api/traffic/junctions/${junction.junctionId}/stats`);
          if (res.ok) {
            const data = await res.json();
            return { junctionId: junction.junctionId, ...data };
          }
          return null;
        });

        const stats = await Promise.all(statsPromises);
        const statsMap = stats.reduce((acc, stat) => {
          if (stat) acc[stat.junctionId] = stat;
          return acc;
        }, {});

        setRealTimeStats(statsMap);
      } catch (err) {
        console.error("Failed to fetch real-time stats:", err);
      }
    }, 10000);

    return () => clearInterval(interval);
  }, [junctions]);

  useEffect(() => {
    const results = junctions.filter((j) =>
      j.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      j.junctionId.toLowerCase().includes(searchTerm.toLowerCase())
    );
    setFiltered(results);
  }, [searchTerm, junctions]);

  const mapConnections = useMemo(
    () => filtered.flatMap((junction) =>
      (junction.connectedJunctions || []).map((connection: any) => ({
        fromJunctionId: junction.junctionId,
        fromJunctionName: junction.name,
        toJunctionId: connection.junctionId,
        direction: connection.direction,
        distance: connection.distance,
        estimatedTravelTime: connection.estimatedTravelTime,
      }))
    ),
    [filtered]
  );

  const getStatusColor = (junctionId: string) => {
    const stats = realTimeStats[junctionId];
    if (!stats) return "bg-gray-500";

    if (stats.alerts > 0) return "bg-red-500";
    if (stats.trafficDensity > 80) return "bg-yellow-500";
    return "bg-green-500";
  };

  const getStatusText = (junctionId: string) => {
    const stats = realTimeStats[junctionId];
    if (!stats) return "Unknown";

    if (stats.alerts > 0) return "Alert";
    if (stats.trafficDensity > 80) return "Heavy Traffic";
    return "Normal";
  };

  const closeModal = () => {
    setShowModal(false);
    setError(null);
    setShowLocationPicker(false);
    setFormData(initialFormData);
    // Remove query params
    router.push("/traffic/junctions");
  };

  const handleInputChange = (field: string, value: any) => {
    if (field.startsWith("location.")) {
      const locField = field.split(".")[1];
      setFormData(prev => ({
        ...prev,
        location: { ...prev.location, [locField]: value }
      }));
    } else {
      setFormData(prev => ({ ...prev, [field]: value }));
    }
  };

  const generateJunctionId = () => {
    const nextNum = junctions.length + 1;
    return `J${String(nextNum).padStart(3, "0")}`;
  };

  const handleSave = async () => {
    setError(null);
    
    // Validation
    if (!formData.name.trim()) {
      setError("Junction name is required");
      return;
    }
    if (!formData.location.address.trim()) {
      setError("Address is required");
      return;
    }
    if (!formData.location.lat || !formData.location.lng) {
      setError("Coordinates are required");
      return;
    }

    setSaving(true);

    try {
      if (modalMode === "add") {
        // Generate junction ID if empty
        const junctionId = formData.junctionId || generateJunctionId();
        
        const res = await fetch("/api/traffic/junctions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            ...formData,
            junctionId,
            trafficLights: [
              { direction: "NORTH", currentPhase: "RED", allowedMovements: ["STRAIGHT", "LEFT", "RIGHT"], isActive: true },
              { direction: "SOUTH", currentPhase: "RED", allowedMovements: ["STRAIGHT", "LEFT", "RIGHT"], isActive: true },
              { direction: "EAST", currentPhase: "RED", allowedMovements: ["STRAIGHT", "LEFT", "RIGHT"], isActive: true },
              { direction: "WEST", currentPhase: "RED", allowedMovements: ["STRAIGHT", "LEFT", "RIGHT"], isActive: true },
            ],
            cameras: [],
            connectedJunctions: [],
            phaseSequence: [
              {
                phaseId: "P1",
                name: "North-South",
                greenDirections: [
                  { direction: "NORTH", allowedMovements: ["STRAIGHT", "RIGHT"] },
                  { direction: "SOUTH", allowedMovements: ["STRAIGHT", "RIGHT"] }
                ],
                duration: 30,
                minDuration: 15,
                maxDuration: 60
              },
              {
                phaseId: "P2",
                name: "East-West",
                greenDirections: [
                  { direction: "EAST", allowedMovements: ["STRAIGHT", "RIGHT"] },
                  { direction: "WEST", allowedMovements: ["STRAIGHT", "RIGHT"] }
                ],
                duration: 30,
                minDuration: 15,
                maxDuration: 60
              }
            ]
          })
        });

        const data = await res.json();
        
        if (!res.ok) {
          throw new Error(data.error || "Failed to create junction");
        }

        // Add to list
        setJunctions(prev => [...prev, data.data]);
        setFiltered(prev => [...prev, data.data]);
        closeModal();
        
      } else {
        // Edit mode
        const res = await fetch(`/api/traffic/junctions/${formData.junctionId}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formData.name,
            location: formData.location,
            status: formData.status,
            mode: formData.mode
          })
        });

        const data = await res.json();
        
        if (!res.ok) {
          throw new Error(data.error || "Failed to update junction");
        }

        // Update in list
        setJunctions(prev => prev.map(j => 
          j.junctionId === formData.junctionId ? data.data : j
        ));
        setFiltered(prev => prev.map(j => 
          j.junctionId === formData.junctionId ? data.data : j
        ));
        closeModal();
      }
    } catch (err: any) {
      setError(err.message || "An error occurred");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (junctionId: string) => {
    if (!confirm("Are you sure you want to deactivate this junction?")) return;
    
    try {
      const res = await fetch(`/api/traffic/junctions/${junctionId}`, {
        method: "DELETE"
      });
      
      if (res.ok) {
        // Update status in list
        setJunctions(prev => prev.map(j => 
          j.junctionId === junctionId ? { ...j, status: "INACTIVE" } : j
        ));
        setFiltered(prev => prev.map(j => 
          j.junctionId === junctionId ? { ...j, status: "INACTIVE" } : j
        ));
      }
    } catch (err) {
      console.error("Failed to delete junction:", err);
    }
  };

  const openAddModal = () => {
    setModalMode("add");
    setFormData({ ...initialFormData, junctionId: generateJunctionId() });
    setError(null);
    setShowLocationPicker(false);
    setShowModal(true);
  };

  const openEditModal = (junction: any) => {
    setModalMode("edit");
    setFormData({
      junctionId: junction.junctionId,
      name: junction.name,
      location: junction.location || initialFormData.location,
      status: junction.status || "ACTIVE",
      mode: junction.mode || "AUTO"
    });
    setError(null);
    setShowLocationPicker(false);
    setShowModal(true);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner text="Loading junctions..." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-[#f0f4f8]">Junction Management</h1>
          <p className="text-[#94a3b8] mt-2">Manage and monitor traffic junctions</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setViewMode(viewMode === "grid" ? "map" : "grid")}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg font-semibold transition-all ${
              viewMode === "map"
                ? "bg-[#0ea5e9] text-white"
                : "bg-[#1a3a5c] text-[#94a3b8] hover:bg-[#1e3a5c]"
            }`}
          >
            <MapPin className="w-4 h-4" />
            {viewMode === "grid" ? "Map View" : "Grid View"}
          </button>
          <button
            onClick={openAddModal}
            className="flex items-center gap-2 px-4 py-2 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded-lg font-semibold transition-colors"
          >
            <Plus className="w-5 h-5" />
            Add Junction
          </button>
        </div>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <MapPin className="w-5 h-5 text-[#0ea5e9]" />
            <span className="text-[#94a3b8] text-sm">Total Junctions</span>
          </div>
          <p className="text-2xl font-bold text-[#f0f4f8]">{junctions.length}</p>
        </div>

        <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Activity className="w-5 h-5 text-green-500" />
            <span className="text-[#94a3b8] text-sm">Active</span>
          </div>
          <p className="text-2xl font-bold text-[#f0f4f8]">
            {junctions.filter((j: any) => j.status === 'ACTIVE').length}
          </p>
        </div>

        <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-5 h-5 text-yellow-500" />
            <span className="text-[#94a3b8] text-sm">Warnings</span>
          </div>
          <p className="text-2xl font-bold text-[#f0f4f8]">
            {Object.values(realTimeStats).reduce((sum: number, s: any) => sum + (s?.alerts || 0), 0)}
          </p>
        </div>

        <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <Activity className="w-5 h-5 text-[#0ea5e9]" />
            <span className="text-[#94a3b8] text-sm">Avg Density</span>
          </div>
          <p className="text-2xl font-bold text-[#f0f4f8]">
            {junctions.length > 0
              ? Math.round(Object.values(realTimeStats).reduce((sum: number, s: any) => sum + (s?.trafficDensity || 0), 0) / Math.max(Object.values(realTimeStats).length, 1))
              : 0}%
          </p>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3 top-3 w-5 h-5 text-[#94a3b8]" />
        <input
          type="text"
          placeholder="Search by name or ID..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          className="w-full pl-10 pr-4 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] placeholder-[#64748b] focus:outline-none focus:border-[#0ea5e9]"
        />
      </div>

      {/* Content */}
      {viewMode === "map" ? (
        <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
          <h3 className="text-[#f0f4f8] font-bold mb-4">Junction Network Map</h3>
          {filtered.length > 0 ? (
            <JunctionGeoTopologyMap
              junctions={filtered}
              connections={mapConnections}
              edgeCongestion={{}}
              selectedJunction={selectedMapJunction}
              selectedEdge={selectedMapEdge}
              onSelectJunction={setSelectedMapJunction}
              onSelectEdge={setSelectedMapEdge}
            />
          ) : (
            <div className="h-80 flex items-center justify-center text-[#94a3b8] text-sm text-center">
              No junctions match the current filter, so there is nothing to render on the map.
            </div>
          )}
        </div>
      ) : (
        <>
          {filtered.length === 0 ? (
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-12 text-center">
              <MapPin className="w-16 h-16 text-[#1e3a5f] mx-auto mb-4" />
              <p className="text-[#f0f4f8] text-lg mb-2">No junctions found</p>
              <p className="text-[#94a3b8] text-sm mb-6">Create your first junction to get started</p>
              <button
                onClick={openAddModal}
                className="inline-flex items-center gap-2 px-6 py-3 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded-lg font-semibold transition-colors"
              >
                <Plus className="w-5 h-5" />
                Add Junction
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((junction) => (
                <div key={junction.junctionId} className="relative group">
                  <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-5 hover:border-[#0ea5e9]/50 transition-colors">
                    {/* Status Badge */}
                    <div className="absolute top-3 right-3 flex items-center gap-1">
                      <div className={`w-2.5 h-2.5 rounded-full ${getStatusColor(junction.junctionId)}`}></div>
                      <span className="text-xs text-[#94a3b8]">
                        {getStatusText(junction.junctionId)}
                      </span>
                    </div>

                    {/* Junction Info */}
                    <div className="mb-4">
                      <h3 className="text-[#f0f4f8] font-bold text-lg pr-20">{junction.name}</h3>
                      <p className="text-[#0ea5e9] text-sm font-mono">{junction.junctionId}</p>
                    </div>

                    {/* Location */}
                    <div className="flex items-start gap-2 mb-3">
                      <MapPin className="w-4 h-4 text-[#94a3b8] mt-0.5 flex-shrink-0" />
                      <p className="text-[#94a3b8] text-sm">{junction.location?.address || "No address"}</p>
                    </div>

                    {/* Coordinates */}
                    <div className="flex items-center gap-2 mb-4">
                      <Compass className="w-4 h-4 text-[#94a3b8]" />
                      <p className="text-[#64748b] text-xs font-mono">
                        {junction.location?.lat?.toFixed(4)}, {junction.location?.lng?.toFixed(4)}
                      </p>
                    </div>

                    {/* Stats Row */}
                    <div className="flex gap-3 mb-4">
                      <div className="flex items-center gap-1 px-2 py-1 bg-[#1a3a5c] rounded text-xs">
                        <Camera className="w-3 h-3 text-[#0ea5e9]" />
                        <span className="text-[#94a3b8]">{junction.cameras?.length || 0} cameras</span>
                      </div>
                      <div className={`px-2 py-1 rounded text-xs ${
                        junction.status === "ACTIVE" 
                          ? "bg-green-500/20 text-green-400" 
                          : junction.status === "MAINTENANCE"
                          ? "bg-yellow-500/20 text-yellow-400"
                          : "bg-red-500/20 text-red-400"
                      }`}>
                        {junction.status}
                      </div>
                      <div className="px-2 py-1 bg-[#1a3a5c] rounded text-xs text-[#94a3b8]">
                        {junction.mode}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2 pt-3 border-t border-[#1e3a5f]">
                      <button
                        onClick={() => openEditModal(junction)}
                        className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-[#1a3a5c] hover:bg-[#1e3a5c] text-[#f0f4f8] rounded-lg text-sm font-medium transition-colors"
                      >
                        <Edit2 className="w-4 h-4" />
                        Edit
                      </button>
                      <button
                        onClick={() => router.push(`/traffic/junctions/${junction.junctionId}`)}
                        className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-[#0ea5e9]/20 hover:bg-[#0ea5e9]/30 text-[#0ea5e9] rounded-lg text-sm font-medium transition-colors"
                      >
                        <Settings className="w-4 h-4" />
                        Details
                      </button>
                      <button
                        onClick={() => handleDelete(junction.junctionId)}
                        className="p-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-lg transition-colors"
                        title="Deactivate"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {/* Add/Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 border-b border-[#1e3a5f]">
              <h2 className="text-xl font-bold text-[#f0f4f8]">
                {modalMode === "add" ? "Add New Junction" : "Edit Junction"}
              </h2>
              <button
                onClick={closeModal}
                className="p-2 hover:bg-[#1a3a5c] rounded-lg transition-colors"
              >
                <X className="w-5 h-5 text-[#94a3b8]" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 space-y-4">
              {error && (
                <div className="p-3 bg-red-500/20 border border-red-500/30 rounded-lg text-red-400 text-sm">
                  {error}
                </div>
              )}

              {/* Junction ID */}
              <div>
                <label className="block text-sm text-[#94a3b8] mb-2">Junction ID</label>
                <input
                  type="text"
                  value={formData.junctionId}
                  onChange={(e) => handleInputChange("junctionId", e.target.value)}
                  disabled={modalMode === "edit"}
                  placeholder="e.g., J001"
                  className="w-full px-4 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] placeholder-[#64748b] focus:outline-none focus:border-[#0ea5e9] disabled:opacity-50"
                />
              </div>

              {/* Junction Name */}
              <div>
                <label className="block text-sm text-[#94a3b8] mb-2">Junction Name *</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => handleInputChange("name", e.target.value)}
                  placeholder="e.g., Main Street Intersection"
                  className="w-full px-4 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] placeholder-[#64748b] focus:outline-none focus:border-[#0ea5e9]"
                />
              </div>

              {/* Address */}
              <div>
                <label className="block text-sm text-[#94a3b8] mb-2">Address *</label>
                <input
                  type="text"
                  value={formData.location.address}
                  onChange={(e) => handleInputChange("location.address", e.target.value)}
                  placeholder="e.g., Main St & 5th Avenue, Colombo"
                  className="w-full px-4 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] placeholder-[#64748b] focus:outline-none focus:border-[#0ea5e9]"
                />
              </div>

              {/* Coordinates */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-[#94a3b8] mb-2">Latitude *</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={formData.location.lat}
                    onChange={(e) => handleInputChange("location.lat", parseFloat(e.target.value) || 0)}
                    placeholder="6.9271"
                    className="w-full px-4 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] placeholder-[#64748b] focus:outline-none focus:border-[#0ea5e9]"
                  />
                </div>
                <div>
                  <label className="block text-sm text-[#94a3b8] mb-2">Longitude *</label>
                  <input
                    type="number"
                    step="0.0001"
                    value={formData.location.lng}
                    onChange={(e) => handleInputChange("location.lng", parseFloat(e.target.value) || 0)}
                    placeholder="79.8612"
                    className="w-full px-4 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] placeholder-[#64748b] focus:outline-none focus:border-[#0ea5e9]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between rounded-lg border border-[#1e3a5f] bg-[#10233d] px-4 py-3">
                <div>
                  <p className="text-sm font-semibold text-[#f0f4f8]">Select the map</p>
                  <p className="text-xs text-[#94a3b8] mt-1">Pick coordinates visually instead of typing them manually.</p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowLocationPicker((prev) => !prev)}
                  className="px-3 py-2 rounded-lg bg-cyan-500/15 text-cyan-200 border border-cyan-400/30 hover:bg-cyan-500/25 transition-colors text-sm font-medium"
                >
                  {showLocationPicker ? "Hide Map" : "Select on map"}
                </button>
              </div>

              {showLocationPicker && (
                <JunctionLocationPicker
                  lat={formData.location.lat}
                  lng={formData.location.lng}
                  onSelect={({ lat, lng, address }) => {
                    setFormData((prev) => ({
                      ...prev,
                      location: {
                        ...prev.location,
                        lat,
                        lng,
                        address: address || prev.location.address,
                      },
                    }));
                  }}
                />
              )}

              {/* Status & Mode */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm text-[#94a3b8] mb-2">Status</label>
                  <select
                    value={formData.status}
                    onChange={(e) => handleInputChange("status", e.target.value)}
                    className="w-full px-4 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  >
                    <option value="ACTIVE">Active</option>
                    <option value="INACTIVE">Inactive</option>
                    <option value="MAINTENANCE">Maintenance</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm text-[#94a3b8] mb-2">Mode</label>
                  <select
                    value={formData.mode}
                    onChange={(e) => handleInputChange("mode", e.target.value)}
                    className="w-full px-4 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  >
                    <option value="AUTO">Auto</option>
                    <option value="MANUAL">Manual</option>
                    <option value="EMERGENCY">Emergency</option>
                    <option value="SIMULATION">Simulation</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex gap-3 p-5 border-t border-[#1e3a5f]">
              <button
                onClick={closeModal}
                className="flex-1 px-4 py-2.5 bg-[#1a3a5c] hover:bg-[#1e3a5c] text-[#f0f4f8] rounded-lg font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded-lg font-medium transition-colors disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    Saving...
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    {modalMode === "add" ? "Create Junction" : "Save Changes"}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
