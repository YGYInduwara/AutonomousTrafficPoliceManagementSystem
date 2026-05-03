"use client";

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { LoadingSpinner } from "../components/LoadingSpinner";
import { TJunctionDemoPanel } from "../components/TJunctionDemoPanel";
import { JunctionGeoTopologyMap } from "../components/JunctionGeoTopologyMap";
import { AdvancedODMatrix } from "../components/AdvancedODMatrix";
import {
  buildDefaultModuleAssignments,
  ESP_MODULE_IDS,
  EspDemoConfig,
  EspModuleAssignment,
  EspModuleId,
} from "@/lib/traffic/esp32Demo";
import { Direction } from "@/lib/traffic-types";
import {
  Play, Pause, RotateCcw, SkipForward, SkipBack, Activity, Clock, Car,
  ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Network, Brain, Zap,
  AlertTriangle, CheckCircle, Settings, TrendingUp, TrendingDown, Minus,
  ChevronDown, ChevronUp, Info, MapPin, Route, Waves, Target, BarChart3,
  Gauge, Timer, Lightbulb, Shield, Eye, FastForward, Rewind, X, Plus
} from "lucide-react";

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════
interface JunctionData {
  _id: string;
  junctionId: string;
  name: string;
  location: { lat: number; lng: number; address: string };
  connectedJunctions: { junctionId: string; direction: Direction; distance: number; estimatedTravelTime: number }[];
  cameras: any[];
  trafficLights: any[];
  status: string;
  mode: string;
  phaseSequence: any[];
}

interface JunctionState {
  junctionId: string;
  name: string;
  counts: Record<string, number>;
  totalPCU: number;
  congestion: number;
  action: string;
  optimizedPhases: any[];
  throughput: Record<string, number>;
  upstreamFlow: Record<string, number>;
}

interface TimelineStep {
  step: number;
  time: string;
  timeISO: string;
  minutesElapsed: number;
  networkCongestion: {
    nodeCongestion: Record<string, number>;
    edgeCongestion: Record<string, any>;
    bottlenecks: any[];
    networkAvgCongestion: number;
  };
  junctionStates: Record<string, JunctionState>;
  optimalRoutes: Record<string, any>;
  odMatrix: { matrix: number[][]; labels: string[]; nodeNames: string[] };
  congestionWaves: any[];
}

interface SimulationResult {
  success: boolean;
  simulationParams: { steps: number; stepIntervalMin: number; totalDurationMin: number };
  timeline: TimelineStep[];
  finalState: any;
  summary: {
    initialTotalPCU: number;
    finalTotalPCU: number;
    peakCongestion: number;
    peakStep: number;
    avgCongestionOverTime: number[];
    actionCounts: Record<string, number>;
    totalBottlenecksDetected: number;
    totalWavesDetected: number;
  };
  greenWaveCorridors: any[];
}

type LightStateColor = "red" | "yellow" | "green";

interface EspJunctionPlan {
  junctionId: string;
  name: string;
  counts: Record<string, number>;
  neighborIncoming: Record<string, number>;
  cycleTime: number;
  recommendedPhaseName: string;
  recommendedDirections: string[];
  greenTime: number;
  yellowTime: number;
  allRedTime: number;
}

interface EspDemoData {
  config: EspDemoConfig;
  moduleStates: Record<EspModuleId, LightStateColor>;
  hardware: {
    endpoint: string;
    pollIntervalMs: number;
    responseShape: Record<EspModuleId, LightStateColor>;
  };
  junctionPlans: EspJunctionPlan[];
  travel: {
    distanceKm: number;
    travelTimeSeconds: number;
    hasDirectConnection: boolean;
  };
}

type SimTab = "timeline" | "network" | "decisions" | "analytics";

const DIRECTIONS = ["NORTH", "SOUTH", "EAST", "WEST"] as const;
const DIR_ICONS: Record<string, any> = {
  NORTH: <ArrowUp className="w-4 h-4" />,
  SOUTH: <ArrowDown className="w-4 h-4" />,
  EAST: <ArrowRight className="w-4 h-4" />,
  WEST: <ArrowLeft className="w-4 h-4" />,
};
const DIR_COLORS: Record<string, string> = {
  NORTH: "#3b82f6", SOUTH: "#22c55e", EAST: "#f59e0b", WEST: "#ef4444",
};

// ════════════════════════════════════════════════════════════════════════════
// PRESETS
// ════════════════════════════════════════════════════════════════════════════
interface ScenarioPreset {
  name: string;
  icon: string;
  description: string;
  counts: Record<string, number>;
  steps: number;
  interval: number;
}

const PRESETS: ScenarioPreset[] = [
  { name: "Morning Rush", icon: "🌅", description: "Heavy inbound, moderate outbound", counts: { NORTH: 45, SOUTH: 35, EAST: 25, WEST: 20 }, steps: 12, interval: 5 },
  { name: "Evening Peak", icon: "🌆", description: "Heavy outbound commute", counts: { NORTH: 20, SOUTH: 30, EAST: 50, WEST: 45 }, steps: 12, interval: 5 },
  { name: "Night Time", icon: "🌙", description: "Low traffic all directions", counts: { NORTH: 3, SOUTH: 2, EAST: 4, WEST: 2 }, steps: 12, interval: 5 },
  { name: "Accident Scenario", icon: "⚠️", description: "One direction blocked, overflow", counts: { NORTH: 60, SOUTH: 5, EAST: 40, WEST: 35 }, steps: 20, interval: 3 },
  { name: "Special Event", icon: "🎉", description: "Mass exodus from one direction", counts: { NORTH: 10, SOUTH: 70, EAST: 15, WEST: 10 }, steps: 15, interval: 5 },
  { name: "Balanced Load", icon: "⚖️", description: "Equal traffic all directions", counts: { NORTH: 25, SOUTH: 25, EAST: 25, WEST: 25 }, steps: 12, interval: 5 },
];

