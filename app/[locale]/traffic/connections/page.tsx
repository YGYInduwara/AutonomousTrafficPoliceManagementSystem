"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { LoadingSpinner } from "../components/LoadingSpinner";
import { StatsCard } from "../components/StatsCard";
import { JunctionGeoTopologyMap } from "../components/JunctionGeoTopologyMap";
import { AdvancedODMatrix } from "../components/AdvancedODMatrix";
import {
  Plus, Link, Unlink, MapPin, Route, TrafficCone, Zap, AlertTriangle,
  CheckCircle, Settings, Activity, Brain, BarChart3, Network, ArrowRight,
  RefreshCw, Clock, TrendingUp, TrendingDown, Minus, ChevronDown, ChevronUp,
  Navigation, Lightbulb, Waves, Grid3X3, Target, Shield, Eye, Info, X
} from "lucide-react";

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════
interface JunctionData {
  _id: string;
  junctionId: string;
  name: string;
  location: { lat: number; lng: number; address: string };
  connectedJunctions: ConnectedJunction[];
  cameras: any[];
  trafficLights: any[];
  status: string;
  mode: string;
  phaseSequence: any[];
}

interface ConnectedJunction {
  junctionId: string;
  direction: string;
  distance: number;
  estimatedTravelTime: number;
}

interface ConnectionEdge {
  fromJunctionId: string;
  fromJunctionName: string;
  toJunctionId: string;
  toJunctionName?: string;
  direction: string;
  distance: number;
  estimatedTravelTime: number;
}

interface DecisionData {
  success: boolean;
  networkAnalysis?: {
    nodeCongestion: Record<string, number>;
    edgeCongestion: Record<string, { congestionRatio: number; currentFlow: number; capacity: number; direction: string; level: string }>;
    bottlenecks: Array<{ junctionId: string; name: string; congestionRatio: number; currentPCU: number; capacity: number; severity: string }>;
    networkAvgCongestion: number;
  };
  junctionDecisions?: Record<string, {
    junctionId: string; name: string; action: string; actionDetails: string[];
    congestionRatio: number; currentPCU: number; predictedDemand: number;
    predictedDemandNext30min: number; trend: number; trendDirection: string;
    upstreamFlow: Record<string, number>; optimizedPhases: any[];
    currentCounts: Record<string, number>;
  }>;
  optimalRoutes?: Record<string, { path: string[]; travelTime: number; hops: number }>;
  congestionWaves?: Array<{ origin: string; affectedJunctions: string[]; propagationDelay: number; severity: number; direction: string }>;
  greenWaveCorridors?: Array<{ corridor: string[]; offsets: Array<{ junctionId: string; offset: number }>; junctionNames: string[] }>;
  demandForecasts?: Record<string, { current: number; plus15min: number; plus30min: number; plus60min: number }>;
  summary?: {
    totalJunctions: number; criticalJunctions: number; highCongestionJunctions: number;
    networkAvgCongestion: number; activeWaves: number; corridorsOptimized: number;
  };
}

interface ODMatrixData {
  success: boolean;
  matrix?: number[][];
  labels?: string[];
  nodeNames?: string[];
}

type ActiveTab = "network" | "decisions" | "odmatrix" | "forecast" | "corridors";

