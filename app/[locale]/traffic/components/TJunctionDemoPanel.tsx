"use client";

/**
 * TJunctionDemoPanel
 * ─────────────────────────────────────────────────────────────────────────────
 * A self-contained two-T-junction simulation panel.
 *
 * Design decisions:
 *  • T-junction = 3 active legs (NORTH, SOUTH, EAST). WEST is absent.
 *  • Signal phasing follows Webster's formula over 3 competing streams.
 *  • Three phases per junction:
 *      Phase 1: NORTH–SOUTH through (main road)
 *      Phase 2: EAST–SOUTH turns
 *      Phase 3: NORTH–EAST turns
 *  • Green wave: Junction B's green offset = (travelTime % cycleTime) so
 *    vehicles leaving A on green arrive at B exactly when B turns green.
 *  • Vehicle propagation: outbound PCU × decay_factor arrives at B after T sec.
 *    decay_factor = max(0.3, 1 − T/3600)  (modelled after Python engine).
 *  • Live cycle clock runs entirely in the browser (no polling).
 *  • When cycle is running, light state changes are auto-synced to
 *    /api/traffic/t-junction-demo so ESP32 polling gets live m1..m6 values.
 */

import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  Zap,
  Car,
  ArrowUp,
  ArrowDown,
  ArrowRight,
  Route,
  Timer,
  Activity,
  Info,
  RefreshCw,
  Wifi,
  Play,
  Pause,
  AlertCircle,
} from "lucide-react";

// ── Types ────────────────────────────────────────────────────────────────────

type LightColor = "RED" | "YELLOW" | "GREEN";
type TDir = "NORTH" | "SOUTH" | "EAST"; // T-junction directions only

const T_DIRS: TDir[] = ["NORTH", "SOUTH", "EAST"];
const DIR_ICONS: Record<TDir, React.ReactNode> = {
  NORTH: <ArrowUp className="w-3 h-3" />,
  SOUTH: <ArrowDown className="w-3 h-3" />,
  EAST: <ArrowRight className="w-3 h-3" />,
};
const DIR_COLORS: Record<TDir, string> = {
  NORTH: "#3b82f6",
  SOUTH: "#22c55e",
  EAST: "#f59e0b",
};
const LIGHT_COLORS: Record<LightColor, string> = {
  RED: "#ef4444",
  YELLOW: "#eab308",
  GREEN: "#22c55e",
};

interface TJunctionCounts {
  NORTH: number;
  SOUTH: number;
  EAST: number;
}

interface RoadAvailability {
  NORTH: boolean;
  SOUTH: boolean;
  EAST: boolean;
}

interface PhaseSlice {
  name: string;
  greenDirs: TDir[];
  greenTime: number;  // seconds
  yellowTime: number; // seconds
  allRedTime: number; // seconds
  movementNote?: string;
}

interface JunctionSignalState {
  currentPhaseName: string;
  lightStates: Record<TDir, LightColor>;
  remainingSeconds: number;
  cyclePositionSeconds: number;
  cycleTimeSeconds: number;
}

interface VehicleInTransit {
  id: string;
  fromJunction: "A" | "B";
  toJunction: "A" | "B";
  departedAtSecond: number;
  arrivalAtSecond: number;
  pcu: number;
  color: string;
}

interface JunctionColorReason {
  direction: TDir;
  color: LightColor;
  reason: string;
}

// ── Webster's formula for T-junction ─────────────────────────────────────────

const SATURATION_FLOW = 1800; // PCU/hour/lane
const LOST_TIME_PER_PHASE = 4; // seconds
const YELLOW = 4;
const ALL_RED = 2;
const MIN_GREEN = 10;
const MAX_GREEN = 90;
const MIN_CYCLE = 45;
const MAX_CYCLE = 180;

function computeTJunctionPhases(counts: TJunctionCounts): PhaseSlice[] {
  /**
   * T-junction phase groups:
   *   Group 1 (main road through): NORTH + SOUTH competing for same resource.
   *   Group 2 (side road): EAST (turns onto/off main road) competes alone.
   * For signal design we treat this as 2-phase Webster, then split
   * Group 1 further into a short NORTH-only turn phase if NORTH > threshold.
   */
  const flowRates: Record<TDir, number> = {
    NORTH: counts.NORTH * 12,
    SOUTH: counts.SOUTH * 12,
    EAST: counts.EAST * 12,
  };

  // Phase groups for Webster (3 phases with protected north->east turn)
  const groups = [
    { name: "Main Road (N–S)", dirs: ["NORTH", "SOUTH"] as TDir[] },
    { name: "Side Road (EAST)", dirs: ["EAST"] as TDir[] },
    { name: "North-to-East Protected", dirs: ["NORTH"] as TDir[] },
  ];

  const flowRatios = groups.map((g) => {
    const max = Math.max(...g.dirs.map((d) => flowRates[d]));
    return max / SATURATION_FLOW;
  });

  const Y = Math.min(0.95, flowRatios.reduce((a, b) => a + b, 0));
  const L = groups.length * LOST_TIME_PER_PHASE;

  let optCycle = Y > 0 ? (1.5 * L + 5) / (1 - Y) : L + 60;
  optCycle = Math.max(MIN_CYCLE, Math.min(MAX_CYCLE, optCycle));
  const effectiveGreen = optCycle - L;

  const phaseTimes = flowRatios.map((r) => {
    const raw = Y > 0 ? effectiveGreen * (r / Y) : effectiveGreen / groups.length;
    return Math.max(MIN_GREEN, Math.min(MAX_GREEN, Math.round(raw)));
  });

  const phases: PhaseSlice[] = [
    {
      name: "N–S Through (No Turns)",
      greenDirs: ["NORTH", "SOUTH"],
      greenTime: phaseTimes[0],
      yellowTime: YELLOW,
      allRedTime: ALL_RED,
      movementNote: "North/South straight movement only. North->East turning is blocked in this phase.",
    },
    {
      name: "EAST Side Movements",
      greenDirs: ["EAST"],
      greenTime: phaseTimes[1],
      yellowTime: YELLOW,
      allRedTime: ALL_RED,
      movementNote: "Side road release phase.",
    },
    {
      name: "N->E Protected Turn",
      greenDirs: ["NORTH"],
      greenTime: phaseTimes[2],
      yellowTime: YELLOW,
      allRedTime: ALL_RED,
      movementNote: "Only protected North->East turning is released. South is held RED to avoid conflict.",
    },
  ];

  return phases;
}