// ════════════════════════════════════════════════════════════════════════════
// MAIN PAGE
// ════════════════════════════════════════════════════════════════════════════
export default function SimulationPage() {
  const [junctions, setJunctions] = useState<JunctionData[]>([]);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [result, setResult] = useState<SimulationResult | null>(null);
  const [activeTab, setActiveTab] = useState<SimTab>("timeline");

  // Setup state
  const [counts, setCounts] = useState<Record<string, number>>({ NORTH: 25, SOUTH: 20, EAST: 15, WEST: 10 });
  const [steps, setSteps] = useState(12);
  const [stepInterval, setStepInterval] = useState(5);
  const [selectedJunctionId, setSelectedJunctionId] = useState<string | null>(null);
  const [customCounts, setCustomCounts] = useState<Record<string, Record<string, number>>>({});
  const [espDemoPrimaryId, setEspDemoPrimaryId] = useState("");
  const [espDemoSecondaryId, setEspDemoSecondaryId] = useState("");
  const [espDemoSpeedKmh, setEspDemoSpeedKmh] = useState(40);
  const [espDemoCounts, setEspDemoCounts] = useState<Record<string, Record<string, number>>>({});
  const [espModuleAssignments, setEspModuleAssignments] = useState<EspModuleAssignment[]>([]);
  const [espDemoLoading, setEspDemoLoading] = useState(false);
  const [espDemoResult, setEspDemoResult] = useState<EspDemoData | null>(null);

  // Map selection state
  const [selectedMapJunction, setSelectedMapJunction] = useState<string | null>(null);
  const [selectedMapEdge, setSelectedMapEdge] = useState<string | null>(null);

  // Timeline playback state
  const [currentStep, setCurrentStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [playSpeed, setPlaySpeed] = useState(1);
  const playRef = useRef<NodeJS.Timeout | null>(null);
  const espDemoHydratedRef = useRef(false);

  // ── Fetch junctions ──
  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/traffic/junctions");
        if (res.ok) {
          const data = await res.json();
          setJunctions(data.data || []);
        }
      } catch (err) {
        console.error("Failed to fetch junctions:", err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const selectedPrimaryJunction = useMemo(
    () => junctions.find(junction => junction.junctionId === espDemoPrimaryId) || null,
    [junctions, espDemoPrimaryId]
  );
  const selectedSecondaryJunction = useMemo(
    () => junctions.find(junction => junction.junctionId === espDemoSecondaryId) || null,
    [junctions, espDemoSecondaryId]
  );

  useEffect(() => {
    if (junctions.length < 2) {
      return;
    }

    setEspDemoPrimaryId(prev => prev || junctions[0].junctionId);
    setEspDemoSecondaryId(prev => {
      if (prev) {
        return prev;
      }

      return junctions.find(junction => junction.junctionId !== (espDemoPrimaryId || junctions[0].junctionId))?.junctionId || "";
    });
  }, [junctions, espDemoPrimaryId]);

  useEffect(() => {
    if (!junctions.length || espDemoHydratedRef.current) {
      return;
    }

    espDemoHydratedRef.current = true;

    (async () => {
      try {
        const res = await fetch("/api/traffic/esp-demo");
        if (!res.ok) {
          return;
        }

        const data = await res.json();
        const existing = data.data;
        if (!existing?.config) {
          return;
        }

        setEspDemoPrimaryId(existing.config.primaryJunctionId);
        setEspDemoSecondaryId(existing.config.secondaryJunctionId);
        setEspDemoSpeedKmh(existing.config.avgSpeedKmh || 40);
        setEspModuleAssignments(existing.config.moduleAssignments || []);
      } catch (error) {
        console.error("Failed to hydrate ESP demo:", error);
      }
    })();
  }, [junctions]);

  useEffect(() => {
    if (!selectedPrimaryJunction || !selectedSecondaryJunction || espDemoPrimaryId === espDemoSecondaryId) {
      return;
    }

    setEspDemoCounts(prev => ({
      ...prev,
      [espDemoPrimaryId]: prev[espDemoPrimaryId] || { ...counts },
      [espDemoSecondaryId]: prev[espDemoSecondaryId] || { ...counts },
    }));

    setEspModuleAssignments(prev => {
      const samePair = prev.length === ESP_MODULE_IDS.length && prev.every(assignment => {
        if (["m1", "m2", "m3"].includes(assignment.moduleId)) {
          return assignment.junctionId === espDemoPrimaryId;
        }

        return assignment.junctionId === espDemoSecondaryId;
      });

      if (samePair) {
        return prev.map(assignment => ({
          ...assignment,
          label: `${getJunctionName(assignment.junctionId)} ${assignment.direction}`,
        }));
      }

      return buildDefaultModuleAssignments(selectedPrimaryJunction, selectedSecondaryJunction);
    });
  }, [selectedPrimaryJunction, selectedSecondaryJunction, espDemoPrimaryId, espDemoSecondaryId, counts]);

  // ── Playback ──
  useEffect(() => {
    if (playing && result) {
      playRef.current = setInterval(() => {
        setCurrentStep(prev => {
          const next = prev + 1;
          if (next >= result.timeline.length) {
            setPlaying(false);
            return prev;
          }
          return next;
        });
      }, 1500 / playSpeed);
    }
    return () => { if (playRef.current) clearInterval(playRef.current); };
  }, [playing, playSpeed, result]);

  // ── Run Simulation ──
  const handleRunSimulation = async () => {
    setSimulating(true);
    setResult(null);
    setCurrentStep(0);
    setPlaying(false);

    try {
      // Build initial counts per junction
      const initialCounts: Record<string, Record<string, number>> = {};
      for (const j of junctions) {
        const custom = customCounts[j.junctionId];
        initialCounts[j.junctionId] = custom || { ...counts };
      }

      const res = await fetch("/api/traffic/simulate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ initialCounts, steps, stepInterval }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          setResult(data);
          setActiveTab("timeline");
        }
      }
    } catch (err) {
      console.error("Simulation failed:", err);
    } finally {
      setSimulating(false);
    }
  };

  const handlePreset = (preset: ScenarioPreset) => {
    setCounts({ ...preset.counts });
    setSteps(preset.steps);
    setStepInterval(preset.interval);
    setCustomCounts({});
    setResult(null);
  };

  const handleReset = () => {
    setCounts({ NORTH: 0, SOUTH: 0, EAST: 0, WEST: 0 });
    setCustomCounts({});
    setResult(null);
    setCurrentStep(0);
    setPlaying(false);
  };

  const handleEspCountChange = (junctionId: string, direction: string, value: number) => {
    setEspDemoCounts(prev => ({
      ...prev,
      [junctionId]: {
        ...(prev[junctionId] || { ...counts }),
        [direction]: value,
      },
    }));
  };

  const handleEspDirectionChange = (moduleId: EspModuleId, direction: string) => {
    setEspModuleAssignments(prev => prev.map(assignment => {
      if (assignment.moduleId !== moduleId) {
        return assignment;
      }

      return {
        ...assignment,
        direction: direction as any,
        label: `${getJunctionName(assignment.junctionId)} ${direction}`,
      };
    }));
  };

  const handleRunEspDemo = async () => {
    if (!selectedPrimaryJunction || !selectedSecondaryJunction || espDemoPrimaryId === espDemoSecondaryId) {
      return;
    }

    setEspDemoLoading(true);

    try {
      const payload = {
        primaryJunctionId: espDemoPrimaryId,
        secondaryJunctionId: espDemoSecondaryId,
        avgSpeedKmh: espDemoSpeedKmh,
        countsByJunction: {
          [espDemoPrimaryId]: espDemoCounts[espDemoPrimaryId] || { ...counts },
          [espDemoSecondaryId]: espDemoCounts[espDemoSecondaryId] || { ...counts },
        },
        moduleAssignments: espModuleAssignments,
      };

      const res = await fetch("/api/traffic/esp-demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        throw new Error(`ESP demo failed with ${res.status}`);
      }

      const data = await res.json();
      if (data.success) {
        setEspDemoResult(data.data);
      }
    } catch (error) {
      console.error("ESP demo activation failed:", error);
    } finally {
      setEspDemoLoading(false);
    }
  };

  // ── Current timeline step ──
  const step = result?.timeline[currentStep] || null;
  const total = DIRECTIONS.reduce((s, d) => s + (counts[d] || 0), 0);
  const getJunctionName = (jid: string) => junctions.find(j => j.junctionId === jid)?.name || jid;
  const espResponsePreview = espDemoResult?.moduleStates || ESP_MODULE_IDS.reduce((acc, moduleId) => {
    acc[moduleId] = "red";
    return acc;
  }, {} as Record<EspModuleId, LightStateColor>);

  if (loading) return <div className="flex items-center justify-center min-h-screen"><LoadingSpinner text="Loading junctions..." /></div>;

  return (
    <div className="space-y-6 rounded-3xl border border-[#123356] bg-[radial-gradient(circle_at_top_left,_rgba(14,165,233,0.2),_transparent_36%),radial-gradient(circle_at_bottom_right,_rgba(251,146,60,0.14),_transparent_34%),linear-gradient(180deg,#050d1a_0%,#081426_46%,#050d1a_100%)] p-4 md:p-6">
      {/* Header */}
      <div className="rounded-2xl border border-[#204973] bg-[#081425]/90 p-5 md:p-6">
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#2e5d8a] bg-[#0e2a45] px-3 py-1 text-[11px] font-semibold tracking-[0.08em] text-[#7dd3fc] uppercase">
              <Gauge className="h-3.5 w-3.5" /> Adaptive Signal Lab
            </div>
            <h1 className="mt-3 text-3xl md:text-4xl font-black text-[#ecfeff] leading-tight flex items-center gap-3">
              <Brain className="w-8 h-8 text-[#22d3ee]" />
              Traffic Simulation Control Room
            </h1>
            <p className="text-[#9fb5cc] mt-2 max-w-3xl">
              Real-time network simulation, AI-driven timing decisions, and live T-junction phase choreography with automatic ESP32 state sync.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-2 min-w-[210px]">
            <div className="rounded-xl border border-[#29537a] bg-[#0a1b30] p-3 text-center">
              <div className="text-[10px] uppercase tracking-wide text-[#7ea3c6]">Junctions</div>
              <div className="text-2xl font-extrabold text-[#67e8f9]">{junctions.length}</div>
            </div>
            <div className="rounded-xl border border-[#29537a] bg-[#0a1b30] p-3 text-center">
              <div className="text-[10px] uppercase tracking-wide text-[#7ea3c6]">Default Span</div>
              <div className="text-2xl font-extrabold text-[#fbbf24]">{steps * stepInterval}m</div>
            </div>
            <div className="col-span-2 rounded-xl border border-[#29537a] bg-[#0a1b30] p-3 text-center">
              <div className="text-[10px] uppercase tracking-wide text-[#7ea3c6]">Runtime Status</div>
              <div className="mt-1 text-sm font-semibold text-[#d1e5fa] flex items-center justify-center gap-2">
                <Activity className={`h-4 w-4 ${simulating ? "animate-pulse text-[#22d3ee]" : "text-[#94a3b8]"}`} />
                {simulating ? "Simulation In Progress" : result ? "Result Snapshot Ready" : "Ready to Run"}
              </div>
            </div>
          </div>
        </div>

        {result && (
          <div className="mt-4 flex items-center gap-2 text-sm text-[#a8bdd4]">
            <Timer className="w-4 h-4 text-[#67e8f9]" />
            Simulated {result.simulationParams.totalDurationMin} minutes across {junctions.length} junctions
          </div>
        )}
      </div>

      {/* ════════ T-JUNCTION STANDALONE DEMO ════════ */}
      <div className="rounded-2xl border border-[#2a4f73] bg-[#08182a]/90 p-4 md:p-6 shadow-[0_20px_60px_rgba(4,12,22,0.45)]">
        <TJunctionDemoPanel />
      </div>

      {/* ════════ SETUP PANEL (before running) ════════ */}
      {!result && (
        <div className="space-y-6">
          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6 space-y-6">
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div>
                <h2 className="text-[#f0f4f8] font-bold text-xl flex items-center gap-2">
                  <Lightbulb className="w-5 h-5 text-[#f97316]" />
                  ESP32 Two-Junction Demo Mode
                </h2>
                <p className="text-sm text-[#94a3b8] mt-1 max-w-3xl">
                  Pick two junctions, set manual vehicle input for each direction, compute travel time between them, and push live light states to <span className="text-[#0ea5e9] font-semibold">/api/traffic-status</span> for your ESP32 board.
                </p>
              </div>
              <div className="px-3 py-2 rounded-lg bg-[#1a3a5c] border border-[#1e3a5f] text-xs text-[#94a3b8]">
                Poll every {espDemoResult?.hardware.pollIntervalMs || 2000} ms
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              <div>
                <label className="text-[#94a3b8] text-xs block mb-2">Primary Junction</label>
                <select
                  value={espDemoPrimaryId}
                  onChange={e => setEspDemoPrimaryId(e.target.value)}
                  className="w-full px-3 py-3 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] text-sm focus:outline-none focus:border-[#0ea5e9]"
                >
                  {junctions.map(junction => (
                    <option key={junction.junctionId} value={junction.junctionId}>{junction.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[#94a3b8] text-xs block mb-2">Secondary Junction</label>
                <select
                  value={espDemoSecondaryId}
                  onChange={e => setEspDemoSecondaryId(e.target.value)}
                  className="w-full px-3 py-3 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] text-sm focus:outline-none focus:border-[#0ea5e9]"
                >
                  {junctions.map(junction => (
                    <option key={junction.junctionId} value={junction.junctionId}>{junction.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[#94a3b8] text-xs block mb-2">Average Travel Speed (km/h)</label>
                <input
                  type="number"
                  min="5"
                  max="120"
                  value={espDemoSpeedKmh}
                  onChange={e => setEspDemoSpeedKmh(Math.max(5, Math.min(120, parseInt(e.target.value) || 40)))}
                  className="w-full px-3 py-3 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] text-sm focus:outline-none focus:border-[#0ea5e9]"
                />
              </div>
            </div>

            {espDemoPrimaryId === espDemoSecondaryId && (
              <div className="px-4 py-3 rounded-lg bg-red-500/10 border border-red-500/30 text-sm text-red-300">
                Select two different junctions. The ESP32 demo only operates on a two-junction pair.
              </div>
            )}

            {selectedPrimaryJunction && selectedSecondaryJunction && espDemoPrimaryId !== espDemoSecondaryId && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <DirectionalCountEditor
                  title={selectedPrimaryJunction.name}
                  counts={espDemoCounts[espDemoPrimaryId] || counts}
                  onChange={(direction, value) => handleEspCountChange(espDemoPrimaryId, direction, value)}
                />
                <DirectionalCountEditor
                  title={selectedSecondaryJunction.name}
                  counts={espDemoCounts[espDemoSecondaryId] || counts}
                  onChange={(direction, value) => handleEspCountChange(espDemoSecondaryId, direction, value)}
                />
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-[#0a1628] border border-[#1e3a5f] rounded-xl p-4 space-y-4">
                <div>
                  <h3 className="text-[#f0f4f8] font-semibold">ESP Module Mapping</h3>
                  <p className="text-xs text-[#64748b] mt-1">Modules `m1-m3` follow the primary junction. `m4-m6` follow the secondary junction.</p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {espModuleAssignments.map(assignment => {
                    const assignmentJunction = junctions.find(junction => junction.junctionId === assignment.junctionId);
                    const directionOptions = assignmentJunction?.trafficLights?.map(light => light.direction) || DIRECTIONS;

                    return (
                      <div key={assignment.moduleId} className="bg-[#1a3a5c]/60 rounded-lg p-3 border border-[#1e3a5f]">
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[#f0f4f8] font-semibold">{assignment.moduleId.toUpperCase()}</span>
                          <span className="text-[10px] text-[#64748b]">{getJunctionName(assignment.junctionId)}</span>
                        </div>
                        <select
                          value={assignment.direction}
                          onChange={e => handleEspDirectionChange(assignment.moduleId, e.target.value)}
                          className="w-full px-3 py-2 bg-[#0f2847] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] text-sm focus:outline-none focus:border-[#0ea5e9]"
                        >
                          {Array.from(new Set(directionOptions)).map(direction => (
                            <option key={direction} value={direction}>{direction}</option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="bg-[#0a1628] border border-[#1e3a5f] rounded-xl p-4 space-y-4">
                <div>
                  <h3 className="text-[#f0f4f8] font-semibold">Endpoint Contract</h3>
                  <p className="text-xs text-[#64748b] mt-1">Your ESP32 can keep polling this exact JSON shape.</p>
                </div>
                <div className="rounded-lg bg-[#020817] border border-[#1e3a5f] p-3 font-mono text-xs text-[#cbd5e1] overflow-x-auto">
                  {`GET /api/traffic-status\n${JSON.stringify(espResponsePreview, null, 2)}`}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {ESP_MODULE_IDS.map(moduleId => (
                    <EspModuleStatusCard
                      key={moduleId}
                      moduleId={moduleId}
                      label={espModuleAssignments.find(assignment => assignment.moduleId === moduleId)?.label || moduleId.toUpperCase()}
                      state={espResponsePreview[moduleId]}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="text-xs text-[#64748b]">
                The demo writes live traffic light state into the two selected junctions and keeps the board polling contract stable.
              </div>
              <button
                onClick={handleRunEspDemo}
                disabled={espDemoLoading || espDemoPrimaryId === espDemoSecondaryId || junctions.length < 2}
                className="px-5 py-3 bg-[#f97316] hover:bg-[#f97316]/80 disabled:opacity-50 text-white rounded-xl font-semibold transition-all flex items-center gap-2"
              >
                {espDemoLoading ? <><div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Activating...</> : <><Route className="w-4 h-4" /> Activate ESP Demo</>}
              </button>
            </div>

            {espDemoResult && (
              <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
                <div className="bg-[#0a1628] border border-[#1e3a5f] rounded-xl p-4 space-y-3">
                  <h3 className="text-[#f0f4f8] font-semibold">Travel Coordination</h3>
                  <MiniStat label="Distance" value={`${espDemoResult.travel.distanceKm.toFixed(2)} km`} color="#0ea5e9" />
                  <MiniStat label="Travel Time" value={`${Math.round(espDemoResult.travel.travelTimeSeconds / 60)} min`} color="#22c55e" />
                  <MiniStat label="Speed" value={`${espDemoResult.config.avgSpeedKmh} km/h`} color="#f97316" />
                  <div className="text-xs text-[#94a3b8]">
                    {espDemoResult.travel.hasDirectConnection ? "Using direct connection distance between the two junctions." : "Using geographic fallback distance because a direct connection was not stored."}
                  </div>
                </div>
                <div className="xl:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
                  {espDemoResult.junctionPlans.map(plan => (
                    <EspJunctionPlanCard key={plan.junctionId} plan={plan} />
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: Vehicle Counts */}
          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
            <h2 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2">
              <Car className="w-5 h-5 text-[#0ea5e9]" />
              Default Vehicle Counts (PCU)
            </h2>
            <p className="text-[#64748b] text-xs mb-4">
              Applied to all junctions unless overridden below
            </p>
            <div className="space-y-4">
              {DIRECTIONS.map(dir => (
                <div key={dir}>
                  <label className="flex items-center gap-2 text-sm mb-1.5">
                    <span style={{ color: DIR_COLORS[dir] }}>{DIR_ICONS[dir]}</span>
                    <span className="text-[#94a3b8]">{dir}</span>
                    <span className="ml-auto text-[#0ea5e9] font-bold">{counts[dir]}</span>
                  </label>
                  <input
                    type="range" min="0" max="80" value={counts[dir]}
                    onChange={e => setCounts(p => ({ ...p, [dir]: parseInt(e.target.value) || 0 }))}
                    className="w-full h-2 bg-[#1e3a5f] rounded-lg appearance-none cursor-pointer accent-[#0ea5e9]"
                  />
                </div>
              ))}
              <div className="bg-[#0ea5e9]/10 border border-[#0ea5e9]/30 rounded-lg p-3 text-center mt-2">
                <span className="text-[#94a3b8] text-sm">Total PCU per junction: </span>
                <span className="text-[#0ea5e9] font-bold text-lg">{total}</span>
              </div>
            </div>

            {/* Simulation Parameters */}
            <div className="mt-6 pt-4 border-t border-[#1e3a5f] space-y-3">
              <h3 className="text-[#f0f4f8] font-semibold text-sm flex items-center gap-2">
                <Settings className="w-4 h-4 text-[#94a3b8]" /> Simulation Parameters
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[#94a3b8] text-xs block mb-1">Steps</label>
                  <input
                    type="number" min="1" max="60" value={steps}
                    onChange={e => setSteps(Math.max(1, Math.min(60, parseInt(e.target.value) || 12)))}
                    className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] text-sm focus:outline-none focus:border-[#0ea5e9]"
                  />
                </div>
                <div>
                  <label className="text-[#94a3b8] text-xs block mb-1">Interval (min)</label>
                  <input
                    type="number" min="1" max="30" value={stepInterval}
                    onChange={e => setStepInterval(Math.max(1, Math.min(30, parseInt(e.target.value) || 5)))}
                    className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] text-sm focus:outline-none focus:border-[#0ea5e9]"
                  />
                </div>
              </div>
              <div className="text-[#64748b] text-xs">
                Total: <span className="text-[#f0f4f8]">{steps * stepInterval} minutes</span> ({steps} steps × {stepInterval} min)
              </div>
            </div>
          </div>

          {/* Center: Scenario Presets + Junction Overrides */}
          <div className="space-y-6">
            {/* Presets */}
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
              <h2 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2">
                <Target className="w-5 h-5 text-[#0ea5e9]" />
                Scenario Presets
              </h2>
              <div className="grid grid-cols-2 gap-2">
                {PRESETS.map(preset => (
                  <button
                    key={preset.name}
                    onClick={() => handlePreset(preset)}
                    className="text-left p-3 bg-[#1a3a5c] hover:bg-[#1e3a5c] border border-[#1e3a5f] hover:border-[#0ea5e9]/50 rounded-lg transition-all group"
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-lg">{preset.icon}</span>
                      <span className="text-[#f0f4f8] text-sm font-semibold group-hover:text-[#0ea5e9]">{preset.name}</span>
                    </div>
                    <p className="text-[#64748b] text-[10px]">{preset.description}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Per-Junction Overrides */}
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
              <h2 className="text-[#f0f4f8] font-bold mb-3 flex items-center gap-2">
                <MapPin className="w-5 h-5 text-[#0ea5e9]" />
                Junction Overrides
              </h2>
              <p className="text-[#64748b] text-xs mb-3">
                Click a junction to set custom initial counts (overrides defaults)
              </p>
              <div className="space-y-2 max-h-[300px] overflow-y-auto">
                {junctions.map(j => {
                  const isCustom = !!customCounts[j.junctionId];
                  return (
                    <div key={j.junctionId}>
                      <button
                        onClick={() => setSelectedJunctionId(selectedJunctionId === j.junctionId ? null : j.junctionId)}
                        className={`w-full text-left px-3 py-2 rounded-lg text-sm flex items-center justify-between transition-colors ${
                          isCustom ? "bg-[#0ea5e9]/10 border border-[#0ea5e9]/30" : "bg-[#1a3a5c] border border-transparent hover:border-[#1e3a5f]"
                        }`}
                      >
                        <span className="text-[#f0f4f8]">{j.name}</span>
                        <div className="flex items-center gap-2">
                          {isCustom && <span className="text-[10px] text-[#0ea5e9] font-bold">CUSTOM</span>}
                          {selectedJunctionId === j.junctionId ? <ChevronUp className="w-3 h-3 text-[#94a3b8]" /> : <ChevronDown className="w-3 h-3 text-[#94a3b8]" />}
                        </div>
                      </button>
                      {selectedJunctionId === j.junctionId && (
                        <div className="mt-2 ml-2 p-3 bg-[#0a1628] rounded-lg border border-[#1e3a5f] space-y-2">
                          {DIRECTIONS.map(dir => (
                            <div key={dir} className="flex items-center gap-2">
                              <span className="w-14 text-xs text-[#94a3b8]">{dir}</span>
                              <input
                                type="range" min="0" max="80"
                                value={customCounts[j.junctionId]?.[dir] ?? counts[dir]}
                                onChange={e => setCustomCounts(prev => ({
                                  ...prev,
                                  [j.junctionId]: { ...(prev[j.junctionId] || { ...counts }), [dir]: parseInt(e.target.value) || 0 }
                                }))}
                                className="flex-1 h-1.5 bg-[#1e3a5f] rounded-lg appearance-none cursor-pointer accent-[#0ea5e9]"
                              />
                              <span className="w-8 text-xs text-[#0ea5e9] font-bold text-right">
                                {customCounts[j.junctionId]?.[dir] ?? counts[dir]}
                              </span>
                            </div>
                          ))}
                          <button
                            onClick={() => setCustomCounts(prev => { const n = { ...prev }; delete n[j.junctionId]; return n; })}
                            className="text-[10px] text-red-400 hover:text-red-300"
                          >
                            Reset to defaults
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Network Preview + Run */}
          <div className="space-y-6">
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl overflow-hidden">
              <div className="p-4 border-b border-[#1e3a5f]">
                <h2 className="text-[#f0f4f8] font-bold flex items-center gap-2">
                  <Network className="w-5 h-5 text-[#0ea5e9]" />
                  Network Preview (Geo Map)
                </h2>
                <p className="text-xs text-[#94a3b8] mt-1">Real map with junction locations & live topology</p>
              </div>
              <div className="relative h-80">
                <JunctionGeoTopologyMap
                  junctions={junctions}
                  connections={junctions.flatMap(j =>
                    (j.connectedJunctions || []).map(c => ({
                      fromJunctionId: j.junctionId,
                      fromJunctionName: j.name,
                      toJunctionId: c.junctionId,
                      toJunctionName: junctions.find(jnc => jnc.junctionId === c.junctionId)?.name || c.junctionId,
                      direction: c.direction,
                      distance: c.distance,
                      estimatedTravelTime: c.estimatedTravelTime,
                    }))
                  )}
                  edgeCongestion={{}}
                  selectedJunction={selectedMapJunction}
                  selectedEdge={selectedMapEdge}
                  onSelectJunction={setSelectedMapJunction}
                  onSelectEdge={setSelectedMapEdge}
                />
              </div>
            </div>

            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3 text-center">
                <div className="bg-[#1a3a5c] rounded-lg p-3">
                  <div className="text-2xl font-bold text-[#0ea5e9]">{junctions.length}</div>
                  <div className="text-[10px] text-[#64748b]">Junctions</div>
                </div>
                <div className="bg-[#1a3a5c] rounded-lg p-3">
                  <div className="text-2xl font-bold text-[#0ea5e9]">{junctions.reduce((s, j) => s + (j.connectedJunctions?.length || 0), 0)}</div>
                  <div className="text-[10px] text-[#64748b]">Connections</div>
                </div>
                <div className="bg-[#1a3a5c] rounded-lg p-3">
                  <div className="text-2xl font-bold text-[#f0f4f8]">{steps}</div>
                  <div className="text-[10px] text-[#64748b]">Steps</div>
                </div>
                <div className="bg-[#1a3a5c] rounded-lg p-3">
                  <div className="text-2xl font-bold text-[#f0f4f8]">{steps * stepInterval}m</div>
                  <div className="text-[10px] text-[#64748b]">Duration</div>
                </div>
              </div>

              <button
                onClick={handleRunSimulation}
                disabled={simulating || total === 0}
                className="w-full px-6 py-4 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 disabled:opacity-50 text-white rounded-xl font-bold text-lg transition-all flex items-center justify-center gap-3 shadow-lg shadow-[#0ea5e9]/20"
              >
                {simulating ? (
                  <><div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin" /> Running Simulation...</>
                ) : (
                  <><Play className="w-6 h-6" /> Run Network Simulation</>
                )}
              </button>
              <button onClick={handleReset} className="w-full px-4 py-2 bg-[#1e3a5f] hover:bg-[#1e3a5f]/80 text-[#94a3b8] rounded-lg text-sm transition-colors flex items-center justify-center gap-2">
                <RotateCcw className="w-4 h-4" /> Reset
              </button>
            </div>
          </div>
          </div>
        </div>
      )}

      {/* ════════ RESULTS PANEL ════════ */}
      {result && (
        <>
          {/* Summary Bar */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-8 gap-3">
            <MiniStat label="Duration" value={`${result.simulationParams.totalDurationMin}m`} color="#0ea5e9" />
            <MiniStat label="Steps" value={result.simulationParams.steps} color="#0ea5e9" />
            <MiniStat label="Initial PCU" value={result.summary.initialTotalPCU.toFixed(0)} color="#22c55e" />
            <MiniStat label="Final PCU" value={result.summary.finalTotalPCU.toFixed(0)} color={result.summary.finalTotalPCU > result.summary.initialTotalPCU ? "#ef4444" : "#22c55e"} />
            <MiniStat label="Peak Congestion" value={`${(result.summary.peakCongestion * 100).toFixed(0)}%`} color={result.summary.peakCongestion > 0.85 ? "#ef4444" : "#eab308"} />
            <MiniStat label="Bottlenecks" value={result.summary.totalBottlenecksDetected} color="#ef4444" />
            <MiniStat label="Waves" value={result.summary.totalWavesDetected} color="#f97316" />
            <MiniStat label="Corridors" value={result.greenWaveCorridors?.length || 0} color="#22c55e" />
          </div>

          {/* Playback Controls */}
          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <button onClick={() => { setCurrentStep(0); setPlaying(false); }} className="p-2 bg-[#1a3a5c] hover:bg-[#1e3a5c] rounded-lg text-[#94a3b8] hover:text-[#f0f4f8] transition-colors" title="Go to start">
                  <Rewind className="w-4 h-4" />
                </button>
                <button onClick={() => setCurrentStep(Math.max(0, currentStep - 1))} className="p-2 bg-[#1a3a5c] hover:bg-[#1e3a5c] rounded-lg text-[#94a3b8] hover:text-[#f0f4f8] transition-colors" title="Previous step" disabled={currentStep === 0}>
                  <SkipBack className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setPlaying(!playing)}
                  className={`p-3 rounded-xl font-semibold transition-all ${playing ? "bg-red-500/20 text-red-400 hover:bg-red-500/30" : "bg-[#0ea5e9] text-white hover:bg-[#0ea5e9]/80"}`}
                >
                  {playing ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
                </button>
                <button onClick={() => setCurrentStep(Math.min(result.timeline.length - 1, currentStep + 1))} className="p-2 bg-[#1a3a5c] hover:bg-[#1e3a5c] rounded-lg text-[#94a3b8] hover:text-[#f0f4f8] transition-colors" title="Next step" disabled={currentStep >= result.timeline.length - 1}>
                  <SkipForward className="w-4 h-4" />
                </button>
                <button onClick={() => { setCurrentStep(result.timeline.length - 1); setPlaying(false); }} className="p-2 bg-[#1a3a5c] hover:bg-[#1e3a5c] rounded-lg text-[#94a3b8] hover:text-[#f0f4f8] transition-colors" title="Go to end">
                  <FastForward className="w-4 h-4" />
                </button>
              </div>

              {/* Speed control */}
              <div className="flex items-center gap-2 text-xs text-[#94a3b8]">
                <span>Speed:</span>
                {[0.5, 1, 2, 4].map(s => (
                  <button key={s} onClick={() => setPlaySpeed(s)} className={`px-2 py-1 rounded text-xs font-bold transition-colors ${playSpeed === s ? "bg-[#0ea5e9] text-white" : "bg-[#1a3a5c] text-[#94a3b8] hover:text-[#f0f4f8]"}`}>
                    {s}x
                  </button>
                ))}
              </div>

              {/* Timeline slider */}
              <div className="flex-1 flex items-center gap-3">
                <span className="text-[#0ea5e9] font-mono text-sm font-bold min-w-[60px]">
                  {step?.time || "00:00"}
                </span>
                <input
                  type="range" min="0" max={result.timeline.length - 1} value={currentStep}
                  onChange={e => { setCurrentStep(parseInt(e.target.value)); setPlaying(false); }}
                  className="flex-1 h-2 bg-[#1e3a5f] rounded-lg appearance-none cursor-pointer accent-[#0ea5e9]"
                />
                <span className="text-[#94a3b8] text-xs font-mono min-w-[80px] text-right">
                  Step {currentStep + 1}/{result.timeline.length}
                </span>
              </div>

              {/* New simulation */}
              <button onClick={() => { setResult(null); setPlaying(false); setCurrentStep(0); }} className="px-3 py-2 bg-[#1a3a5c] hover:bg-[#1e3a5c] rounded-lg text-[#94a3b8] hover:text-[#f0f4f8] text-sm transition-colors flex items-center gap-1">
                <RotateCcw className="w-3 h-3" /> New
              </button>
            </div>

            {/* Congestion timeline bar */}
            <div className="mt-3 flex items-end gap-[2px] h-8">
              {result.summary.avgCongestionOverTime.map((c, i) => (
                <div
                  key={i}
                  className={`flex-1 rounded-t cursor-pointer transition-all ${i === currentStep ? "ring-2 ring-white" : ""}`}
                  style={{ height: `${Math.max(4, c * 100)}%`, backgroundColor: getCongColor(c), opacity: i <= currentStep ? 1 : 0.3 }}
                  onClick={() => { setCurrentStep(i); setPlaying(false); }}
                  title={`Step ${i + 1}: ${(c * 100).toFixed(0)}% congestion`}
                />
              ))}
            </div>
            <div className="flex justify-between text-[10px] text-[#64748b] mt-1">
              <span>Start</span>
              <span>Network Avg Congestion Over Time</span>
              <span>{result.simulationParams.totalDurationMin}m</span>
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="flex items-center gap-1 bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-1.5">
            {([
              { id: "timeline" as SimTab, label: "Step Details", icon: <Clock className="w-4 h-4" /> },
              { id: "network" as SimTab, label: "Network View", icon: <Network className="w-4 h-4" /> },
              { id: "decisions" as SimTab, label: "AI Decisions", icon: <Brain className="w-4 h-4" /> },
              { id: "analytics" as SimTab, label: "Analytics", icon: <BarChart3 className="w-4 h-4" /> },
            ]).map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
                  activeTab === tab.id ? "bg-[#0ea5e9] text-white shadow-lg shadow-[#0ea5e9]/20" : "text-[#94a3b8] hover:text-[#f0f4f8] hover:bg-[#1a3a5c]"
                }`}
              >
                {tab.icon} {tab.label}
              </button>
            ))}
          </div>

          {/* ══════ TAB CONTENT ══════ */}

          {/* TIMELINE TAB */}
          {activeTab === "timeline" && step && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Left: Junction states */}
              <div className="lg:col-span-2 space-y-4">
                <h3 className="text-[#f0f4f8] font-bold flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-[#0ea5e9]" />
                  Junction States at {step.time} (+{step.minutesElapsed}min)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {Object.values(step.junctionStates).map(js => (
                    <JunctionStateCard key={js.junctionId} state={js} />
                  ))}
                </div>
              </div>

              {/* Right: Step metrics */}
              <div className="space-y-4">
                <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4">
                  <h3 className="text-[#f0f4f8] font-bold mb-3 text-sm">Step {step.step + 1} Metrics</h3>
                  <div className="space-y-3">
                    <MetricRow label="Network Congestion" value={`${(step.networkCongestion.networkAvgCongestion * 100).toFixed(1)}%`} color={getCongColor(step.networkCongestion.networkAvgCongestion)} />
                    <MetricRow label="Bottlenecks" value={step.networkCongestion.bottlenecks.length} color={step.networkCongestion.bottlenecks.length > 0 ? "#ef4444" : "#22c55e"} />
                    <MetricRow label="Congestion Waves" value={step.congestionWaves.length} color={step.congestionWaves.length > 0 ? "#f97316" : "#22c55e"} />
                    <MetricRow label="Active Routes" value={Object.keys(step.optimalRoutes).length} color="#0ea5e9" />
                  </div>
                </div>

                {/* Bottlenecks */}
                {step.networkCongestion.bottlenecks.length > 0 && (
                  <div className="bg-[#0f2847] border border-red-500/30 rounded-xl p-4">
                    <h3 className="text-red-400 font-bold mb-2 text-sm flex items-center gap-1">
                      <AlertTriangle className="w-4 h-4" /> Bottlenecks
                    </h3>
                    {step.networkCongestion.bottlenecks.map((bn: any, i: number) => (
                      <div key={i} className="flex items-center justify-between py-1.5 text-xs border-b border-red-500/10 last:border-0">
                        <span className="text-[#f0f4f8]">{bn.name}</span>
                        <span className="font-bold" style={{ color: getCongColor(bn.congestionRatio) }}>
                          {(bn.congestionRatio * 100).toFixed(0)}%
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Congestion Waves */}
                {step.congestionWaves.length > 0 && (
                  <div className="bg-[#0f2847] border border-orange-500/30 rounded-xl p-4">
                    <h3 className="text-orange-400 font-bold mb-2 text-sm flex items-center gap-1">
                      <Waves className="w-4 h-4" /> Active Waves
                    </h3>
                    {step.congestionWaves.map((w: any, i: number) => (
                      <div key={i} className="text-xs py-1.5 border-b border-orange-500/10 last:border-0">
                        <span className="text-[#f0f4f8]">{getJunctionName(w.origin)}</span>
                        <span className="text-[#94a3b8]"> → {w.affectedJunctions.length} junctions</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* OD Matrix mini */}
                <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4">
                  <h3 className="text-[#f0f4f8] font-bold mb-2 text-sm flex items-center gap-1">
                    <Eye className="w-4 h-4 text-[#0ea5e9]" /> Flow Matrix
                  </h3>
                  <MiniODMatrix matrix={step.odMatrix.matrix} names={step.odMatrix.nodeNames || step.odMatrix.labels} />
                </div>
              </div>
            </div>
          )}

          {/* NETWORK VIEW TAB */}
          {activeTab === "network" && step && (
            <div className="space-y-6">
              {/* Geo Map */}
              <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl overflow-hidden">
                <div className="p-4 border-b border-[#1e3a5f] flex items-center justify-between">
                  <h2 className="text-[#f0f4f8] font-bold flex items-center gap-2">
                    <Network className="w-5 h-5 text-[#0ea5e9]" />
                    Network State at {step.time} (Geo Map)
                  </h2>
                  <div className="flex items-center gap-4 text-xs text-[#94a3b8]">
                    <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#06b6d4] inline-block" /> Low</span>
                    <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#22c55e] inline-block" /> Normal</span>
                    <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#eab308] inline-block" /> Moderate</span>
                    <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#f97316] inline-block" /> High</span>
                    <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#ef4444] inline-block" /> Critical</span>
                  </div>
                </div>
                <div className="relative h-96">
                  <JunctionGeoTopologyMap
                    junctions={junctions}
                    connections={junctions.flatMap(j =>
                      (j.connectedJunctions || []).map(c => ({
                        fromJunctionId: j.junctionId,
                        fromJunctionName: j.name,
                        toJunctionId: c.junctionId,
                        toJunctionName: junctions.find(jnc => jnc.junctionId === c.junctionId)?.name || c.junctionId,
                        direction: c.direction,
                        distance: c.distance,
                        estimatedTravelTime: c.estimatedTravelTime,
                      }))
                    )}
                    edgeCongestion={step.networkCongestion.edgeCongestion}
                    selectedJunction={selectedMapJunction}
                    selectedEdge={selectedMapEdge}
                    onSelectJunction={setSelectedMapJunction}
                    onSelectEdge={setSelectedMapEdge}
                  />
                </div>
              </div>

              {/* Flow Matrix */}
              {step.odMatrix && (
                <AdvancedODMatrix
                  matrix={step.odMatrix.matrix}
                  labels={step.odMatrix.labels}
                  names={step.odMatrix.nodeNames || step.odMatrix.labels}
                  title={`Flow Matrix at ${step.time}`}
                />
              )}
            </div>
          )}

          {/* AI DECISIONS TAB */}
          {activeTab === "decisions" && step && (
            <div className="space-y-4">
              <h3 className="text-[#f0f4f8] font-bold flex items-center gap-2">
                <Brain className="w-5 h-5 text-[#0ea5e9]" />
                AI Decisions at Step {step.step + 1} ({step.time})
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                {Object.entries(result.summary.actionCounts).map(([action, count]) => (
                  <div key={action} className={`rounded-xl p-3 text-center border ${
                    action === "CRITICAL_INTERVENTION" ? "bg-red-500/10 border-red-500/30" :
                    action === "EXTEND_GREEN" ? "bg-orange-500/10 border-orange-500/30" :
                    action === "ADAPTIVE" ? "bg-yellow-500/10 border-yellow-500/30" :
                    "bg-green-500/10 border-green-500/30"
                  }`}>
                    <div className="text-2xl font-bold text-[#f0f4f8]">{count}</div>
                    <div className="text-[10px] text-[#94a3b8]">{action.replace(/_/g, " ")}</div>
                    <div className="text-[10px] text-[#64748b]">total across all steps</div>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {Object.values(step.junctionStates).map(js => (
                  <DecisionCard key={js.junctionId} state={js} />
                ))}
              </div>
            </div>
          )}

          {/* ANALYTICS TAB */}
          {activeTab === "analytics" && (
            <div className="space-y-6">
              {/* Congestion Chart */}
              <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
                <h3 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2">
                  <BarChart3 className="w-5 h-5 text-[#0ea5e9]" />
                  Network Congestion Over Time
                </h3>
                <div className="flex items-end gap-1 h-40">
                  {result.summary.avgCongestionOverTime.map((c, i) => (
                    <div key={i} className="flex-1 flex flex-col items-center gap-1">
                      <span className="text-[9px] text-[#94a3b8]">{(c * 100).toFixed(0)}%</span>
                      <div
                        className={`w-full rounded-t transition-all ${i === currentStep ? "ring-2 ring-white" : ""}`}
                        style={{ height: `${Math.max(4, c * 100 * 1.2)}px`, backgroundColor: getCongColor(c) }}
                      />
                      <span className="text-[9px] text-[#64748b]">{result.timeline[i]?.time}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Per-Junction Congestion History */}
              <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
                <h3 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2">
                  <Activity className="w-5 h-5 text-[#0ea5e9]" />
                  Per-Junction Congestion Timeline
                </h3>
                <div className="space-y-3">
                  {junctions.map(j => {
                    const history = result.timeline.map(s => s.networkCongestion.nodeCongestion[j.junctionId] || 0);
                    const maxC = Math.max(...history, 0.1);
                    return (
                      <div key={j.junctionId} className="flex items-center gap-3">
                        <span className="w-32 text-xs text-[#94a3b8] truncate">{j.name}</span>
                        <div className="flex-1 flex items-end gap-[1px] h-6">
                          {history.map((c, i) => (
                            <div
                              key={i}
                              className={`flex-1 rounded-t ${i === currentStep ? "ring-1 ring-white" : ""}`}
                              style={{ height: `${Math.max(2, (c / maxC) * 100)}%`, backgroundColor: getCongColor(c) }}
                              title={`Step ${i + 1}: ${(c * 100).toFixed(0)}%`}
                            />
                          ))}
                        </div>
                        <span className="w-12 text-xs text-right font-bold" style={{ color: getCongColor(history[currentStep] || 0) }}>
                          {((history[currentStep] || 0) * 100).toFixed(0)}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Green Wave Corridors */}
              {result.greenWaveCorridors && result.greenWaveCorridors.length > 0 && (
                <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
                  <h3 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2">
                    <Waves className="w-5 h-5 text-green-400" />
                    Green Wave Corridors
                  </h3>
                  {result.greenWaveCorridors.map((gw, i) => (
                    <div key={i} className="mb-4 last:mb-0">
                      <div className="text-sm text-[#94a3b8] mb-2">Corridor #{i + 1}: {gw.names.join(" → ")}</div>
                      <div className="flex items-center gap-0">
                        {gw.offsets.map((off: any, oi: number) => (
                          <div key={oi} className="flex items-center">
                            <div className="flex flex-col items-center min-w-[80px]">
                              <div className="w-8 h-8 rounded-full bg-green-500/20 border-2 border-green-500 flex items-center justify-center">
                                <span className="text-green-400 text-[10px] font-bold">{off.offset}s</span>
                              </div>
                              <span className="text-[10px] text-[#94a3b8] mt-1 text-center">{getJunctionName(off.junctionId)}</span>
                            </div>
                            {oi < gw.offsets.length - 1 && <div className="flex-1 min-w-[20px] h-0.5 bg-green-500/30" />}
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Summary */}
              <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
                <h3 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2">
                  <Shield className="w-5 h-5 text-[#0ea5e9]" />
                  Simulation Summary
                </h3>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <SummaryItem label="Initial Network PCU" value={result.summary.initialTotalPCU.toFixed(0)} />
                  <SummaryItem label="Final Network PCU" value={result.summary.finalTotalPCU.toFixed(0)} />
                  <SummaryItem label="Peak Congestion" value={`${(result.summary.peakCongestion * 100).toFixed(1)}%`} subtext={`at step ${result.summary.peakStep + 1}`} />
                  <SummaryItem label="Total Bottleneck Events" value={result.summary.totalBottlenecksDetected} />
                  <SummaryItem label="Total Wave Events" value={result.summary.totalWavesDetected} />
                  <SummaryItem label="Green Wave Corridors" value={result.greenWaveCorridors?.length || 0} />
                  <SummaryItem label="PCU Change" value={`${result.summary.finalTotalPCU > result.summary.initialTotalPCU ? "+" : ""}${(result.summary.finalTotalPCU - result.summary.initialTotalPCU).toFixed(0)}`} />
                  <SummaryItem label="Simulation Duration" value={`${result.simulationParams.totalDurationMin} min`} />
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}


// ════════════════════════════════════════════════════════════════════════════════
// SUB-COMPONENTS
// ════════════════════════════════════════════════════════════════════════════════

function getCongColor(ratio: number): string {
  if (ratio > 1.0) return "#ef4444";
  if (ratio > 0.85) return "#f97316";
  if (ratio > 0.6) return "#eab308";
  if (ratio > 0.3) return "#22c55e";
  return "#06b6d4";
}

function MiniStat({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-3 text-center">
      <div className="text-xl font-bold" style={{ color }}>{value}</div>
      <div className="text-[10px] text-[#64748b]">{label}</div>
    </div>
  );
}

function MetricRow({ label, value, color }: { label: string; value: string | number; color: string }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[#94a3b8] text-xs">{label}</span>
      <span className="font-bold text-sm" style={{ color }}>{value}</span>
    </div>
  );
}

function SummaryItem({ label, value, subtext }: { label: string; value: string | number; subtext?: string }) {
  return (
    <div className="bg-[#1a3a5c]/50 rounded-lg p-3 text-center">
      <div className="text-xl font-bold text-[#f0f4f8]">{value}</div>
      <div className="text-[10px] text-[#94a3b8]">{label}</div>
      {subtext && <div className="text-[10px] text-[#64748b]">{subtext}</div>}
    </div>
  );
}

function DirectionalCountEditor({
  title,
  counts,
  onChange,
}: {
  title: string;
  counts: Record<string, number>;
  onChange: (direction: string, value: number) => void;
}) {
  const total = DIRECTIONS.reduce((sum, direction) => sum + (counts[direction] || 0), 0);

  return (
    <div className="bg-[#0a1628] border border-[#1e3a5f] rounded-xl p-4">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-[#f0f4f8] font-semibold">{title}</h3>
        <span className="text-sm text-[#0ea5e9] font-bold">{total} PCU</span>
      </div>
      <div className="space-y-3">
        {DIRECTIONS.map(direction => (
          <div key={direction}>
            <label className="flex items-center gap-2 text-sm mb-1.5">
              <span style={{ color: DIR_COLORS[direction] }}>{DIR_ICONS[direction]}</span>
              <span className="text-[#94a3b8]">{direction}</span>
              <span className="ml-auto text-[#f0f4f8] font-semibold">{counts[direction] || 0}</span>
            </label>
            <input
              type="range"
              min="0"
              max="100"
              value={counts[direction] || 0}
              onChange={e => onChange(direction, parseInt(e.target.value) || 0)}
              className="w-full h-2 bg-[#1e3a5f] rounded-lg appearance-none cursor-pointer accent-[#f97316]"
            />
          </div>
        ))}
      </div>
    </div>
  );
}

function EspModuleStatusCard({
  moduleId,
  label,
  state,
}: {
  moduleId: EspModuleId;
  label: string;
  state: LightStateColor;
}) {
  const colorMap: Record<LightStateColor, string> = {
    red: "#ef4444",
    yellow: "#eab308",
    green: "#22c55e",
  };

  return (
    <div className="rounded-lg bg-[#1a3a5c]/60 border border-[#1e3a5f] p-3 text-center">
      <div className="text-[10px] text-[#64748b] uppercase tracking-wide">{moduleId}</div>
      <div className="w-10 h-10 rounded-full mx-auto my-2 border-4 border-white/10" style={{ backgroundColor: colorMap[state] }} />
      <div className="text-xs font-semibold text-[#f0f4f8]">{state.toUpperCase()}</div>
      <div className="text-[10px] text-[#94a3b8] mt-1">{label}</div>
    </div>
  );
}

function EspJunctionPlanCard({ plan }: { plan: EspJunctionPlan }) {
  return (
    <div className="bg-[#0a1628] border border-[#1e3a5f] rounded-xl p-4 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-[#f0f4f8] font-semibold">{plan.name}</h3>
        <span className="text-xs text-[#0ea5e9] font-semibold">Cycle {plan.cycleTime}s</span>
      </div>

      <div className="rounded-lg bg-[#1a3a5c]/50 p-3 border border-[#1e3a5f]">
        <div className="text-xs text-[#64748b] mb-1">Recommended Phase</div>
        <div className="text-sm font-semibold text-[#f0f4f8]">{plan.recommendedPhaseName}</div>
        <div className="text-xs text-[#94a3b8] mt-1">{plan.recommendedDirections.join(" + ")} green</div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="bg-[#0f2847] rounded-lg p-2">
            <div className="text-[10px] text-[#64748b]">Green</div>
            <div className="text-sm font-bold text-green-400">{plan.greenTime}s</div>
          </div>
          <div className="bg-[#0f2847] rounded-lg p-2">
            <div className="text-[10px] text-[#64748b]">Yellow</div>
            <div className="text-sm font-bold text-yellow-400">{plan.yellowTime}s</div>
          </div>
          <div className="bg-[#0f2847] rounded-lg p-2">
            <div className="text-[10px] text-[#64748b]">All Red</div>
            <div className="text-sm font-bold text-red-400">{plan.allRedTime}s</div>
          </div>
        </div>
      </div>

      <div>
        <div className="text-xs text-[#64748b] mb-2">Manual Demand</div>
        <div className="grid grid-cols-4 gap-2">
          {DIRECTIONS.map(direction => (
            <div key={direction} className="rounded-lg bg-[#1a3a5c]/40 p-2 text-center">
              <div className="text-[10px] text-[#64748b]">{direction.charAt(0)}</div>
              <div className="text-sm font-semibold text-[#f0f4f8]">{plan.counts[direction] || 0}</div>
            </div>
          ))}
        </div>
      </div>

      <div>
        <div className="text-xs text-[#64748b] mb-2">Incoming From Partner Junction</div>
        <div className="grid grid-cols-4 gap-2">
          {DIRECTIONS.map(direction => (
            <div key={direction} className="rounded-lg bg-[#1a3a5c]/20 p-2 text-center">
              <div className="text-[10px] text-[#64748b]">{direction.charAt(0)}</div>
              <div className="text-sm font-semibold text-[#0ea5e9]">{plan.neighborIncoming[direction] || 0}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ── Junction State Card ──
function JunctionStateCard({ state }: { state: JunctionState }) {
  const [expanded, setExpanded] = useState(false);

  const actionStyle: Record<string, string> = {
    CRITICAL_INTERVENTION: "bg-red-500/20 text-red-400 border-red-500/30",
    EXTEND_GREEN: "bg-orange-500/20 text-orange-400 border-orange-500/30",
    ADAPTIVE: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
    REDUCE_CYCLE: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    NORMAL: "bg-green-500/20 text-green-400 border-green-500/30",
  };

  return (
    <div className={`bg-[#0f2847] border rounded-xl overflow-hidden transition-all ${
      state.action === "CRITICAL_INTERVENTION" ? "border-red-500/40" : "border-[#1e3a5f]"
    }`}>
      <div className="p-3">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-2">
            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: getCongColor(state.congestion) }} />
            <span className="text-[#f0f4f8] font-bold text-sm">{state.name}</span>
          </div>
          <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${actionStyle[state.action] || actionStyle.NORMAL}`}>
            {state.action.replace(/_/g, " ")}
          </span>
        </div>

        {/* Direction counts */}
        <div className="grid grid-cols-4 gap-1 mb-2">
          {DIRECTIONS.map(d => (
            <div key={d} className="text-center bg-[#1a3a5c]/50 rounded py-1">
              <div className="text-[10px] text-[#64748b]">{d.charAt(0)}</div>
              <div className="text-xs font-bold text-[#f0f4f8]">{(state.counts[d] || 0).toFixed(0)}</div>
            </div>
          ))}
        </div>

        {/* Metrics row */}
        <div className="flex items-center justify-between text-[10px]">
          <span className="text-[#94a3b8]">Total: <span className="text-[#f0f4f8] font-bold">{state.totalPCU.toFixed(0)} PCU</span></span>
          <span className="text-[#94a3b8]">Congestion: <span className="font-bold" style={{ color: getCongColor(state.congestion) }}>{(state.congestion * 100).toFixed(0)}%</span></span>
        </div>

        <button onClick={() => setExpanded(!expanded)} className="w-full text-center text-[10px] text-[#0ea5e9] hover:text-[#0ea5e9]/80 mt-1">
          {expanded ? "Less" : "Throughput & Phases ▾"}
        </button>
      </div>

      {expanded && (
        <div className="border-t border-[#1e3a5f] p-3 space-y-2">
          <div className="text-[10px] text-[#94a3b8] font-medium">Throughput (cleared/interval):</div>
          <div className="grid grid-cols-4 gap-1">
            {DIRECTIONS.map(d => (
              <div key={d} className="text-center bg-green-500/10 rounded py-1">
                <div className="text-[10px] text-[#64748b]">{d.charAt(0)}</div>
                <div className="text-xs font-bold text-green-400">{(state.throughput[d] || 0).toFixed(0)}</div>
              </div>
            ))}
          </div>
          {Object.keys(state.upstreamFlow).length > 0 && (
            <>
              <div className="text-[10px] text-[#94a3b8] font-medium mt-2">Upstream Arriving:</div>
              <div className="grid grid-cols-2 gap-1">
                {Object.entries(state.upstreamFlow).map(([uid, pcu]) => (
                  <div key={uid} className="flex justify-between text-[10px] bg-[#1a3a5c]/30 rounded px-2 py-0.5">
                    <span className="text-[#0ea5e9]">{uid}</span>
                    <span className="text-[#f0f4f8]">{pcu.toFixed(1)}</span>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ── Decision Card ──
function DecisionCard({ state }: { state: JunctionState }) {
  const [expanded, setExpanded] = useState(false);

  const actionIcons: Record<string, any> = {
    CRITICAL_INTERVENTION: <AlertTriangle className="w-4 h-4" />,
    EXTEND_GREEN: <Zap className="w-4 h-4" />,
    ADAPTIVE: <Settings className="w-4 h-4" />,
    REDUCE_CYCLE: <TrendingDown className="w-4 h-4" />,
    NORMAL: <CheckCircle className="w-4 h-4" />,
  };
  const actionColors: Record<string, string> = {
    CRITICAL_INTERVENTION: "bg-red-500/20 text-red-400 border-red-500/30",
    EXTEND_GREEN: "bg-orange-500/20 text-orange-400 border-orange-500/30",
    ADAPTIVE: "bg-yellow-500/20 text-yellow-400 border-yellow-500/30",
    REDUCE_CYCLE: "bg-blue-500/20 text-blue-400 border-blue-500/30",
    NORMAL: "bg-green-500/20 text-green-400 border-green-500/30",
  };

  return (
    <div className={`bg-[#0f2847] border rounded-xl overflow-hidden ${state.action === "CRITICAL_INTERVENTION" ? "border-red-500/40" : "border-[#1e3a5f]"}`}>
      <div className="p-4">
        <div className="flex items-center justify-between mb-3">
          <div>
            <h3 className="text-[#f0f4f8] font-bold">{state.name}</h3>
            <span className="text-[#94a3b8] text-xs">{state.junctionId}</span>
          </div>
          <span className={`flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${actionColors[state.action] || actionColors.NORMAL}`}>
            {actionIcons[state.action] || <CheckCircle className="w-4 h-4" />}
            {state.action.replace(/_/g, " ")}
          </span>
        </div>

        <div className="grid grid-cols-3 gap-3 mb-3">
          <div className="bg-[#1a3a5c]/50 rounded-lg p-2 text-center">
            <span className="text-[#94a3b8] text-[10px] block">Congestion</span>
            <span className="text-lg font-bold" style={{ color: getCongColor(state.congestion) }}>
              {(state.congestion * 100).toFixed(0)}%
            </span>
          </div>
          <div className="bg-[#1a3a5c]/50 rounded-lg p-2 text-center">
            <span className="text-[#94a3b8] text-[10px] block">Total PCU</span>
            <span className="text-lg font-bold text-[#f0f4f8]">{state.totalPCU.toFixed(0)}</span>
          </div>
          <div className="bg-[#1a3a5c]/50 rounded-lg p-2 text-center">
            <span className="text-[#94a3b8] text-[10px] block">Throughput</span>
            <span className="text-lg font-bold text-green-400">
              {Object.values(state.throughput).reduce((a, b) => a + b, 0).toFixed(0)}
            </span>
          </div>
        </div>

        {/* Direction breakdown */}
        <div className="space-y-1.5">
          {DIRECTIONS.map(d => {
            const c = state.counts[d] || 0;
            const t = state.throughput[d] || 0;
            const maxVal = Math.max(...DIRECTIONS.map(dd => state.counts[dd] || 0), 1);
            return (
              <div key={d} className="flex items-center gap-2">
                <span className="w-5 text-center" style={{ color: DIR_COLORS[d] }}>{DIR_ICONS[d]}</span>
                <span className="w-10 text-xs text-[#94a3b8]">{d}</span>
                <div className="flex-1 bg-[#1e3a5f] rounded-full h-3 overflow-hidden relative">
                  <div className="h-full rounded-full transition-all" style={{ width: `${(c / maxVal) * 100}%`, backgroundColor: DIR_COLORS[d], opacity: 0.6 }} />
                  <div className="absolute top-0 left-0 h-full rounded-full transition-all" style={{ width: `${(t / maxVal) * 100}%`, backgroundColor: "#22c55e", opacity: 0.8 }} />
                </div>
                <span className="w-20 text-right text-[10px] text-[#94a3b8]">{c.toFixed(0)} → {t.toFixed(0)}</span>
              </div>
            );
          })}
        </div>

        <button onClick={() => setExpanded(!expanded)} className="w-full flex items-center justify-center gap-1 text-xs text-[#0ea5e9] hover:text-[#0ea5e9]/80 mt-2">
          {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
          {expanded ? "Less" : "Signal Phases"}
        </button>
      </div>

      {expanded && state.optimizedPhases.length > 0 && (
        <div className="border-t border-[#1e3a5f] p-4">
          <span className="text-[#94a3b8] text-xs font-medium block mb-2">Optimized Signal Phases</span>
          <div className="space-y-1">
            {state.optimizedPhases.map((phase: any, i: number) => (
              <div key={i} className="flex items-center justify-between text-xs bg-[#1a3a5c]/30 rounded px-2 py-1.5">
                <span className="text-[#f0f4f8] font-medium">{phase.name || phase.phaseId || `Phase ${i + 1}`}</span>
                <div className="flex items-center gap-2">
                  <span className="text-[#94a3b8]">Flow: {phase.flowRatio?.toFixed(3) || "—"}</span>
                  <span className="text-green-400 font-bold">{phase.optimizedDuration}s</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Mini OD Matrix ──
function MiniODMatrix({ matrix, names }: { matrix: number[][]; names: string[] }) {
  const maxVal = Math.max(...matrix.flat().filter(v => v > 0), 1);

  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-[10px]">
        <thead>
          <tr>
            <th className="p-1 text-[#94a3b8] text-left">→</th>
            {names.map((n, i) => (
              <th key={i} className="p-1 text-[#0ea5e9] text-center whitespace-nowrap">{n.length > 6 ? n.substring(0, 5) + "…" : n}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, ri) => (
            <tr key={ri}>
              <td className="p-1 text-[#94a3b8] whitespace-nowrap">{names[ri]?.length > 6 ? names[ri].substring(0, 5) + "…" : names[ri]}</td>
              {row.map((val, ci) => {
                const r = maxVal > 0 ? val / maxVal : 0;
                const bg = ri === ci ? "bg-[#1e3a5f]/30" : r > 0.8 ? "bg-red-500/60" : r > 0.5 ? "bg-orange-500/50" : r > 0.2 ? "bg-yellow-500/40" : r > 0 ? "bg-cyan-500/30" : "bg-transparent";
                return (
                  <td key={ci} className={`p-1 text-center ${bg} ${val > 0 ? "text-white font-bold" : "text-[#1e3a5f]"}`}>
                    {val > 0 ? val.toFixed(0) : "—"}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── Mini Network Preview (before sim) ──
function MiniNetworkPreview({ junctions }: { junctions: JunctionData[] }) {
  const W = 400;
  const H = 250;
  const PAD = 40;

  const positions = useMemo(() => {
    if (junctions.length === 0) return {};
    const lats = junctions.map(j => j.location?.lat || 0).filter(v => v !== 0);
    const lngs = junctions.map(j => j.location?.lng || 0).filter(v => v !== 0);

    if (lats.length === 0 || lngs.length === 0) {
      const result: Record<string, { x: number; y: number }> = {};
      junctions.forEach((j, i) => {
        const angle = (2 * Math.PI * i) / junctions.length - Math.PI / 2;
        const r = Math.min(W, H) / 2 - PAD;
        result[j.junctionId] = { x: W / 2 + r * Math.cos(angle), y: H / 2 + r * Math.sin(angle) };
      });
      return result;
    }

    const minLat = Math.min(...lats), maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
    const spanLat = maxLat - minLat || 0.01;
    const spanLng = maxLng - minLng || 0.01;

    const result: Record<string, { x: number; y: number }> = {};
    junctions.forEach(j => {
      result[j.junctionId] = {
        x: PAD + ((( j.location?.lng || minLng) - minLng) / spanLng) * (W - 2 * PAD),
        y: PAD + ((maxLat - (j.location?.lat || maxLat)) / spanLat) * (H - 2 * PAD),
      };
    });
    return result;
  }, [junctions]);

  return (
    <svg width={W} height={H} className="w-full bg-[#060e1a]" viewBox={`0 0 ${W} ${H}`}>
      {/* Edges */}
      {junctions.flatMap(j =>
        (j.connectedJunctions || []).map((c, ci) => {
          const from = positions[j.junctionId];
          const to = positions[c.junctionId];
          if (!from || !to) return null;
          return <line key={`${j.junctionId}-${ci}`} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke="#1e3a5f" strokeWidth={1.5} />;
        })
      )}
      {/* Nodes */}
      {junctions.map(j => {
        const pos = positions[j.junctionId];
        if (!pos) return null;
        return (
          <g key={j.junctionId}>
            <circle cx={pos.x} cy={pos.y} r={10} fill="#0ea5e9" fillOpacity={0.2} stroke="#0ea5e9" strokeWidth={1.5} />
            <text x={pos.x} y={pos.y + 3} fill="#f0f4f8" fontSize={7} fontWeight="bold" textAnchor="middle" className="select-none">{j.junctionId.replace("J00", "J")}</text>
            <text x={pos.x} y={pos.y + 20} fill="#94a3b8" fontSize={7} textAnchor="middle" className="select-none">{j.name.length > 14 ? j.name.substring(0, 12) + "…" : j.name}</text>
          </g>
        );
      })}
    </svg>
  );
}

// ── Simulation Network Graph ──
function SimNetworkGraph({
  junctions, congestion, edgeCongestion, junctionStates,
}: {
  junctions: JunctionData[];
  congestion: Record<string, number>;
  edgeCongestion: Record<string, any>;
  junctionStates: Record<string, JunctionState>;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [dims, setDims] = useState({ w: 900, h: 500 });
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    const handle = () => {
      if (containerRef.current) setDims({ w: containerRef.current.clientWidth, h: Math.max(420, Math.min(550, window.innerHeight * 0.45)) });
    };
    handle();
    window.addEventListener("resize", handle);
    return () => window.removeEventListener("resize", handle);
  }, []);

  const PAD = 70;
  const positions = useMemo(() => {
    if (junctions.length === 0) return {};
    const lats = junctions.map(j => j.location?.lat || 0).filter(v => v !== 0);
    const lngs = junctions.map(j => j.location?.lng || 0).filter(v => v !== 0);

    if (lats.length === 0 || lngs.length === 0) {
      const result: Record<string, { x: number; y: number }> = {};
      junctions.forEach((j, i) => {
        const angle = (2 * Math.PI * i) / junctions.length - Math.PI / 2;
        const r = Math.min(dims.w, dims.h) / 2 - PAD;
        result[j.junctionId] = { x: dims.w / 2 + r * Math.cos(angle), y: dims.h / 2 + r * Math.sin(angle) };
      });
      return result;
    }

    const minLat = Math.min(...lats), maxLat = Math.max(...lats);
    const minLng = Math.min(...lngs), maxLng = Math.max(...lngs);
    const spanLat = maxLat - minLat || 0.01;
    const spanLng = maxLng - minLng || 0.01;

    const result: Record<string, { x: number; y: number }> = {};
    junctions.forEach(j => {
      result[j.junctionId] = {
        x: PAD + (((j.location?.lng || minLng) - minLng) / spanLng) * (dims.w - 2 * PAD),
        y: PAD + ((maxLat - (j.location?.lat || maxLat)) / spanLat) * (dims.h - 2 * PAD),
      };
    });
    return result;
  }, [junctions, dims]);

  const selectedData = selected ? junctionStates[selected] : null;

  return (
    <div ref={containerRef} className="relative">
      <svg width={dims.w} height={dims.h} className="bg-[#060e1a]" style={{ minHeight: 420 }}>
        <defs>
          <filter id="simglow"><feGaussianBlur stdDeviation="3" result="c" /><feMerge><feMergeNode in="c" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
        </defs>
        {/* Grid */}
        <g opacity="0.05">
          {Array.from({ length: Math.ceil(dims.w / 50) }).map((_, i) => (
            <line key={`v${i}`} x1={i * 50} y1={0} x2={i * 50} y2={dims.h} stroke="#0ea5e9" strokeWidth={0.5} />
          ))}
          {Array.from({ length: Math.ceil(dims.h / 50) }).map((_, i) => (
            <line key={`h${i}`} x1={0} y1={i * 50} x2={dims.w} y2={i * 50} stroke="#0ea5e9" strokeWidth={0.5} />
          ))}
        </g>
        {/* Edges */}
        {junctions.flatMap(j =>
          (j.connectedJunctions || []).map((c, ci) => {
            const from = positions[j.junctionId];
            const to = positions[c.junctionId];
            if (!from || !to) return null;
            const ek = `${j.junctionId}->${c.junctionId}`;
            const ec = edgeCongestion[ek];
            const ratio = ec?.congestionRatio || 0;
            const color = getCongColor(ratio);
            const dx = to.x - from.x, dy = to.y - from.y;
            const len = Math.sqrt(dx * dx + dy * dy) || 1;
            const sx = from.x + (dx / len) * 18, sy = from.y + (dy / len) * 18;
            const ex = to.x - (dx / len) * 18, ey = to.y - (dy / len) * 18;

            return (
              <g key={ek + ci}>
                <line x1={sx} y1={sy} x2={ex} y2={ey} stroke={color} strokeWidth={1.5 + ratio * 3} opacity={0.7} />
                {ec && ec.currentFlow > 0 && (
                  <>
                    <text x={(sx + ex) / 2} y={(sy + ey) / 2 - 8} fill={color} fontSize={9} textAnchor="middle" fontWeight="bold" className="pointer-events-none select-none">
                      {ec.currentFlow.toFixed(0)}
                    </text>
                    <circle r={2} fill={color}>
                      <animateMotion dur={`${Math.max(2, 7 - ratio * 4)}s`} repeatCount="indefinite" path={`M${sx},${sy} L${ex},${ey}`} />
                    </circle>
                  </>
                )}
              </g>
            );
          })
        )}
        {/* Nodes */}
        {junctions.map(j => {
          const pos = positions[j.junctionId];
          if (!pos) return null;
          const cong = congestion[j.junctionId] || 0;
          const color = getCongColor(cong);
          const r = 14 + cong * 8;
          const isSel = selected === j.junctionId;
          const js = junctionStates[j.junctionId];

          return (
            <g key={j.junctionId} onClick={() => setSelected(isSel ? null : j.junctionId)} className="cursor-pointer">
              {cong > 0.6 && (
                <circle cx={pos.x} cy={pos.y} r={r + 6} fill="none" stroke={color} strokeWidth={1.5} opacity={0.4}>
                  <animate attributeName="r" from={r + 2} to={r + 14} dur="2s" repeatCount="indefinite" />
                  <animate attributeName="opacity" from="0.6" to="0" dur="2s" repeatCount="indefinite" />
                </circle>
              )}
              {isSel && (
                <circle cx={pos.x} cy={pos.y} r={r + 4} fill="none" stroke="#0ea5e9" strokeWidth={2.5} strokeDasharray="4 2">
                  <animateTransform attributeName="transform" type="rotate" from={`0 ${pos.x} ${pos.y}`} to={`360 ${pos.x} ${pos.y}`} dur="10s" repeatCount="indefinite" />
                </circle>
              )}
              <circle cx={pos.x} cy={pos.y} r={r} fill={color} fillOpacity={0.25} stroke={color} strokeWidth={isSel ? 3 : 2} filter={isSel ? "url(#simglow)" : undefined} />
              <text x={pos.x} y={pos.y + 1} fill="#fff" fontSize={8} fontWeight="bold" textAnchor="middle" dominantBaseline="middle" className="pointer-events-none select-none">
                {j.junctionId.replace("J00", "J")}
              </text>
              <text x={pos.x} y={pos.y + r + 12} fill="#94a3b8" fontSize={9} textAnchor="middle" className="pointer-events-none select-none">
                {j.name.length > 16 ? j.name.substring(0, 14) + "…" : j.name}
              </text>
              <text x={pos.x} y={pos.y - r - 5} fill={color} fontSize={9} fontWeight="bold" textAnchor="middle" className="pointer-events-none select-none">
                {(cong * 100).toFixed(0)}%
              </text>
              {/* Action badge */}
              {js && js.action !== "NORMAL" && (
                <g>
                  <rect x={pos.x + r - 2} y={pos.y - r - 2} width={8} height={8} rx={4} fill={js.action === "CRITICAL_INTERVENTION" ? "#ef4444" : js.action === "EXTEND_GREEN" ? "#f97316" : "#eab308"} />
                </g>
              )}
            </g>
          );
        })}
      </svg>

      {/* Selected Node Info */}
      {selected && selectedData && (
        <div className="absolute top-4 right-4 bg-[#0f2847]/95 backdrop-blur-sm border border-[#1e3a5f] rounded-xl p-4 w-72 shadow-xl">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-[#f0f4f8] font-bold text-sm">{selectedData.name}</h3>
            <button onClick={() => setSelected(null)} className="text-[#94a3b8] hover:text-[#f0f4f8]"><X className="w-4 h-4" /></button>
          </div>
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between"><span className="text-[#94a3b8]">Action</span><span className="text-[#f0f4f8] font-bold">{selectedData.action.replace(/_/g, " ")}</span></div>
            <div className="flex justify-between"><span className="text-[#94a3b8]">Total PCU</span><span className="text-[#f0f4f8]">{selectedData.totalPCU.toFixed(0)}</span></div>
            <div className="flex justify-between"><span className="text-[#94a3b8]">Congestion</span><span className="font-bold" style={{ color: getCongColor(selectedData.congestion) }}>{(selectedData.congestion * 100).toFixed(0)}%</span></div>
            <hr className="border-[#1e3a5f]" />
            <div className="text-[#94a3b8] font-medium">Direction Counts → Cleared:</div>
            {DIRECTIONS.map(d => (
              <div key={d} className="flex justify-between pl-2">
                <span style={{ color: DIR_COLORS[d] }}>{d}</span>
                <span className="text-[#f0f4f8]">{(selectedData.counts[d] || 0).toFixed(0)} → <span className="text-green-400">{(selectedData.throughput[d] || 0).toFixed(0)}</span></span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