// ════════════════════════════════════════════════════════════════════════════
// MAIN PAGE COMPONENT
// ════════════════════════════════════════════════════════════════════════════
export default function ConnectionsPage() {
  const [loading, setLoading] = useState(true);
  const [junctions, setJunctions] = useState<JunctionData[]>([]);
  const [connections, setConnections] = useState<ConnectionEdge[]>([]);
  const [decisions, setDecisions] = useState<DecisionData | null>(null);
  const [odMatrix, setOdMatrix] = useState<ODMatrixData | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>("network");
  const [loadingDecisions, setLoadingDecisions] = useState(false);
  const [lastDecisionTime, setLastDecisionTime] = useState<string>("");
  const [showAddConnection, setShowAddConnection] = useState(false);
  const [selectedJunction, setSelectedJunction] = useState<string | null>(null);
  const [selectedEdge, setSelectedEdge] = useState<string | null>(null);
  const [newConnection, setNewConnection] = useState({ fromJunction: "", toJunction: "", direction: "NORTH", distance: 1000 });
  const autoRefreshRef = useRef<NodeJS.Timeout | null>(null);

  // ── Data Fetching ──
  const fetchBaseData = useCallback(async () => {
    try {
      const [junctionsRes, connectionsRes] = await Promise.all([
        fetch("/api/traffic/junctions"),
        fetch("/api/traffic/connections"),
      ]);
      if (junctionsRes.ok) {
        const d = await junctionsRes.json();
        setJunctions(d.data || []);
      }
      if (connectionsRes.ok) {
        const d = await connectionsRes.json();
        setConnections(d.data || []);
      }
    } catch (err) {
      console.error("Failed to fetch base data:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchDecisions = useCallback(async (type: string = "full") => {
    setLoadingDecisions(true);
    try {
      const res = await fetch(`/api/traffic/decisions?type=${type}`);
      if (res.ok) {
        const data = await res.json();
        if (type === "od-matrix") {
          setOdMatrix(data);
        } else {
          setDecisions(data);
        }
        setLastDecisionTime(new Date().toLocaleTimeString());
      }
    } catch (err) {
      console.error("Failed to fetch decisions:", err);
    } finally {
      setLoadingDecisions(false);
    }
  }, []);

  useEffect(() => {
    fetchBaseData();
  }, [fetchBaseData]);

  // Auto-refresh decisions every 30 seconds
  useEffect(() => {
    if (activeTab === "decisions" || activeTab === "network") {
      fetchDecisions("full");
      autoRefreshRef.current = setInterval(() => fetchDecisions("full"), 30000);
    } else if (activeTab === "odmatrix") {
      fetchDecisions("od-matrix");
    } else if (activeTab === "forecast") {
      fetchDecisions("forecast");
    }
    return () => { if (autoRefreshRef.current) clearInterval(autoRefreshRef.current); };
  }, [activeTab, fetchDecisions]);

  // ── Add/Remove Connection ──
  const handleAddConnection = async () => {
    if (!newConnection.fromJunction || !newConnection.toJunction) return;
    if (newConnection.fromJunction === newConnection.toJunction) return;
    try {
      const res = await fetch("/api/traffic/connections", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newConnection),
      });
      if (res.ok) {
        setShowAddConnection(false);
        setNewConnection({ fromJunction: "", toJunction: "", direction: "NORTH", distance: 1000 });
        fetchBaseData();
      }
    } catch (err) {
      console.error("Failed to add connection:", err);
    }
  };

  const handleRemoveConnection = async (fromJunction: string, toJunction: string) => {
    if (!confirm("Remove this connection?")) return;
    try {
      const res = await fetch(`/api/traffic/connections?fromJunction=${fromJunction}&toJunction=${toJunction}`, {
        method: "DELETE",
      });
      if (res.ok) fetchBaseData();
    } catch (err) {
      console.error("Failed to remove connection:", err);
    }
  };

  // ── Helper functions ──
  const getJunctionName = (jid: string) => junctions.find(j => j.junctionId === jid)?.name || jid;

  const getCongestionColor = (ratio: number) => {
    if (ratio > 1.0) return "#ef4444";
    if (ratio > 0.85) return "#f97316";
    if (ratio > 0.6) return "#eab308";
    if (ratio > 0.3) return "#22c55e";
    return "#06b6d4";
  };

  const getCongestionLevel = (ratio: number) => {
    if (ratio > 1.0) return "CRITICAL";
    if (ratio > 0.85) return "HIGH";
    if (ratio > 0.6) return "MODERATE";
    if (ratio > 0.3) return "NORMAL";
    return "LOW";
  };

  const summary = decisions?.summary;
  const networkAnalysis = decisions?.networkAnalysis;
  const avgLinksPerJunction = junctions.length > 0 ? connections.length / junctions.length : 0;
  const networkDensity = junctions.length > 1
    ? connections.length / (junctions.length * (junctions.length - 1))
    : 0;

  const tabDescriptions: Record<ActiveTab, string> = {
    network: "Live topology, congestion intensity, and directional flow between junctions.",
    decisions: "AI-generated interventions, route shifts, and wave propagation response.",
    odmatrix: "Origin to destination volume map: how much traffic moves from each node to another.",
    forecast: "Near-future demand projection for each junction corridor.",
    corridors: "Green-wave offsets for synchronized movement across major routes.",
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner text="Loading network data..." />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4 bg-gradient-to-r from-[#0f2847]/70 via-[#12335c]/70 to-[#0f2847]/70 border border-[#1e3a5f] rounded-2xl p-5 shadow-[0_12px_40px_rgba(2,12,27,0.35)]">
        <div>
          <h1 className="text-3xl font-bold text-[#f0f4f8] flex items-center gap-3">
            <Network className="w-8 h-8 text-[#0ea5e9]" />
            Traffic Network Intelligence
          </h1>
          <p className="text-[#94a3b8] mt-1">
            Real-time network analysis, AI-powered decisions &amp; traffic flow optimization
          </p>
          <div className="flex items-center gap-2 mt-3 text-xs text-cyan-200/90">
            <span className="px-2 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/30">Topology-aware</span>
            <span className="px-2 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30">Predictive control</span>
            <span className="px-2 py-1 rounded-full bg-orange-500/15 border border-orange-400/30">Wave detection</span>
          </div>
        </div>
        <div className="flex items-center gap-3">
          {lastDecisionTime && (
            <span className="text-xs text-[#94a3b8] flex items-center gap-1">
              <Clock className="w-3 h-3" /> Updated {lastDecisionTime}
            </span>
          )}
          <button
            onClick={() => fetchDecisions("full")}
            disabled={loadingDecisions}
            className="flex items-center gap-2 px-4 py-2 bg-[#0ea5e9]/20 hover:bg-[#0ea5e9]/30 text-[#0ea5e9] border border-[#0ea5e9]/30 rounded-lg font-medium transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loadingDecisions ? "animate-spin" : ""}`} />
            Refresh AI
          </button>
          <button
            onClick={() => setShowAddConnection(true)}
            className="flex items-center gap-2 px-4 py-2 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded-lg font-semibold transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Connection
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatsCard title="Junctions" value={junctions.length} icon={<MapPin className="w-5 h-5" />} color="blue" />
        <StatsCard title="Connections" value={connections.length} icon={<Link className="w-5 h-5" />} color="blue" />
        <StatsCard
          title="Avg Congestion"
          value={summary ? `${(summary.networkAvgCongestion * 100).toFixed(0)}%` : "\u2014"}
          icon={<Activity className="w-5 h-5" />}
          color={summary && summary.networkAvgCongestion > 0.7 ? "red" : summary && summary.networkAvgCongestion > 0.4 ? "yellow" : "green"}
        />
        <StatsCard
          title="Critical"
          value={summary?.criticalJunctions ?? "\u2014"}
          icon={<AlertTriangle className="w-5 h-5" />}
          color="red"
        />
        <StatsCard
          title="Active Waves"
          value={summary?.activeWaves ?? "\u2014"}
          icon={<Waves className="w-5 h-5" />}
          color="orange"
        />
        <StatsCard
          title="Corridors"
          value={summary?.corridorsOptimized ?? "\u2014"}
          icon={<Navigation className="w-5 h-5" />}
          color="green"
        />
      </div>

      {/* Smart quick insight strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="bg-[#0f2847]/75 border border-[#1e3a5f] rounded-xl p-4">
          <div className="text-[#94a3b8] text-xs mb-1">Network density</div>
          <div className="text-[#f0f4f8] text-2xl font-bold">{(networkDensity * 100).toFixed(1)}%</div>
          <div className="text-[#94a3b8] text-xs mt-1">Higher density gives better rerouting options.</div>
        </div>
        <div className="bg-[#0f2847]/75 border border-[#1e3a5f] rounded-xl p-4">
          <div className="text-[#94a3b8] text-xs mb-1">Average links per junction</div>
          <div className="text-[#f0f4f8] text-2xl font-bold">{avgLinksPerJunction.toFixed(2)}</div>
          <div className="text-[#94a3b8] text-xs mt-1">Balanced links reduce pressure on single chokepoints.</div>
        </div>
        <div className="bg-[#0f2847]/75 border border-[#1e3a5f] rounded-xl p-4">
          <div className="text-[#94a3b8] text-xs mb-1">Current focus</div>
          <div className="text-cyan-300 text-lg font-bold capitalize">{activeTab}</div>
          <div className="text-[#94a3b8] text-xs mt-1">{tabDescriptions[activeTab]}</div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="flex items-center gap-1 bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-1.5 overflow-x-auto">
        {([
          { id: "network" as ActiveTab, label: "Network Map", icon: <Network className="w-4 h-4" /> },
          { id: "decisions" as ActiveTab, label: "AI Decisions", icon: <Brain className="w-4 h-4" /> },
          { id: "odmatrix" as ActiveTab, label: "OD Matrix", icon: <Grid3X3 className="w-4 h-4" /> },
          { id: "forecast" as ActiveTab, label: "Demand Forecast", icon: <TrendingUp className="w-4 h-4" /> },
          { id: "corridors" as ActiveTab, label: "Green Wave", icon: <Waves className="w-4 h-4" /> },
        ]).map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === tab.id
                ? "bg-[#0ea5e9] text-white shadow-lg shadow-[#0ea5e9]/20"
                : "text-[#94a3b8] hover:text-[#f0f4f8] hover:bg-[#1a3a5c]"
            }`}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-[#0f2847]/75 border border-[#1e3a5f] rounded-xl p-3 text-sm text-[#cbd5e1]">
        <span className="text-cyan-300 font-semibold">Tab guide:</span> {tabDescriptions[activeTab]}
      </div>

      {/* ══════ TAB CONTENT ══════ */}

      {/* NETWORK MAP TAB */}
      {activeTab === "network" && (
        <div className="space-y-6">
          {/* Interactive Network Visualization */}
          <div className="bg-gradient-to-b from-[#0f2847] to-[#0b213d] border border-[#1e3a5f] rounded-xl overflow-hidden shadow-[0_10px_32px_rgba(0,0,0,0.24)]">
            <div className="p-4 border-b border-[#1e3a5f] flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold text-[#f0f4f8] flex items-center gap-2">
                  <Network className="w-5 h-5 text-[#0ea5e9]" />
                  Junction Network Topology
                </h2>
                <p className="text-xs text-[#94a3b8] mt-1">
                  Real map coordinates with full zoom and pan. Select a marker or route segment to inspect the live network state.
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs text-[#94a3b8] flex-wrap justify-end">
                <span className="px-2 py-1 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-200">
                  Live Graph
                </span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#06b6d4] inline-block" /> Low</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#22c55e] inline-block" /> Normal</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#eab308] inline-block" /> Moderate</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#f97316] inline-block" /> High</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#ef4444] inline-block" /> Critical</span>
              </div>
            </div>
            <JunctionGeoTopologyMap
              junctions={junctions}
              connections={connections}
              edgeCongestion={networkAnalysis?.edgeCongestion || {}}
              selectedJunction={selectedJunction}
              selectedEdge={selectedEdge}
              onSelectJunction={setSelectedJunction}
              onSelectEdge={setSelectedEdge}
            />
          </div>

          {/* Connection List */}
          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl overflow-hidden">
            <div className="p-4 border-b border-[#1e3a5f]">
              <h2 className="text-lg font-bold text-[#f0f4f8]">Connections ({connections.length})</h2>
            </div>
            <div className="divide-y divide-[#1e3a5f] max-h-[500px] overflow-y-auto">
              {connections.length === 0 ? (
                <div className="p-12 text-center text-[#94a3b8]">
                  <Link className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p className="text-lg mb-2">No connections found</p>
                  <p className="text-sm">Add connections to build your traffic network</p>
                </div>
              ) : (
                connections.map((conn, idx) => {
                  const edgeKey = `${conn.fromJunctionId}->${conn.toJunctionId}`;
                  const edgeCong = networkAnalysis?.edgeCongestion?.[edgeKey];
                  const congRatio = edgeCong?.congestionRatio || 0;
                  const toJunction = junctions.find(j => j.junctionId === conn.toJunctionId);

                  return (
                    <div
                      key={idx}
                      className={`p-4 hover:bg-[#1a3a5c]/50 transition-colors cursor-pointer ${selectedEdge === edgeKey ? "bg-[#1a3a5c]" : ""}`}
                      onClick={() => setSelectedEdge(selectedEdge === edgeKey ? null : edgeKey)}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                          <div className="w-3 h-3 rounded-full flex-shrink-0" style={{ backgroundColor: getCongestionColor(congRatio) }} />
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="text-[#f0f4f8] font-semibold truncate">{conn.fromJunctionName}</span>
                            <ArrowRight className="w-4 h-4 text-[#0ea5e9] flex-shrink-0" />
                            <span className="text-[#f0f4f8] font-semibold truncate">{toJunction?.name || conn.toJunctionId}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-4 text-sm text-[#94a3b8] flex-shrink-0">
                          <span>{conn.direction}</span>
                          <span>{(conn.distance / 1000).toFixed(1)} km</span>
                          <span>{Math.round(conn.estimatedTravelTime / 60)} min</span>
                          {edgeCong && (
                            <span className="font-semibold" style={{ color: getCongestionColor(congRatio) }}>
                              {getCongestionLevel(congRatio)}
                            </span>
                          )}
                          <button
                            onClick={e => { e.stopPropagation(); handleRemoveConnection(conn.fromJunctionId, conn.toJunctionId); }}
                            className="p-1.5 text-red-400 hover:bg-red-600/20 rounded-lg transition-colors"
                          >
                            <Unlink className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                      {edgeCong && (
                        <div className="mt-2">
                          <div className="w-full bg-[#1a3a5c] rounded-full h-1.5">
                            <div
                              className="h-1.5 rounded-full transition-all duration-500"
                              style={{ width: `${Math.min(100, congRatio * 100)}%`, backgroundColor: getCongestionColor(congRatio) }}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Bottlenecks */}
          {networkAnalysis?.bottlenecks && networkAnalysis.bottlenecks.length > 0 && (
            <div className="bg-[#0f2847] border border-red-500/30 rounded-xl overflow-hidden">
              <div className="p-4 border-b border-red-500/20 bg-red-500/5">
                <h2 className="text-lg font-bold text-red-400 flex items-center gap-2">
                  <AlertTriangle className="w-5 h-5" />
                  Network Bottlenecks ({networkAnalysis.bottlenecks.length})
                </h2>
              </div>
              <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {networkAnalysis.bottlenecks.map((bn, i) => (
                  <div key={i} className="bg-[#1a3a5c]/50 border border-red-500/20 rounded-lg p-3">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[#f0f4f8] font-semibold text-sm">{bn.name}</span>
                      <span className={`text-xs font-bold px-2 py-0.5 rounded ${bn.severity === "CRITICAL" ? "bg-red-500/20 text-red-400" : "bg-orange-500/20 text-orange-400"}`}>
                        {bn.severity}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-xs text-[#94a3b8]">
                      <div>Congestion: <span className="text-[#f0f4f8]">{(bn.congestionRatio * 100).toFixed(0)}%</span></div>
                      <div>Current: <span className="text-[#f0f4f8]">{bn.currentPCU.toFixed(0)} PCU</span></div>
                      <div>Capacity: <span className="text-[#f0f4f8]">{bn.capacity} PCU/h</span></div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* AI DECISIONS TAB */}
      {activeTab === "decisions" && (
        <div className="space-y-6">
          {loadingDecisions && !decisions ? (
            <div className="flex items-center justify-center py-20">
              <LoadingSpinner text="AI analyzing network..." />
            </div>
          ) : decisions?.junctionDecisions ? (
            <>
              {/* Decision Cards */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {Object.values(decisions.junctionDecisions).map((jd) => (
                  <JunctionDecisionCard key={jd.junctionId} decision={jd} getColor={getCongestionColor} />
                ))}
              </div>

              {/* Congestion Waves */}
              {decisions.congestionWaves && decisions.congestionWaves.length > 0 && (
                <div className="bg-[#0f2847] border border-orange-500/30 rounded-xl overflow-hidden">
                  <div className="p-4 border-b border-orange-500/20 bg-orange-500/5">
                    <h2 className="text-lg font-bold text-orange-400 flex items-center gap-2">
                      <Waves className="w-5 h-5" />
                      Congestion Wave Detection
                    </h2>
                  </div>
                  <div className="p-4 space-y-3">
                    {decisions.congestionWaves.map((wave, i) => (
                      <div key={i} className="bg-[#1a3a5c]/50 border border-orange-500/20 rounded-lg p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-orange-400 font-bold text-sm">Wave #{i + 1}</span>
                          <span className="text-[#94a3b8] text-xs">Origin: {getJunctionName(wave.origin)}</span>
                          <span className="text-[#94a3b8] text-xs">Direction: {wave.direction}</span>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap">
                          {wave.affectedJunctions.map((jid, ji) => (
                            <span key={ji} className="flex items-center gap-1">
                              <span className="text-[#f0f4f8] text-sm bg-[#0f2847] px-2 py-1 rounded">{getJunctionName(jid)}</span>
                              {ji < wave.affectedJunctions.length - 1 && <ArrowRight className="w-3 h-3 text-orange-400" />}
                            </span>
                          ))}
                        </div>
                        <div className="mt-2 text-xs text-[#94a3b8]">
                          Propagation delay: {wave.propagationDelay} intervals &bull; Severity: {(wave.severity * 100).toFixed(0)}%
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Optimal Routes */}
              {decisions.optimalRoutes && Object.keys(decisions.optimalRoutes).length > 0 && (
                <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl overflow-hidden">
                  <div className="p-4 border-b border-[#1e3a5f]">
                    <h2 className="text-lg font-bold text-[#f0f4f8] flex items-center gap-2">
                      <Route className="w-5 h-5 text-[#0ea5e9]" />
                      Optimal Routes (Traffic-Aware)
                    </h2>
                  </div>
                  <div className="p-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 max-h-[400px] overflow-y-auto">
                    {Object.entries(decisions.optimalRoutes).map(([key, route]) => (
                      <div key={key} className="bg-[#1a3a5c]/30 rounded-lg p-3 border border-[#1e3a5f]">
                        <div className="flex items-center gap-1 flex-wrap mb-2">
                          {route.path.map((jid: string, pi: number) => (
                            <span key={pi} className="flex items-center gap-1">
                              <span className="text-[#0ea5e9] text-xs font-medium">{getJunctionName(jid)}</span>
                              {pi < route.path.length - 1 && <ArrowRight className="w-3 h-3 text-[#94a3b8]" />}
                            </span>
                          ))}
                        </div>
                        <div className="flex items-center gap-3 text-xs text-[#94a3b8]">
                          <span>Time: {Math.round(route.travelTime / 60)} min</span>
                          <span>Hops: {route.hops}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <div className="flex flex-col items-center justify-center py-20 text-[#94a3b8]">
              <Brain className="w-16 h-16 mb-4 opacity-30" />
              <p className="text-lg mb-2">No decision data available</p>
              <p className="text-sm mb-4">Click &quot;Refresh AI&quot; to generate network decisions</p>
              <button onClick={() => fetchDecisions("full")} className="px-4 py-2 bg-[#0ea5e9] text-white rounded-lg">
                Generate Decisions
              </button>
            </div>
          )}
        </div>
      )}

      {/* OD MATRIX TAB */}
      {activeTab === "odmatrix" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4">
              <h3 className="text-[#f0f4f8] font-bold mb-2 flex items-center gap-2">
                <Info className="w-4 h-4 text-cyan-300" />
                What is an OD Matrix?
              </h3>
              <p className="text-sm text-[#cbd5e1] leading-6">
                OD (Origin-Destination) Matrix shows how much traffic leaves one junction (origin) and reaches another junction (destination)
                during a time window. Each cell is a directional flow estimate in PCU, so planners can immediately see dominant travel corridors.
              </p>
            </div>
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4">
              <h3 className="text-[#f0f4f8] font-bold mb-2 flex items-center gap-2">
                <Target className="w-4 h-4 text-emerald-300" />
                How to read this quickly
              </h3>
              <p className="text-sm text-[#cbd5e1] leading-6">
                Rows are origins and columns are destinations. Hotter colors mean stronger demand. Use strong off-diagonal blocks to tune
                corridor green times, and use diagonal/low-flow areas to detect under-utilized links or routing imbalance.
              </p>
            </div>
          </div>

          {odMatrix?.matrix && odMatrix.labels ? (
            <AdvancedODMatrix
              matrix={odMatrix.matrix}
              labels={odMatrix.labels}
              names={odMatrix.nodeNames || odMatrix.labels}
              title="Origin-Destination Flow Matrix"
            />
          ) : (
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-12 text-center text-[#94a3b8]">
              {loadingDecisions ? (
                <LoadingSpinner text="Computing OD matrix..." />
              ) : (
                <>
                  <Grid3X3 className="w-12 h-12 mx-auto mb-4 opacity-30" />
                  <p>Click below to generate the Origin-Destination matrix</p>
                  <button
                    onClick={() => fetchDecisions("od-matrix")}
                    className="mt-4 px-4 py-2 bg-[#0ea5e9] text-white rounded-lg"
                  >
                    Generate Matrix
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* DEMAND FORECAST TAB */}
      {activeTab === "forecast" && (
        <div className="space-y-6">
          {decisions?.demandForecasts ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Object.entries(decisions.demandForecasts).map(([jid, forecast]) => (
                <DemandForecastCard key={jid} junctionId={jid} name={getJunctionName(jid)} forecast={forecast} />
              ))}
            </div>
          ) : (
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-12 text-center text-[#94a3b8]">
              {loadingDecisions ? <LoadingSpinner text="Forecasting demand..." /> : (
                <>
                  <TrendingUp className="w-12 h-12 mx-auto mb-4 opacity-30" />
                  <p>AI demand forecasting powered by historical pattern analysis</p>
                  <button onClick={() => fetchDecisions("full")} className="mt-4 px-4 py-2 bg-[#0ea5e9] text-white rounded-lg">
                    Generate Forecast
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* GREEN WAVE CORRIDORS TAB */}
      {activeTab === "corridors" && (
        <div className="space-y-6">
          {decisions?.greenWaveCorridors && decisions.greenWaveCorridors.length > 0 ? (
            decisions.greenWaveCorridors.map((gw, i) => (
              <div key={i} className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl overflow-hidden">
                <div className="p-4 border-b border-[#1e3a5f] bg-green-500/5">
                  <h3 className="text-[#f0f4f8] font-bold flex items-center gap-2">
                    <Waves className="w-5 h-5 text-green-400" />
                    Corridor #{i + 1}: {gw.junctionNames.join(" \u2192 ")}
                  </h3>
                </div>
                <div className="p-4">
                  <div className="flex items-center gap-0 overflow-x-auto pb-2">
                    {gw.offsets.map((offset, oi) => (
                      <div key={oi} className="flex items-center">
                        <div className="flex flex-col items-center min-w-[100px]">
                          <div className="w-10 h-10 rounded-full bg-green-500/20 border-2 border-green-500 flex items-center justify-center mb-1">
                            <span className="text-green-400 text-xs font-bold">{offset.offset}s</span>
                          </div>
                          <span className="text-[#f0f4f8] text-xs font-medium text-center">{getJunctionName(offset.junctionId)}</span>
                          <span className="text-[#94a3b8] text-[10px]">Offset: {offset.offset}s</span>
                        </div>
                        {oi < gw.offsets.length - 1 && (
                          <div className="flex-1 min-w-[40px] h-0.5 bg-green-500/30 mx-1" />
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="mt-3 text-xs text-[#94a3b8]">
                    <Info className="w-3 h-3 inline mr-1" />
                    Signal offsets calculated for 40 km/h target speed. Synchronizing these junctions creates a &quot;green wave&quot; along the corridor.
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-12 text-center text-[#94a3b8]">
              {loadingDecisions ? <LoadingSpinner text="Computing green wave corridors..." /> : (
                <>
                  <Waves className="w-12 h-12 mx-auto mb-4 opacity-30" />
                  <p>Green wave optimization requires at least 3 connected junctions in a corridor</p>
                  <button onClick={() => fetchDecisions("full")} className="mt-4 px-4 py-2 bg-[#0ea5e9] text-white rounded-lg">
                    Analyze Corridors
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Add Connection Modal */}
      {showAddConnection && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6 w-full max-w-md mx-4 shadow-2xl">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold text-[#f0f4f8] flex items-center gap-2">
                <Plus className="w-5 h-5 text-[#0ea5e9]" />
                Add Connection
              </h2>
              <button onClick={() => setShowAddConnection(false)} className="text-[#94a3b8] hover:text-[#f0f4f8] p-1">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div>
                <label className="block text-[#94a3b8] text-sm mb-1.5">From Junction</label>
                <select
                  value={newConnection.fromJunction}
                  onChange={e => setNewConnection(p => ({ ...p, fromJunction: e.target.value }))}
                  className="w-full px-3 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                >
                  <option value="">Select junction</option>
                  {junctions.map(j => <option key={j.junctionId} value={j.junctionId}>{j.name} ({j.junctionId})</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[#94a3b8] text-sm mb-1.5">To Junction</label>
                <select
                  value={newConnection.toJunction}
                  onChange={e => setNewConnection(p => ({ ...p, toJunction: e.target.value }))}
                  className="w-full px-3 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                >
                  <option value="">Select junction</option>
                  {junctions.filter(j => j.junctionId !== newConnection.fromJunction).map(j => <option key={j.junctionId} value={j.junctionId}>{j.name} ({j.junctionId})</option>)}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-1.5">Direction</label>
                  <select
                    value={newConnection.direction}
                    onChange={e => setNewConnection(p => ({ ...p, direction: e.target.value }))}
                    className="w-full px-3 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                  >
                    <option value="NORTH">North</option>
                    <option value="SOUTH">South</option>
                    <option value="EAST">East</option>
                    <option value="WEST">West</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[#94a3b8] text-sm mb-1.5">Distance (m)</label>
                  <input
                    type="number"
                    value={newConnection.distance}
                    onChange={e => setNewConnection(p => ({ ...p, distance: Number(e.target.value) }))}
                    className="w-full px-3 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
                    min={100}
                    step={100}
                  />
                </div>
              </div>
              <div className="flex gap-2 pt-2">
                <button onClick={handleAddConnection} className="flex-1 px-4 py-2.5 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded-lg font-semibold transition-colors">
                  Add Connection
                </button>
                <button onClick={() => setShowAddConnection(false)} className="px-4 py-2.5 bg-[#1a3a5c] text-[#94a3b8] rounded-lg hover:bg-[#1e3a5c] transition-colors">
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


// ════════════════════════════════════════════════════════════════════════════════
// Interactive SVG Network Graph
// ════════════════════════════════════════════════════════════════════════════════
function NetworkGraph({
  junctions, connections, congestionData, edgeCongestion,
  selectedJunction, selectedEdge, onSelectJunction, onSelectEdge,
}: {
  junctions: JunctionData[];
  connections: ConnectionEdge[];
  congestionData: Record<string, number>;
  edgeCongestion: Record<string, { congestionRatio: number; currentFlow: number; capacity: number; direction: string; level: string }>;
  selectedJunction: string | null;
  selectedEdge: string | null;
  onSelectJunction: (id: string | null) => void;
  onSelectEdge: (id: string | null) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 900, height: 500 });
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

  useEffect(() => {
    const handleResize = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.clientWidth,
          height: Math.max(450, Math.min(600, window.innerHeight * 0.5)),
        });
      }
    };
    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Compute node positions from real lat/lng coordinates
  const positions = useCallback((): Record<string, { x: number; y: number }> => {
    if (junctions.length === 0) return {};
    const padding = 80;

    const lats = junctions.map(j => j.location?.lat || 0).filter(v => v !== 0);
    const lngs = junctions.map(j => j.location?.lng || 0).filter(v => v !== 0);

    if (lats.length === 0 || lngs.length === 0) {
      // Fallback: circular layout
      const cx = dimensions.width / 2;
      const cy = dimensions.height / 2;
      const radius = Math.min(dimensions.width, dimensions.height) / 2 - padding;
      const result: Record<string, { x: number; y: number }> = {};
      junctions.forEach((j, i) => {
        const angle = (2 * Math.PI * i) / junctions.length - Math.PI / 2;
        result[j.junctionId] = { x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) };
      });
      return result;
    }

    const minLat = Math.min(...lats);
    const maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs);
    const maxLng = Math.max(...lngs);
    const spanLat = maxLat - minLat || 0.01;
    const spanLng = maxLng - minLng || 0.01;

    const result: Record<string, { x: number; y: number }> = {};
    junctions.forEach(j => {
      const lat = j.location?.lat || (minLat + maxLat) / 2;
      const lng = j.location?.lng || (minLng + maxLng) / 2;
      result[j.junctionId] = {
        x: padding + ((lng - minLng) / spanLng) * (dimensions.width - 2 * padding),
        y: padding + ((maxLat - lat) / spanLat) * (dimensions.height - 2 * padding),
      };
    });
    return result;
  }, [junctions, dimensions])();

  const getCongColor = (ratio: number) => {
    if (ratio > 1.0) return "#ef4444";
    if (ratio > 0.85) return "#f97316";
    if (ratio > 0.6) return "#eab308";
    if (ratio > 0.3) return "#22c55e";
    return "#06b6d4";
  };

  const getNodeRadius = (jid: string) => 14 + (congestionData[jid] || 0) * 10;

  const selectedJunctionData = selectedJunction ? junctions.find(j => j.junctionId === selectedJunction) : null;

  return (
    <div ref={containerRef} className="relative">
      <svg width={dimensions.width} height={dimensions.height} className="bg-[#060e1a]" style={{ minHeight: 450 }}>
        <defs>
          <filter id="glow"><feGaussianBlur stdDeviation="3" result="coloredBlur" /><feMerge><feMergeNode in="coloredBlur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
          {["green", "yellow", "orange", "red", "cyan", "default"].map(c => {
            const colors: Record<string, string> = { green: "#22c55e", yellow: "#eab308", orange: "#f97316", red: "#ef4444", cyan: "#06b6d4", default: "#1e3a5f" };
            return (
              <marker key={c} id={`arrow-${c}`} viewBox="0 0 10 6" refX="10" refY="3" markerWidth="10" markerHeight="6" orient="auto">
                <path d={`M0,0 L10,3 L0,6`} fill={colors[c]} />
              </marker>
            );
          })}
        </defs>

        {/* Grid */}
        <g opacity="0.06">
          {Array.from({ length: Math.ceil(dimensions.width / 50) }).map((_, i) => (
            <line key={`vg${i}`} x1={i * 50} y1={0} x2={i * 50} y2={dimensions.height} stroke="#0ea5e9" strokeWidth={0.5} />
          ))}
          {Array.from({ length: Math.ceil(dimensions.height / 50) }).map((_, i) => (
            <line key={`hg${i}`} x1={0} y1={i * 50} x2={dimensions.width} y2={i * 50} stroke="#0ea5e9" strokeWidth={0.5} />
          ))}
        </g>

        {/* Edges */}
        {connections.map((conn, idx) => {
          const fromPos = positions[conn.fromJunctionId];
          const toPos = positions[conn.toJunctionId];
          if (!fromPos || !toPos) return null;

          const edgeKey = `${conn.fromJunctionId}->${conn.toJunctionId}`;
          const ec = edgeCongestion[edgeKey];
          const ratio = ec?.congestionRatio || 0;
          const color = getCongColor(ratio);
          const isSelected = selectedEdge === edgeKey;
          const strokeWidth = isSelected ? 4 : 1.5 + ratio * 3;

          const dx = toPos.x - fromPos.x;
          const dy = toPos.y - fromPos.y;
          const len = Math.sqrt(dx * dx + dy * dy) || 1;
          const nodeR = getNodeRadius(conn.toJunctionId);
          const startNodeR = getNodeRadius(conn.fromJunctionId);
          const endX = toPos.x - (dx / len) * (nodeR + 5);
          const endY = toPos.y - (dy / len) * (nodeR + 5);
          const startX = fromPos.x + (dx / len) * (startNodeR + 2);
          const startY = fromPos.y + (dy / len) * (startNodeR + 2);
          const arrowColor = ratio > 1.0 ? "red" : ratio > 0.85 ? "orange" : ratio > 0.6 ? "yellow" : ratio > 0.3 ? "green" : "cyan";

          return (
            <g key={`edge-${idx}`}>
              {isSelected && <line x1={startX} y1={startY} x2={endX} y2={endY} stroke={color} strokeWidth={strokeWidth + 4} opacity={0.3} strokeLinecap="round" />}
              <line
                x1={startX} y1={startY} x2={endX} y2={endY}
                stroke={color} strokeWidth={strokeWidth}
                markerEnd={`url(#arrow-${arrowColor})`}
                className="cursor-pointer transition-all duration-300"
                opacity={isSelected ? 1 : 0.7}
                onClick={() => onSelectEdge(isSelected ? null : edgeKey)}
              />
              {ec && ec.currentFlow > 0 && (
                <text x={(startX + endX) / 2} y={(startY + endY) / 2 - 8} fill={color} fontSize={10} textAnchor="middle" fontWeight="bold" className="pointer-events-none select-none">
                  {ec.currentFlow.toFixed(0)} PCU
                </text>
              )}
              {ec && ec.currentFlow > 0 && (
                <circle r={2.5} fill={color} opacity={0.9}>
                  <animateMotion dur={`${Math.max(2, 8 - ratio * 5)}s`} repeatCount="indefinite" path={`M${startX},${startY} L${endX},${endY}`} />
                </circle>
              )}
            </g>
          );
        })}

        {/* Nodes */}
        {junctions.map(j => {
          const pos = positions[j.junctionId];
          if (!pos) return null;
          const cong = congestionData[j.junctionId] || 0;
          const nodeColor = getCongColor(cong);
          const r = getNodeRadius(j.junctionId);
          const isSelected = selectedJunction === j.junctionId;
          const isHovered = hoveredNode === j.junctionId;

          return (
            <g key={j.junctionId}>
              {cong > 0.6 && (
                <circle cx={pos.x} cy={pos.y} r={r + 6} fill="none" stroke={nodeColor} strokeWidth={1.5} opacity={0.4}>
                  <animate attributeName="r" from={r + 2} to={r + 14} dur="2s" repeatCount="indefinite" />
                  <animate attributeName="opacity" from="0.6" to="0" dur="2s" repeatCount="indefinite" />
                </circle>
              )}
              {isSelected && (
                <circle cx={pos.x} cy={pos.y} r={r + 4} fill="none" stroke="#0ea5e9" strokeWidth={2.5} strokeDasharray="4 2">
                  <animateTransform attributeName="transform" type="rotate" from={`0 ${pos.x} ${pos.y}`} to={`360 ${pos.x} ${pos.y}`} dur="10s" repeatCount="indefinite" />
                </circle>
              )}
              <circle
                cx={pos.x} cy={pos.y} r={isHovered ? r + 2 : r}
                fill={nodeColor} fillOpacity={0.25} stroke={nodeColor} strokeWidth={isSelected ? 3 : 2}
                className="cursor-pointer transition-all duration-300"
                filter={isSelected || isHovered ? "url(#glow)" : undefined}
                onClick={() => onSelectJunction(isSelected ? null : j.junctionId)}
                onMouseEnter={() => setHoveredNode(j.junctionId)}
                onMouseLeave={() => setHoveredNode(null)}
              />
              <text x={pos.x} y={pos.y + 1} fill="#ffffff" fontSize={9} fontWeight="bold" textAnchor="middle" dominantBaseline="middle" className="pointer-events-none select-none">
                {j.junctionId.replace("J00", "J")}
              </text>
              <text x={pos.x} y={pos.y + r + 14} fill="#94a3b8" fontSize={10} textAnchor="middle" className="pointer-events-none select-none">
                {j.name.length > 18 ? j.name.substring(0, 16) + "\u2026" : j.name}
              </text>
              {cong > 0 && (
                <text x={pos.x} y={pos.y - r - 6} fill={nodeColor} fontSize={10} fontWeight="bold" textAnchor="middle" className="pointer-events-none select-none">
                  {(cong * 100).toFixed(0)}%
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Selected Junction Info */}
      {selectedJunction && selectedJunctionData && (
        <div className="absolute top-4 right-4 bg-[#0f2847]/95 backdrop-blur-sm border border-[#1e3a5f] rounded-xl p-4 w-72 shadow-xl">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-[#f0f4f8] font-bold text-sm">{selectedJunctionData.name}</h3>
            <button onClick={() => onSelectJunction(null)} className="text-[#94a3b8] hover:text-[#f0f4f8]"><X className="w-4 h-4" /></button>
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between"><span className="text-[#94a3b8]">ID</span><span className="text-[#f0f4f8]">{selectedJunctionData.junctionId}</span></div>
            <div className="flex justify-between"><span className="text-[#94a3b8]">Status</span><span className="text-[#0ea5e9]">{selectedJunctionData.status}</span></div>
            <div className="flex justify-between"><span className="text-[#94a3b8]">Mode</span><span className="text-[#f0f4f8]">{selectedJunctionData.mode}</span></div>
            <div className="flex justify-between"><span className="text-[#94a3b8]">Cameras</span><span className="text-[#f0f4f8]">{selectedJunctionData.cameras?.length || 0}</span></div>
            <div className="flex justify-between"><span className="text-[#94a3b8]">Connections</span><span className="text-[#f0f4f8]">{selectedJunctionData.connectedJunctions?.length || 0}</span></div>
            <div className="flex justify-between">
              <span className="text-[#94a3b8]">Congestion</span>
              <span style={{ color: getCongColor(congestionData[selectedJunction] || 0) }} className="font-bold">
                {((congestionData[selectedJunction] || 0) * 100).toFixed(0)}%
              </span>
            </div>
            {selectedJunctionData.connectedJunctions?.length > 0 && (
              <>
                <hr className="border-[#1e3a5f]" />
                <span className="text-[#94a3b8] font-medium">Connected To:</span>
                {selectedJunctionData.connectedJunctions.map((c, ci) => (
                  <div key={ci} className="flex justify-between pl-2">
                    <span className="text-[#0ea5e9]">{junctions.find(j => j.junctionId === c.junctionId)?.name || c.junctionId}</span>
                    <span className="text-[#94a3b8]">{c.direction} &bull; {(c.distance / 1000).toFixed(1)}km</span>
                  </div>
                ))}
              </>
            )}
          </div>
        </div>
      )}

      {/* Selected Edge Info */}
      {selectedEdge && (() => {
        const [from, to] = selectedEdge.split("->");
        const ec = edgeCongestion[selectedEdge];
        const conn = connections.find(c => c.fromJunctionId === from && c.toJunctionId === to);
        return (
          <div className="absolute bottom-4 left-4 bg-[#0f2847]/95 backdrop-blur-sm border border-[#1e3a5f] rounded-xl p-4 w-80 shadow-xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[#f0f4f8] font-bold text-sm flex items-center gap-1"><Route className="w-4 h-4 text-[#0ea5e9]" /> Connection</h3>
              <button onClick={() => onSelectEdge(null)} className="text-[#94a3b8] hover:text-[#f0f4f8]"><X className="w-4 h-4" /></button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex items-center gap-2 text-[#f0f4f8]">
                <span>{junctions.find(j => j.junctionId === from)?.name || from}</span>
                <ArrowRight className="w-3 h-3 text-[#0ea5e9]" />
                <span>{junctions.find(j => j.junctionId === to)?.name || to}</span>
              </div>
              {conn && (
                <>
                  <div className="flex justify-between"><span className="text-[#94a3b8]">Distance</span><span className="text-[#f0f4f8]">{(conn.distance / 1000).toFixed(1)} km</span></div>
                  <div className="flex justify-between"><span className="text-[#94a3b8]">Direction</span><span className="text-[#f0f4f8]">{conn.direction}</span></div>
                  <div className="flex justify-between"><span className="text-[#94a3b8]">Travel Time</span><span className="text-[#f0f4f8]">{Math.round(conn.estimatedTravelTime / 60)} min</span></div>
                </>
              )}
              {ec && (
                <>
                  <hr className="border-[#1e3a5f]" />
                  <div className="flex justify-between"><span className="text-[#94a3b8]">Current Flow</span><span className="text-[#f0f4f8]">{ec.currentFlow.toFixed(1)} PCU</span></div>
                  <div className="flex justify-between"><span className="text-[#94a3b8]">Capacity</span><span className="text-[#f0f4f8]">{ec.capacity} PCU/h</span></div>
                  <div className="flex justify-between"><span className="text-[#94a3b8]">Congestion</span><span style={{ color: getCongColor(ec.congestionRatio) }} className="font-bold">{(ec.congestionRatio * 100).toFixed(0)}%</span></div>
                  <div className="flex justify-between"><span className="text-[#94a3b8]">Level</span><span style={{ color: getCongColor(ec.congestionRatio) }} className="font-bold">{ec.level}</span></div>
                  <div className="w-full bg-[#1a3a5c] rounded-full h-2 mt-1">
                    <div className="h-2 rounded-full transition-all" style={{ width: `${Math.min(100, ec.congestionRatio * 100)}%`, backgroundColor: getCongColor(ec.congestionRatio) }} />
                  </div>
                </>
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}


// ════════════════════════════════════════════════════════════════════════════════
// Junction Decision Card
// ════════════════════════════════════════════════════════════════════════════════
function JunctionDecisionCard({ decision, getColor }: { decision: any; getColor: (r: number) => string }) {
  const [expanded, setExpanded] = useState(false);

  const actionColors: Record<string, string> = {
    CRITICAL_INTERVENTION: "bg-red-500/20 text-red-400 border-red-500/30",
    EXTEND_GREEN: "bg-orange-500/20 text-orange-400 border-orange-500/30",
    ADAPTIVE: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
    REDUCE_CYCLE: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    NORMAL: "bg-green-500/20 text-green-400 border-green-500/30",
  };

  const actionIcons: Record<string, any> = {
    CRITICAL_INTERVENTION: <AlertTriangle className="w-4 h-4" />,
    EXTEND_GREEN: <Zap className="w-4 h-4" />,
    ADAPTIVE: <Settings className="w-4 h-4" />,
    REDUCE_CYCLE: <TrendingDown className="w-4 h-4" />,
    NORMAL: <CheckCircle className="w-4 h-4" />,
  };

  return (
    <div className={`bg-[#0f2847] border rounded-xl overflow-hidden ${decision.action === "CRITICAL_INTERVENTION" ? "border-red-500/40" : "border-[#1e3a5f]"}`}>
      <div className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-[#f0f4f8] font-bold">{decision.name}</h3>
            <span className="text-[#94a3b8] text-xs">{decision.junctionId}</span>
          </div>
          <span className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${actionColors[decision.action] || actionColors.NORMAL}`}>
            {actionIcons[decision.action] || <CheckCircle className="w-4 h-4" />}
            {decision.action.replace(/_/g, " ")}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-3">
          <div className="bg-[#1a3a5c]/50 rounded-lg p-2 text-center">
            <span className="text-[#94a3b8] text-[10px] block">Congestion</span>
            <span className="text-lg font-bold" style={{ color: getColor(decision.congestionRatio) }}>
              {(decision.congestionRatio * 100).toFixed(0)}%
            </span>
          </div>
          <div className="bg-[#1a3a5c]/50 rounded-lg p-2 text-center">
            <span className="text-[#94a3b8] text-[10px] block">Current PCU</span>
            <span className="text-lg font-bold text-[#f0f4f8]">{decision.currentPCU.toFixed(0)}</span>
          </div>
          <div className="bg-[#1a3a5c]/50 rounded-lg p-2 text-center">
            <span className="text-[#94a3b8] text-[10px] block">Predicted</span>
            <span className="text-lg font-bold text-[#0ea5e9]">{decision.predictedDemand.toFixed(0)}</span>
          </div>
        </div>

        <div className="flex items-center gap-2 mb-3">
          <span className="text-[#94a3b8] text-xs">Trend:</span>
          <span className={`text-xs font-bold flex items-center gap-1 ${
            decision.trendDirection === "INCREASING" ? "text-red-400" : decision.trendDirection === "DECREASING" ? "text-green-400" : "text-[#94a3b8]"
          }`}>
            {decision.trendDirection === "INCREASING" ? <TrendingUp className="w-3 h-3" /> : decision.trendDirection === "DECREASING" ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
            {decision.trendDirection}
          </span>
          <span className="text-[#94a3b8] text-xs ml-auto">Next 30min: <span className="text-[#f0f4f8]">{decision.predictedDemandNext30min.toFixed(0)} PCU</span></span>
        </div>

        {decision.actionDetails && decision.actionDetails.length > 0 && (
          <div className="space-y-1 mb-3">
            {decision.actionDetails.map((detail: string, i: number) => (
              <div key={i} className="flex items-start gap-1.5 text-xs text-[#94a3b8]">
                <Lightbulb className="w-3 h-3 text-yellow-400 mt-0.5 flex-shrink-0" />
                <span>{detail}</span>
              </div>
            ))}
          </div>
        )}

        <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center justify-center gap-1 text-xs text-[#0ea5e9] hover:text-[#0ea5e9]/80 pt-1">
          {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          {expanded ? "Less" : "Details"}
        </button>
      </div>

      {expanded && (
        <div className="border-t border-[#1e3a5f] p-4 space-y-3">
          {Object.keys(decision.upstreamFlow || {}).length > 0 && (
            <div>
              <span className="text-[#94a3b8] text-xs font-medium block mb-1">Upstream Flow (arriving PCU):</span>
              <div className="grid grid-cols-2 gap-1">
                {Object.entries(decision.upstreamFlow).map(([uid, pcu]) => (
                  <div key={uid} className="flex justify-between text-xs bg-[#1a3a5c]/30 rounded px-2 py-1">
                    <span className="text-[#0ea5e9]">{uid}</span>
                    <span className="text-[#f0f4f8]">{(pcu as number).toFixed(1)} PCU</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {Object.keys(decision.currentCounts || {}).length > 0 && (
            <div>
              <span className="text-[#94a3b8] text-xs font-medium block mb-1">Direction Counts:</span>
              <div className="grid grid-cols-2 gap-1">
                {Object.entries(decision.currentCounts).map(([dir, cnt]) => (
                  <div key={dir} className="flex justify-between text-xs bg-[#1a3a5c]/30 rounded px-2 py-1">
                    <span className="text-[#94a3b8]">{dir}</span>
                    <span className="text-[#f0f4f8]">{(cnt as number).toFixed(1)} PCU</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {decision.optimizedPhases && decision.optimizedPhases.length > 0 && (
            <div>
              <span className="text-[#94a3b8] text-xs font-medium block mb-1">Optimized Signal Phases:</span>
              <div className="space-y-1">
                {decision.optimizedPhases.map((phase: any, i: number) => (
                  <div key={i} className="flex items-center justify-between text-xs bg-[#1a3a5c]/30 rounded px-2 py-1.5">
                    <span className="text-[#f0f4f8] font-medium">{phase.name || phase.phaseId}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[#94a3b8]">Flow: {phase.flowRatio?.toFixed(3) || "\u2014"}</span>
                      <span className="text-green-400 font-bold">{phase.optimizedDuration}s</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}


// ════════════════════════════════════════════════════════════════════════════════
// OD Matrix Heatmap
// ════════════════════════════════════════════════════════════════════════════════
function ODMatrixView({ matrix, labels, names }: { matrix: number[][]; labels: string[]; names: string[] }) {
  const maxVal = Math.max(...matrix.flat().filter(v => v > 0), 1);

  const getHeatColor = (val: number) => {
    if (val === 0) return "bg-[#0a1628]";
    const ratio = val / maxVal;
    if (ratio > 0.8) return "bg-red-500/80";
    if (ratio > 0.6) return "bg-orange-500/70";
    if (ratio > 0.4) return "bg-yellow-500/60";
    if (ratio > 0.2) return "bg-green-500/50";
    return "bg-cyan-500/30";
  };

  return (
    <div className="p-4 overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className="p-2 text-[#94a3b8] text-xs text-left sticky left-0 bg-[#0f2847] z-10">From / To</th>
            {names.map((name, i) => (
              <th key={i} className="p-2 text-[#0ea5e9] text-[10px] font-bold text-center whitespace-nowrap" style={{ writingMode: "vertical-lr", transform: "rotate(180deg)", minWidth: 40 }}>
                {name.length > 12 ? name.substring(0, 10) + "\u2026" : name}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, ri) => (
            <tr key={ri}>
              <td className="p-2 text-[#f0f4f8] text-xs font-medium whitespace-nowrap sticky left-0 bg-[#0f2847] z-10">
                {names[ri]?.length > 15 ? names[ri].substring(0, 13) + "\u2026" : names[ri]}
              </td>
              {row.map((val, ci) => (
                <td key={ci} className="p-0">
                  <div
                    className={`w-full h-9 flex items-center justify-center text-[10px] font-bold transition-colors ${ri === ci ? "bg-[#1e3a5f]/30" : getHeatColor(val)} ${val > 0 ? "text-white" : "text-[#1e3a5f]"}`}
                    title={`${names[ri]} \u2192 ${names[ci]}: ${val.toFixed(1)} PCU`}
                  >
                    {val > 0 ? val.toFixed(1) : "\u2014"}
                  </div>
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex items-center gap-4 mt-4 text-xs text-[#94a3b8]">
        <span>Flow Intensity:</span>
        <span className="flex items-center gap-1"><span className="w-4 h-3 bg-cyan-500/30 rounded" /> Low</span>
        <span className="flex items-center gap-1"><span className="w-4 h-3 bg-green-500/50 rounded" /> Med</span>
        <span className="flex items-center gap-1"><span className="w-4 h-3 bg-yellow-500/60 rounded" /> High</span>
        <span className="flex items-center gap-1"><span className="w-4 h-3 bg-orange-500/70 rounded" /> V.High</span>
        <span className="flex items-center gap-1"><span className="w-4 h-3 bg-red-500/80 rounded" /> Critical</span>
      </div>
    </div>
  );
}


// ════════════════════════════════════════════════════════════════════════════════
// Demand Forecast Card
// ════════════════════════════════════════════════════════════════════════════════
function DemandForecastCard({ junctionId, name, forecast }: {
  junctionId: string; name: string;
  forecast: { current: number; plus15min: number; plus30min: number; plus60min: number };
}) {
  const values = [forecast.current, forecast.plus15min, forecast.plus30min, forecast.plus60min];
  const maxVal = Math.max(...values, 1);
  const labels = ["Now", "+15m", "+30m", "+60m"];
  const trend = forecast.plus30min > forecast.current * 1.2 ? "INCREASING" : forecast.plus30min < forecast.current * 0.8 ? "DECREASING" : "STABLE";

  return (
    <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4">
      <div className="flex items-center justify-between mb-3">
        <div>
          <h3 className="text-[#f0f4f8] font-bold text-sm">{name}</h3>
          <span className="text-[#94a3b8] text-xs">{junctionId}</span>
        </div>
        <span className={`text-xs font-bold flex items-center gap-1 px-2 py-1 rounded-full ${
          trend === "INCREASING" ? "bg-red-500/20 text-red-400" : trend === "DECREASING" ? "bg-green-500/20 text-green-400" : "bg-[#1a3a5c] text-[#94a3b8]"
        }`}>
          {trend === "INCREASING" ? <TrendingUp className="w-3 h-3" /> : trend === "DECREASING" ? <TrendingDown className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
          {trend}
        </span>
      </div>
      <div className="flex items-end gap-3 h-24 mb-2">
        {values.map((val, i) => (
          <div key={i} className="flex-1 flex flex-col items-center gap-1">
            <span className="text-[10px] text-[#f0f4f8] font-bold">{val.toFixed(0)}</span>
            <div className="w-full rounded-t" style={{
              height: `${Math.max(4, (val / maxVal) * 70)}px`,
              backgroundColor: i === 0 ? "#0ea5e9" : val > forecast.current * 1.2 ? "#ef4444" : val < forecast.current * 0.8 ? "#22c55e" : "#eab308",
            }} />
            <span className="text-[10px] text-[#94a3b8]">{labels[i]}</span>
          </div>
        ))}
      </div>
      <div className="text-[10px] text-[#94a3b8] text-center">
        Predicted traffic demand (PCU)
      </div>
    </div>
  );
}