function applyRoadAvailability(
  states: Record<TDir, LightColor>,
  roads: RoadAvailability
): Record<TDir, LightColor> {
  return {
    NORTH: roads.NORTH ? states.NORTH : "RED",
    SOUTH: roads.SOUTH ? states.SOUTH : "RED",
    EAST: roads.EAST ? states.EAST : "RED",
  };
}

function filterCountsByRoads(counts: TJunctionCounts, roads: RoadAvailability): TJunctionCounts {
  return {
    NORTH: roads.NORTH ? counts.NORTH : 0,
    SOUTH: roads.SOUTH ? counts.SOUTH : 0,
    EAST: roads.EAST ? counts.EAST : 0,
  };
}

function buildColorReasoning(
  phaseName: string,
  states: Record<TDir, LightColor>,
  roads: RoadAvailability
): JunctionColorReason[] {
  return T_DIRS.map((direction) => {
    const color = states[direction];
    if (!roads[direction]) {
      return {
        direction,
        color: "RED",
        reason: "No road on this leg, so signal is forced RED.",
      };
    }

    if (color === "GREEN") {
      if (phaseName.includes("No Turns") && direction === "NORTH") {
        return {
          direction,
          color,
          reason: `Current phase "${phaseName}" gives GREEN for mainline flow, but North->East turn is intentionally blocked to avoid conflict with opposite flow.`,
        };
      }

      if (phaseName.includes("Protected Turn") && direction === "NORTH") {
        return {
          direction,
          color,
          reason: `Protected turn phase active. North->East turn is now allowed while South remains RED.`,
        };
      }

      return {
        direction,
        color,
        reason: `Current phase "${phaseName}" permits this direction with right-of-way.`,
      };
    }

    if (color === "YELLOW") {
      return {
        direction,
        color,
        reason: `Current phase "${phaseName}" is in clearance interval (YELLOW).`,
      };
    }

    return {
      direction,
      color,
      reason: `Conflicting movements are active in phase "${phaseName}", so this leg is held RED.`,
    };
  });
}

function getCycleTime(phases: PhaseSlice[]): number {
  return phases.reduce((sum, p) => sum + p.greenTime + p.yellowTime + p.allRedTime, 0);
}

function getLightStatesAtCyclePos(
  phases: PhaseSlice[],
  cyclePos: number
): Record<TDir, LightColor> {
  const states: Record<TDir, LightColor> = { NORTH: "RED", SOUTH: "RED", EAST: "RED" };

  let cursor = 0;
  for (const phase of phases) {
    const phaseEnd = cursor + phase.greenTime + phase.yellowTime + phase.allRedTime;
    if (cyclePos >= cursor && cyclePos < cursor + phase.greenTime) {
      phase.greenDirs.forEach((d) => { states[d] = "GREEN"; });
      break;
    } else if (cyclePos >= cursor + phase.greenTime && cyclePos < cursor + phase.greenTime + phase.yellowTime) {
      phase.greenDirs.forEach((d) => { states[d] = "YELLOW"; });
      break;
    }
    cursor = phaseEnd;
  }
  return states;
}

function getCurrentPhaseName(phases: PhaseSlice[], cyclePos: number): string {
  let cursor = 0;
  for (const phase of phases) {
    const phaseEnd = cursor + phase.greenTime + phase.yellowTime + phase.allRedTime;
    if (cyclePos < phaseEnd) return phase.name;
    cursor = phaseEnd;
  }
  return phases[phases.length - 1].name;
}

function getRemainingInCurrentPhase(phases: PhaseSlice[], cyclePos: number): number {
  let cursor = 0;
  for (const phase of phases) {
    const phaseEnd = cursor + phase.greenTime + phase.yellowTime + phase.allRedTime;
    if (cyclePos < phaseEnd) return phaseEnd - cyclePos;
    cursor = phaseEnd;
  }
  return 0;
}

// ── Propagation model ─────────────────────────────────────────────────────────

function computePropagation(
  fromCounts: TJunctionCounts,
  travelTimeSec: number
): { arrivingPcu: number; decayFactor: number } {
  const totalOutbound = fromCounts.NORTH + fromCounts.SOUTH + fromCounts.EAST;
  const decay = Math.max(0.3, 1 - travelTimeSec / 3600);
  return {
    arrivingPcu: Number((totalOutbound * decay).toFixed(1)),
    decayFactor: Number(decay.toFixed(3)),
  };
}

// ── Sub-components ────────────────────────────────────────────────────────────

function TrafficLight({ state, direction }: { state: LightColor; direction: TDir }) {
  return (
    <div className="flex flex-col items-center gap-1">
      <div className="text-[10px]" style={{ color: DIR_COLORS[direction] }}>
        {direction.charAt(0)}
      </div>
      <div className="w-8 h-20 bg-[#0a0f1a] rounded-full border border-[#1e3a5f] flex flex-col items-center justify-center gap-1.5 p-1.5">
        <div className={`w-5 h-5 rounded-full border border-white/10 transition-all duration-300 ${state === "RED" ? "shadow-[0_0_8px_2px_#ef4444]" : "opacity-20"}`}
          style={{ backgroundColor: state === "RED" ? "#ef4444" : "#3d0000" }} />
        <div className={`w-5 h-5 rounded-full border border-white/10 transition-all duration-300 ${state === "YELLOW" ? "shadow-[0_0_8px_2px_#eab308]" : "opacity-20"}`}
          style={{ backgroundColor: state === "YELLOW" ? "#eab308" : "#2d2600" }} />
        <div className={`w-5 h-5 rounded-full border border-white/10 transition-all duration-300 ${state === "GREEN" ? "shadow-[0_0_8px_2px_#22c55e]" : "opacity-20"}`}
          style={{ backgroundColor: state === "GREEN" ? "#22c55e" : "#002b10" }} />
      </div>
      <div className="text-[9px] font-bold" style={{ color: LIGHT_COLORS[state] }}>{state}</div>
    </div>
  );
}

function TJunctionDiagram({
  label,
  counts,
  lightStates,
  phaseName,
  remainingSec,
  highlight,
}: {
  label: string;
  counts: TJunctionCounts;
  lightStates: Record<TDir, LightColor>;
  phaseName: string;
  remainingSec: number;
  highlight: boolean;
}) {
  return (
    <div className={`bg-[#0a1628] rounded-2xl border-2 p-5 space-y-4 transition-all ${highlight ? "border-[#0ea5e9] shadow-lg shadow-[#0ea5e9]/20" : "border-[#1e3a5f]"}`}>
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[#f0f4f8] font-bold text-lg">{label}</span>
          <div className="text-xs text-[#64748b] mt-0.5">T-Junction (3-way)</div>
        </div>
        <div className="text-right">
          <div className="text-xs text-[#94a3b8]">{phaseName}</div>
          <div className="text-lg font-bold text-[#0ea5e9] font-mono">{remainingSec}s</div>
        </div>
      </div>

      {/* T-Junction Diagram + Signal Lights */}
      <div className="flex items-center gap-4">
        {/* Road diagram */}
        <div className="relative w-28 h-28 flex-shrink-0">
          {/* Road background */}
          <div className="absolute inset-0 rounded-lg bg-[#1a3a5c]/30" />

          {/* NORTH road */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-6 h-1/2 bg-[#1e3a5f] border-x border-[#0ea5e9]/20" />
          {/* SOUTH road */}
          <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-6 h-1/2 bg-[#1e3a5f] border-x border-[#0ea5e9]/20" />
          {/* EAST road (half only — T) */}
          <div className="absolute right-0 top-1/2 -translate-y-1/2 w-1/2 h-6 bg-[#1e3a5f] border-y border-[#0ea5e9]/20" />
          {/* Center box */}
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 bg-[#1a3a5c] rounded-sm border border-[#0ea5e9]/30" />

          {/* Signal indicators on roads */}
          <div
            className="absolute top-2 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full border border-white/20 transition-all"
            style={{ backgroundColor: LIGHT_COLORS[lightStates.NORTH], boxShadow: lightStates.NORTH !== "RED" ? `0 0 6px ${LIGHT_COLORS[lightStates.NORTH]}` : "none" }}
          />
          <div
            className="absolute bottom-2 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full border border-white/20 transition-all"
            style={{ backgroundColor: LIGHT_COLORS[lightStates.SOUTH], boxShadow: lightStates.SOUTH !== "RED" ? `0 0 6px ${LIGHT_COLORS[lightStates.SOUTH]}` : "none" }}
          />
          <div
            className="absolute right-2 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full border border-white/20 transition-all"
            style={{ backgroundColor: LIGHT_COLORS[lightStates.EAST], boxShadow: lightStates.EAST !== "RED" ? `0 0 6px ${LIGHT_COLORS[lightStates.EAST]}` : "none" }}
          />
        </div>

        {/* Traffic lights */}
        <div className="flex items-end gap-2 flex-1">
          {T_DIRS.map((dir) => (
            <TrafficLight key={dir} state={lightStates[dir]} direction={dir} />
          ))}
        </div>
      </div>

      {/* Vehicle counts */}
      <div className="grid grid-cols-3 gap-2">
        {T_DIRS.map((dir) => (
          <div key={dir} className="bg-[#1a3a5c]/40 rounded-lg p-2 text-center border border-[#1e3a5f]">
            <div className="flex items-center justify-center gap-1 text-[10px] mb-1" style={{ color: DIR_COLORS[dir] }}>
              {DIR_ICONS[dir]} {dir.charAt(0)}
            </div>
            <div className="text-sm font-bold text-[#f0f4f8]">{counts[dir]}</div>
            <div className="text-[9px] text-[#64748b]">PCU</div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Main Panel ────────────────────────────────────────────────────────────────

export function TJunctionDemoPanel() {
  // ── Config state ──────────────────────────────────────────────────────────
  const [countsA, setCountsA] = useState<TJunctionCounts>({ NORTH: 20, SOUTH: 15, EAST: 10 });
  const [countsB, setCountsB] = useState<TJunctionCounts>({ NORTH: 15, SOUTH: 25, EAST: 12 });
  const [roadsA, setRoadsA] = useState<RoadAvailability>({ NORTH: true, SOUTH: true, EAST: true });
  const [roadsB, setRoadsB] = useState<RoadAvailability>({ NORTH: true, SOUTH: true, EAST: true });
  const [connectorA, setConnectorA] = useState<TDir>("EAST");
  const [connectorB, setConnectorB] = useState<TDir>("EAST");
  const [distanceMeters, setDistanceMeters] = useState(800);
  const [speedKmh, setSpeedKmh] = useState(40);
  const [running, setRunning] = useState(false);
  const [clockSec, setClockSec] = useState(0);
  const [vehiclesInTransit, setVehiclesInTransit] = useState<VehicleInTransit[]>([]);
  const [autoSyncEnabled, setAutoSyncEnabled] = useState(true);
  const [espSyncState, setEspSyncState] = useState<"idle" | "syncing" | "success" | "error">("idle");
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const nextVehicleIdRef = useRef(1);
  const nextDispatchRef = useRef(0);
  const lastSyncSignatureRef = useRef("");

  const effectiveCountsA = useMemo(() => filterCountsByRoads(countsA, roadsA), [countsA, roadsA]);
  const effectiveCountsB = useMemo(() => filterCountsByRoads(countsB, roadsB), [countsB, roadsB]);

  // ── Computed signal plans ─────────────────────────────────────────────────
  const phasesA = useMemo(() => computeTJunctionPhases(effectiveCountsA), [effectiveCountsA]);
  const phasesB = useMemo(() => computeTJunctionPhases(effectiveCountsB), [effectiveCountsB]);
  const cycleA = useMemo(() => getCycleTime(phasesA), [phasesA]);
  const cycleB = useMemo(() => getCycleTime(phasesB), [phasesB]);

  // ── Travel time ───────────────────────────────────────────────────────────
  const travelTimeSec = useMemo(
    () => Math.max(1, Math.round((distanceMeters / 1000 / speedKmh) * 3600)),
    [distanceMeters, speedKmh]
  );

  // ── Green wave offset: Junction B starts green travelTime after A ─────────
  const greenWaveOffsetB = useMemo(() => travelTimeSec % cycleA, [travelTimeSec, cycleA]);

  // ── Clock positions ───────────────────────────────────────────────────────
  const cyclePosA = clockSec % cycleA;
  const cyclePosB = ((clockSec - greenWaveOffsetB) % cycleB + cycleB) % cycleB;

  const baseLightStatesA = useMemo(() => getLightStatesAtCyclePos(phasesA, cyclePosA), [phasesA, cyclePosA]);
  const baseLightStatesB = useMemo(() => getLightStatesAtCyclePos(phasesB, cyclePosB), [phasesB, cyclePosB]);
  const lightStatesA = useMemo(() => applyRoadAvailability(baseLightStatesA, roadsA), [baseLightStatesA, roadsA]);
  const lightStatesB = useMemo(() => applyRoadAvailability(baseLightStatesB, roadsB), [baseLightStatesB, roadsB]);
  const phaseNameA = useMemo(() => getCurrentPhaseName(phasesA, cyclePosA), [phasesA, cyclePosA]);
  const phaseNameB = useMemo(() => getCurrentPhaseName(phasesB, cyclePosB), [phasesB, cyclePosB]);
  const remainA = useMemo(() => getRemainingInCurrentPhase(phasesA, cyclePosA), [phasesA, cyclePosA]);
  const remainB = useMemo(() => getRemainingInCurrentPhase(phasesB, cyclePosB), [phasesB, cyclePosB]);
  const colorReasonsA = useMemo(() => buildColorReasoning(phaseNameA, lightStatesA, roadsA), [phaseNameA, lightStatesA, roadsA]);
  const colorReasonsB = useMemo(() => buildColorReasoning(phaseNameB, lightStatesB, roadsB), [phaseNameB, lightStatesB, roadsB]);
  const currentLightStates = useMemo(() => ({
    m1: lightStatesA.NORTH.toLowerCase(),
    m2: lightStatesA.SOUTH.toLowerCase(),
    m3: lightStatesA.EAST.toLowerCase(),
    m4: lightStatesB.NORTH.toLowerCase(),
    m5: lightStatesB.SOUTH.toLowerCase(),
    m6: lightStatesB.EAST.toLowerCase(),
  }), [lightStatesA, lightStatesB]);
  const syncSignature = useMemo(() => JSON.stringify({
    currentLightStates,
    connectorA,
    connectorB,
    distanceMeters,
    speedKmh,
    cycleA,
    cycleB,
    greenWaveOffsetB,
    roadsA,
    roadsB,
    countsA,
    countsB,
  }), [
    currentLightStates,
    connectorA,
    connectorB,
    distanceMeters,
    speedKmh,
    cycleA,
    cycleB,
    greenWaveOffsetB,
    roadsA,
    roadsB,
    countsA,
    countsB,
  ]);

  // ── Propagation ───────────────────────────────────────────────────────────
  const propAtoB = useMemo(() => computePropagation(countsA, travelTimeSec), [countsA, travelTimeSec]);
  const propBtoA = useMemo(() => computePropagation(countsB, travelTimeSec), [countsB, travelTimeSec]);

  // ── Vehicle dispatch logic ────────────────────────────────────────────────
  const tryDispatchVehicle = useCallback((currentSec: number, statesA: Record<TDir, LightColor>, statesB: Record<TDir, LightColor>) => {
    if (currentSec < nextDispatchRef.current) return;

    const connectorDemand = effectiveCountsA[connectorA] + effectiveCountsB[connectorB] + 1;
    const interval = Math.max(3, Math.round(60 / connectorDemand));

    const canAtoB = roadsA[connectorA] && roadsB[connectorB] && statesA[connectorA] === "GREEN";
    const canBtoA = roadsB[connectorB] && roadsA[connectorA] && statesB[connectorB] === "GREEN";

    if (canAtoB && Math.random() < 0.6) {
      const newVehicle: VehicleInTransit = {
        id: `v${nextVehicleIdRef.current++}`,
        fromJunction: "A",
        toJunction: "B",
        departedAtSecond: currentSec,
        arrivalAtSecond: currentSec + travelTimeSec,
        pcu: Number((0.8 + Math.random() * 0.5).toFixed(1)),
        color: LIGHT_COLORS.GREEN,
      };
      setVehiclesInTransit((prev) => [...prev.slice(-8), newVehicle]);
    }

    if (canBtoA && Math.random() < 0.4) {
      const newVehicle: VehicleInTransit = {
        id: `v${nextVehicleIdRef.current++}`,
        fromJunction: "B",
        toJunction: "A",
        departedAtSecond: currentSec,
        arrivalAtSecond: currentSec + travelTimeSec,
        pcu: Number((0.8 + Math.random() * 0.5).toFixed(1)),
        color: "#f97316",
      };
      setVehiclesInTransit((prev) => [...prev.slice(-8), newVehicle]);
    }

    nextDispatchRef.current = currentSec + interval;
  }, [connectorA, connectorB, effectiveCountsA, effectiveCountsB, roadsA, roadsB, travelTimeSec]);

  // ── Clock tick ────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!running) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }

    intervalRef.current = setInterval(() => {
      setClockSec((prev) => {
        const next = prev + 1;
        const posA = next % cycleA;
        const posB = ((next - greenWaveOffsetB) % cycleB + cycleB) % cycleB;
        const stA = applyRoadAvailability(getLightStatesAtCyclePos(phasesA, posA), roadsA);
        const stB = applyRoadAvailability(getLightStatesAtCyclePos(phasesB, posB), roadsB);
        tryDispatchVehicle(next, stA, stB);
        return next;
      });
    }, 1000);

    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [running, cycleA, cycleB, phasesA, phasesB, greenWaveOffsetB, roadsA, roadsB, tryDispatchVehicle]);

  // ── Clean up arrived vehicles ─────────────────────────────────────────────
  useEffect(() => {
    setVehiclesInTransit((prev) => prev.filter((v) => v.arrivalAtSecond > clockSec));
  }, [clockSec]);

  const syncCurrentStateToEsp = useCallback(async (signature: string) => {
    setEspSyncState("syncing");

    try {
      const moduleAssignments = [
        { moduleId: "m1", junctionId: "__demo_A", direction: "NORTH", label: "Junction A NORTH" },
        { moduleId: "m2", junctionId: "__demo_A", direction: "SOUTH", label: "Junction A SOUTH" },
        { moduleId: "m3", junctionId: "__demo_A", direction: "EAST", label: "Junction A EAST" },
        { moduleId: "m4", junctionId: "__demo_B", direction: "NORTH", label: "Junction B NORTH" },
        { moduleId: "m5", junctionId: "__demo_B", direction: "SOUTH", label: "Junction B SOUTH" },
        { moduleId: "m6", junctionId: "__demo_B", direction: "EAST", label: "Junction B EAST" },
      ];

      const res = await fetch("/api/traffic/t-junction-demo", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          countsA,
          countsB,
          effectiveCountsA,
          effectiveCountsB,
          roadsA,
          roadsB,
          connectorA,
          connectorB,
          distanceMeters,
          speedKmh,
          currentLightStates,
          travelTimeSec,
          cycleTimeA: cycleA,
          cycleTimeB: cycleB,
          greenWaveOffsetSeconds: greenWaveOffsetB,
          colorReasonsA,
          colorReasonsB,
          moduleAssignments,
        }),
      });

      if (!res.ok) {
        throw new Error("Failed to sync state");
      }

      lastSyncSignatureRef.current = signature;
      setLastSyncedAt(new Date().toLocaleTimeString());
      setEspSyncState("success");
    } catch {
      setEspSyncState("error");
    }
  }, [
    countsA,
    countsB,
    effectiveCountsA,
    effectiveCountsB,
    roadsA,
    roadsB,
    connectorA,
    connectorB,
    distanceMeters,
    speedKmh,
    currentLightStates,
    travelTimeSec,
    cycleA,
    cycleB,
    greenWaveOffsetB,
    colorReasonsA,
    colorReasonsB,
  ]);

  // Auto-sync whenever cycle is running and effective output changed.
  useEffect(() => {
    if (!running || !autoSyncEnabled) {
      if (!running) {
        setEspSyncState("idle");
      }
      return;
    }

    if (lastSyncSignatureRef.current === syncSignature) {
      return;
    }

    void syncCurrentStateToEsp(syncSignature);
  }, [running, autoSyncEnabled, syncSignature, syncCurrentStateToEsp]);

  useEffect(() => {
    if (autoSyncEnabled) {
      return;
    }

    setEspSyncState("idle");
  }, [autoSyncEnabled]);

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6 rounded-3xl border border-[#123356] bg-[radial-gradient(circle_at_top_right,_rgba(14,165,233,0.12),_transparent_52%),radial-gradient(circle_at_bottom_left,_rgba(249,115,22,0.1),_transparent_45%),linear-gradient(180deg,#071224_0%,#06101d_100%)] p-4 md:p-6">
      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div>
          <h2 className="text-[#f0f4f8] font-bold text-xl flex items-center gap-2">
            <Zap className="w-5 h-5 text-[#f97316]" />
            T-Junction Two-Node Demo
          </h2>
          <p className="text-sm text-[#94a3b8] mt-1">
            Two T-junctions (3-way). Manual vehicle input. Live signal cycling. Inter-junction vehicle propagation.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => { setRunning(false); setClockSec(0); setVehiclesInTransit([]); nextDispatchRef.current = 0; }}
            className="px-3 py-2 bg-[#1a3a5c] hover:bg-[#1e3a5c] text-[#94a3b8] rounded-lg text-sm flex items-center gap-1.5"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Reset
          </button>
          <button
            onClick={() => setRunning((r) => !r)}
            className={`px-4 py-2 rounded-xl font-semibold text-sm flex items-center gap-2 transition-all ${running ? "bg-red-500/20 text-red-400 border border-red-500/30" : "bg-[#0ea5e9] text-white"}`}
          >
            {running ? <><Pause className="w-4 h-4" /> Pause</> : <><Play className="w-4 h-4" /> Start Cycle</>}
          </button>
        </div>
      </div>

      {/* Live clock badge */}
      {running && (
        <div className="flex items-center gap-2 text-sm text-[#0ea5e9] font-mono">
          <Activity className="w-4 h-4 animate-pulse" />
          Elapsed: {clockSec}s &nbsp;|&nbsp; A pos: {cyclePosA}s / {cycleA}s &nbsp;|&nbsp; B pos: {cyclePosB}s / {cycleB}s
        </div>
      )}

      {/* ── Config row ── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2 bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-5 space-y-4">
          <h3 className="text-[#f0f4f8] font-semibold flex items-center gap-2">
            <Route className="w-4 h-4 text-[#0ea5e9]" /> Connection Configuration
          </h3>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-[#94a3b8] text-xs block mb-1.5">Distance between junctions (metres)</label>
              <input
                type="number"
                min="50"
                max="10000"
                value={distanceMeters}
                onChange={(e) => setDistanceMeters(Math.max(50, Math.min(10000, parseInt(e.target.value) || 800)))}
                className="w-full px-3 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] font-mono text-sm focus:outline-none focus:border-[#0ea5e9]"
              />
            </div>
            <div>
              <label className="text-[#94a3b8] text-xs block mb-1.5">Average vehicle speed (km/h)</label>
              <input
                type="number"
                min="5"
                max="120"
                value={speedKmh}
                onChange={(e) => setSpeedKmh(Math.max(5, Math.min(120, parseInt(e.target.value) || 40)))}
                className="w-full px-3 py-2.5 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] font-mono text-sm focus:outline-none focus:border-[#0ea5e9]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-[#1a3a5c]/35 rounded-lg border border-[#1e3a5f] p-3 space-y-2">
              <div className="text-xs text-[#94a3b8]">Inter-junction connected leg</div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-[10px] text-[#64748b]">Junction A connector</label>
                  <select
                    value={connectorA}
                    onChange={(e) => setConnectorA(e.target.value as TDir)}
                    className="w-full mt-1 px-2 py-2 bg-[#0f2847] border border-[#1e3a5f] rounded text-[#f0f4f8] text-xs"
                  >
                    {T_DIRS.map((dir) => <option key={`ca-${dir}`} value={dir}>{dir}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-[10px] text-[#64748b]">Junction B connector</label>
                  <select
                    value={connectorB}
                    onChange={(e) => setConnectorB(e.target.value as TDir)}
                    className="w-full mt-1 px-2 py-2 bg-[#0f2847] border border-[#1e3a5f] rounded text-[#f0f4f8] text-xs"
                  >
                    {T_DIRS.map((dir) => <option key={`cb-${dir}`} value={dir}>{dir}</option>)}
                  </select>
                </div>
              </div>
              <div className="text-[10px] text-[#94a3b8]">
                Vehicle propagation between A and B is allowed only when these selected connector legs are GREEN.
              </div>
            </div>

            <div className="bg-[#1a3a5c]/35 rounded-lg border border-[#1e3a5f] p-3 space-y-2">
              <div className="text-xs text-[#94a3b8]">Road availability (disable non-existing roads)</div>
              <div className="grid grid-cols-2 gap-2 text-[11px] text-[#94a3b8]">
                <div className="space-y-1.5">
                  <div className="text-[10px] text-[#64748b]">Junction A</div>
                  {T_DIRS.map((dir) => (
                    <label key={`ra-${dir}`} className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={roadsA[dir]}
                        onChange={(e) => setRoadsA((prev) => ({ ...prev, [dir]: e.target.checked }))}
                      />
                      <span>{dir}</span>
                    </label>
                  ))}
                </div>
                <div className="space-y-1.5">
                  <div className="text-[10px] text-[#64748b]">Junction B</div>
                  {T_DIRS.map((dir) => (
                    <label key={`rb-${dir}`} className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={roadsB[dir]}
                        onChange={(e) => setRoadsB((prev) => ({ ...prev, [dir]: e.target.checked }))}
                      />
                      <span>{dir}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </div>
          {/* Connection visual */}
          <div className="flex items-center gap-3 py-2">
            <div className="px-3 py-1.5 bg-[#0ea5e9]/10 border border-[#0ea5e9]/30 rounded-lg text-[#0ea5e9] font-bold text-sm">A</div>
            <div className="flex-1 relative h-2 bg-[#1e3a5f] rounded-full overflow-hidden">
              {vehiclesInTransit.filter((v) => v.fromJunction === "A").map((v) => {
                const progress = Math.min(1, (clockSec - v.departedAtSecond) / travelTimeSec);
                return (
                  <div
                    key={v.id}
                    className="absolute top-0 w-3 h-full rounded-full transition-all"
                    style={{ left: `${progress * 97}%`, backgroundColor: v.color }}
                  />
                );
              })}
              {vehiclesInTransit.filter((v) => v.fromJunction === "B").map((v) => {
                const progress = Math.min(1, (clockSec - v.departedAtSecond) / travelTimeSec);
                return (
                  <div
                    key={v.id}
                    className="absolute top-0 w-3 h-full rounded-full transition-all"
                    style={{ right: `${progress * 97}%`, backgroundColor: v.color }}
                  />
                );
              })}
            </div>
            <div className="px-3 py-1.5 bg-[#f97316]/10 border border-[#f97316]/30 rounded-lg text-[#f97316] font-bold text-sm">B</div>
          </div>
          <div className="grid grid-cols-3 gap-3 text-sm text-center">
            <div className="bg-[#1a3a5c]/40 rounded-lg p-2">
              <div className="text-[10px] text-[#64748b]">Travel Time</div>
              <div className="font-bold text-[#0ea5e9] font-mono">{travelTimeSec}s</div>
              <div className="text-[10px] text-[#64748b]">({(travelTimeSec / 60).toFixed(1)} min)</div>
            </div>
            <div className="bg-[#1a3a5c]/40 rounded-lg p-2">
              <div className="text-[10px] text-[#64748b]">A→B Flow</div>
              <div className="font-bold text-green-400 font-mono">{propAtoB.arrivingPcu} PCU</div>
              <div className="text-[10px] text-[#64748b]">decay ×{propAtoB.decayFactor}</div>
            </div>
            <div className="bg-[#1a3a5c]/40 rounded-lg p-2">
              <div className="text-[10px] text-[#64748b]">Green Wave Offset</div>
              <div className="font-bold text-[#f97316] font-mono">{greenWaveOffsetB}s</div>
              <div className="text-[10px] text-[#64748b]">B delayed from A</div>
            </div>
          </div>
        </div>

        {/* Info box */}
        <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-5 space-y-3">
          <h3 className="text-[#f0f4f8] font-semibold flex items-center gap-2">
            <Info className="w-4 h-4 text-[#94a3b8]" /> Signal Logic
          </h3>
          <div className="space-y-2 text-xs text-[#94a3b8]">
            <div className="flex items-start gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-green-400 mt-1.5 flex-shrink-0" />
              <span>Webster's formula on 3 competing streams (N, S, E)</span>
            </div>
            <div className="flex items-start gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-[#0ea5e9] mt-1.5 flex-shrink-0" />
              <span>Phase 1: N–S through (main road priority)</span>
            </div>
            <div className="flex items-start gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-[#f59e0b] mt-1.5 flex-shrink-0" />
              <span>Phase 2: EAST side road turns</span>
            </div>
            <div className="flex items-start gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-[#f97316] mt-1.5 flex-shrink-0" />
              <span>Green wave: B offset = travel time mod cycle time</span>
            </div>
            <div className="flex items-start gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-[#94a3b8] mt-1.5 flex-shrink-0" />
              <span>Vehicle decay: max(0.3, 1 − T/3600) per Python engine model</span>
            </div>
          </div>

          <div className="mt-3 pt-3 border-t border-[#1e3a5f] space-y-1.5">
            <div className="flex justify-between text-xs">
              <span className="text-[#64748b]">Cycle A</span>
              <span className="text-[#f0f4f8] font-mono">{cycleA}s</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-[#64748b]">Cycle B</span>
              <span className="text-[#f0f4f8] font-mono">{cycleB}s</span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-[#64748b]">Vehicles in transit</span>
              <span className="text-[#f0f4f8] font-mono">{vehiclesInTransit.length}</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Vehicle count editors ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <TCountEditor
          label="Junction A"
          counts={countsA}
          onChange={setCountsA}
          phases={phasesA}
          color="#0ea5e9"
        />
        <TCountEditor
          label="Junction B"
          counts={countsB}
          onChange={setCountsB}
          phases={phasesB}
          color="#f97316"
        />
      </div>

      {/* ── Live junction diagrams ── */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <TJunctionDiagram
          label="Junction A"
          counts={countsA}
          lightStates={lightStatesA}
          phaseName={phaseNameA}
          remainingSec={remainA}
          highlight={running}
        />
        <TJunctionDiagram
          label="Junction B"
          counts={countsB}
          lightStates={lightStatesB}
          phaseName={phaseNameB}
          remainingSec={remainB}
          highlight={running}
        />
      </div>

      {/* ── Phase timeline ── */}
      <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-5">
        <h3 className="text-[#f0f4f8] font-semibold mb-4 flex items-center gap-2">
          <Timer className="w-4 h-4 text-[#0ea5e9]" /> Phase Timeline (full cycle)
        </h3>
        <div className="space-y-3">
          {[
            { label: "Junction A", phases: phasesA, cycleTime: cycleA, pos: cyclePosA },
            { label: "Junction B", phases: phasesB, cycleTime: cycleB, pos: cyclePosB },
          ].map(({ label, phases, cycleTime, pos }) => (
            <div key={label} className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#94a3b8] font-medium">{label}</span>
                <span className="text-[#0ea5e9] font-mono">{cycleTime}s cycle</span>
              </div>
              <div className="flex h-7 rounded-lg overflow-hidden relative">
                {phases.flatMap((phase) => [
                  { type: "green", dur: phase.greenTime, dirs: phase.greenDirs, name: phase.name },
                  { type: "yellow", dur: phase.yellowTime, dirs: phase.greenDirs, name: "Yellow" },
                  { type: "red", dur: phase.allRedTime, dirs: [], name: "All Red" },
                ]).map((slice, i) => (
                  <div
                    key={i}
                    className="h-full flex items-center justify-center text-[9px] font-bold border-r border-black/20 last:border-0"
                    style={{
                      width: `${(slice.dur / cycleTime) * 100}%`,
                      backgroundColor:
                        slice.type === "green" ? "#22c55e33" :
                        slice.type === "yellow" ? "#eab30833" : "#ef444433",
                      color:
                        slice.type === "green" ? "#22c55e" :
                        slice.type === "yellow" ? "#eab308" : "#ef4444",
                    }}
                    title={`${slice.name}: ${slice.dur}s`}
                  >
                    {slice.dur >= 10 ? `${slice.dur}s` : ""}
                  </div>
                ))}
                {/* Current position cursor */}
                <div
                  className="absolute top-0 w-0.5 h-full bg-white/80 z-10 transition-all"
                  style={{ left: `${(pos / cycleTime) * 100}%` }}
                />
              </div>
            </div>
          ))}
        </div>
        {/* Legend */}
        <div className="flex items-center gap-4 mt-3 text-xs text-[#94a3b8]">
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-green-500/30 inline-block" />Green</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-yellow-500/30 inline-block" />Yellow</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-red-500/30 inline-block" />All Red</span>
          <span className="flex items-center gap-1"><span className="w-0.5 h-4 bg-white/80 inline-block" />Current</span>
        </div>
      </div>

      {/* ── Vehicles in transit log ── */}
      {vehiclesInTransit.length > 0 && (
        <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-5">
          <h3 className="text-[#f0f4f8] font-semibold mb-3 flex items-center gap-2">
            <Car className="w-4 h-4 text-[#0ea5e9]" /> Vehicles In Transit
          </h3>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
            {vehiclesInTransit.map((v) => {
              const progress = Math.min(1, (clockSec - v.departedAtSecond) / travelTimeSec);
              const remainSec = Math.max(0, v.arrivalAtSecond - clockSec);
              return (
                <div key={v.id} className="bg-[#1a3a5c]/50 rounded-lg p-2.5 border border-[#1e3a5f]">
                  <div className="flex items-center justify-between text-xs mb-2">
                    <span className="font-bold" style={{ color: v.color }}>{v.fromJunction} → {v.toJunction}</span>
                    <span className="text-[#94a3b8]">{v.pcu} PCU</span>
                  </div>
                  <div className="h-1.5 bg-[#1e3a5f] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${progress * 100}%`, backgroundColor: v.color }}
                    />
                  </div>
                  <div className="text-[10px] text-[#64748b] mt-1">{remainSec}s remaining</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Explainability report ── */}
      <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-5 space-y-4">
        <h3 className="text-[#f0f4f8] font-semibold flex items-center gap-2">
          <Info className="w-4 h-4 text-[#0ea5e9]" /> Live Logic Report
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="bg-[#1a3a5c]/40 border border-[#1e3a5f] rounded-lg p-3">
            <div className="text-[#64748b]">Connection Rule</div>
            <div className="text-[#f0f4f8] mt-1">A:{connectorA} <span className="text-[#64748b]">↔</span> B:{connectorB}</div>
            <div className="text-[#94a3b8] mt-1">Only connector legs can transmit vehicles between junctions.</div>
          </div>
          <div className="bg-[#1a3a5c]/40 border border-[#1e3a5f] rounded-lg p-3">
            <div className="text-[#64748b]">3-Way Turn Safety Rule</div>
            <div className="text-[#f0f4f8] mt-1">{"North -> East turn is blocked while NORTH+SOUTH are green together."}</div>
            <div className="text-[#94a3b8] mt-1">{"Turn is released only in \"N->E Protected Turn\" phase where SOUTH is held RED."}</div>
          </div>
          <div className="bg-[#1a3a5c]/40 border border-[#1e3a5f] rounded-lg p-3">
            <div className="text-[#64748b]">Road Existence Rule</div>
            <div className="text-[#f0f4f8] mt-1">Missing road legs are hard-forced RED.</div>
            <div className="text-[#94a3b8] mt-1">Prevents invalid greens on non-existing approaches.</div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <ColorReasonCard title="Junction A" items={colorReasonsA} />
          <ColorReasonCard title="Junction B" items={colorReasonsB} />
        </div>
      </div>

      {/* ── ESP32 auto-sync ── */}
      <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-5">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h3 className="text-[#f0f4f8] font-semibold flex items-center gap-2">
              <Wifi className="w-4 h-4 text-[#0ea5e9]" /> ESP32 Auto Sync
            </h3>
            <p className="text-xs text-[#64748b] mt-1">
              While cycle is running, every light-state change is pushed automatically to <span className="text-[#0ea5e9]">/api/traffic-status</span> feed.
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm text-[#cbd5e1]">
            <input
              type="checkbox"
              checked={autoSyncEnabled}
              onChange={(e) => setAutoSyncEnabled(e.target.checked)}
              className="h-4 w-4 accent-[#0ea5e9]"
            />
            Auto push enabled
          </label>
        </div>

        {/* Current m1-m6 preview */}
        <div className="mt-4 grid grid-cols-3 md:grid-cols-6 gap-2">
          {(["m1", "m2", "m3", "m4", "m5", "m6"] as const).map((mid, i) => {
            const isA = i < 3;
            const dir = T_DIRS[i % 3];
            const state = isA ? lightStatesA[dir] : lightStatesB[dir];
            return (
              <div key={mid} className="rounded-lg bg-[#1a3a5c]/50 border border-[#1e3a5f] p-2.5 text-center">
                <div className="text-[10px] text-[#64748b] uppercase">{mid}</div>
                <div
                  className="w-8 h-8 rounded-full mx-auto my-1.5 border-2 border-white/10 transition-all"
                  style={{
                    backgroundColor: LIGHT_COLORS[state],
                    boxShadow: `0 0 8px 2px ${LIGHT_COLORS[state]}60`,
                  }}
                />
                <div className="text-[10px] font-bold" style={{ color: LIGHT_COLORS[state] }}>{state}</div>
                <div className="text-[10px] text-[#94a3b8]">{isA ? "A" : "B"}·{dir.charAt(0)}</div>
              </div>
            );
          })}
        </div>

        <div className={`mt-3 px-4 py-2 rounded-lg text-sm flex items-center gap-2 ${
          espSyncState === "success"
            ? "bg-green-500/10 border border-green-500/30 text-green-400"
            : espSyncState === "error"
              ? "bg-red-500/10 border border-red-500/30 text-red-400"
              : espSyncState === "syncing"
                ? "bg-sky-500/10 border border-sky-500/30 text-sky-300"
                : "bg-slate-500/10 border border-slate-500/30 text-slate-300"
        }`}>
          {espSyncState === "error" && <AlertCircle className="w-4 h-4" />}
          {espSyncState === "syncing" && <div className="w-4 h-4 border-2 border-sky-200/30 border-t-sky-300 rounded-full animate-spin" />}
          {espSyncState === "idle" && <Activity className="w-4 h-4" />}
          {espSyncState === "success" && <Activity className="w-4 h-4" />}
          <span>
            {espSyncState === "error" && "Auto sync failed. Check server connection or API route."}
            {espSyncState === "syncing" && "Syncing live light state to ESP32 feed..."}
            {espSyncState === "idle" && (autoSyncEnabled ? "Auto sync waiting for cycle start." : "Auto sync is paused.")}
            {espSyncState === "success" && `Synced successfully${lastSyncedAt ? ` at ${lastSyncedAt}` : ""}. ESP32 reads new state on next poll.`}
          </span>
        </div>
      </div>
    </div>
  );
}

// ── Count Editor ──────────────────────────────────────────────────────────────

function TCountEditor({
  label,
  counts,
  onChange,
  phases,
  color,
}: {
  label: string;
  counts: TJunctionCounts;
  onChange: (c: TJunctionCounts) => void;
  phases: PhaseSlice[];
  color: string;
}) {
  const totalPcu = counts.NORTH + counts.SOUTH + counts.EAST;
  const flowRates: Record<TDir, number> = {
    NORTH: counts.NORTH * 12,
    SOUTH: counts.SOUTH * 12,
    EAST: counts.EAST * 12,
  };
  const satR = 1800;
  const yValues: Record<TDir, string> = {
    NORTH: (flowRates.NORTH / satR).toFixed(3),
    SOUTH: (flowRates.SOUTH / satR).toFixed(3),
    EAST: (flowRates.EAST / satR).toFixed(3),
  };

  return (
    <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-5 space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-[#f0f4f8] font-semibold" style={{ color }}>{label}</h3>
        <span className="text-sm font-bold" style={{ color }}>{totalPcu} PCU total</span>
      </div>

      <div className="space-y-3">
        {T_DIRS.map((dir) => (
          <div key={dir}>
            <label className="flex items-center gap-1.5 text-xs mb-1">
              <span style={{ color: DIR_COLORS[dir] }}>{DIR_ICONS[dir]}</span>
              <span className="text-[#94a3b8]">{dir}</span>
              <span className="ml-auto font-bold" style={{ color: DIR_COLORS[dir] }}>{counts[dir]} PCU</span>
              <span className="text-[#64748b] ml-1">y={yValues[dir]}</span>
            </label>
            <input
              type="range"
              min="0"
              max="80"
              value={counts[dir]}
              onChange={(e) => onChange({ ...counts, [dir]: parseInt(e.target.value) || 0 })}
              className="w-full h-2 bg-[#1e3a5f] rounded-lg appearance-none cursor-pointer"
              style={{ accentColor: color }}
            />
          </div>
        ))}
      </div>

      {/* Phase plan summary */}
      <div className="border-t border-[#1e3a5f] pt-3 space-y-1.5">
        <div className="text-xs text-[#64748b] mb-2">Webster result</div>
        {phases.map((p) => (
          <div key={p.name} className="flex items-center justify-between text-xs">
            <span className="text-[#94a3b8]">{p.name}</span>
            <span className="text-[#f0f4f8] font-mono">
              🟢{p.greenTime}s 🟡{p.yellowTime}s 🔴{p.allRedTime}s
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ColorReasonCard({ title, items }: { title: string; items: JunctionColorReason[] }) {
  return (
    <div className="bg-[#1a3a5c]/35 border border-[#1e3a5f] rounded-lg p-3">
      <div className="text-sm font-semibold text-[#f0f4f8] mb-2">{title} Color Decision</div>
      <div className="space-y-2">
        {items.map((item) => (
          <div key={`${title}-${item.direction}`} className="rounded-md bg-[#0f2847]/70 border border-[#1e3a5f] p-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#94a3b8]">{item.direction}</span>
              <span className="font-bold" style={{ color: LIGHT_COLORS[item.color] }}>{item.color}</span>
            </div>
            <div className="text-[11px] text-[#cbd5e1] mt-1">{item.reason}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
