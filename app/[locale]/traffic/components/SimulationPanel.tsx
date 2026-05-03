"use client";

import { useState } from "react";
import { PhaseTimeline } from "./PhaseTimeline";

interface SimulationPanelProps {
  junctionId: string;
  onSimulationResult?: (result: any) => void;
  className?: string;
}

export function SimulationPanel({
  junctionId,
  onSimulationResult,
  className = ""
}: SimulationPanelProps) {
  const [counts, setCounts] = useState({
    NORTH: 20,
    SOUTH: 20,
    EAST: 30,
    WEST: 15,
  });
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  const handlePreset = (preset: string) => {
    const presets: Record<string, typeof counts> = {
      morning: { NORTH: 50, SOUTH: 40, EAST: 30, WEST: 25 },
      evening: { NORTH: 30, SOUTH: 25, EAST: 60, WEST: 50 },
      night: { NORTH: 5, SOUTH: 5, EAST: 8, WEST: 4 },
      random: {
        NORTH: Math.floor(Math.random() * 60),
        SOUTH: Math.floor(Math.random() * 60),
        EAST: Math.floor(Math.random() * 60),
        WEST: Math.floor(Math.random() * 60),
      },
      accident: { NORTH: 80, SOUTH: 15, EAST: 20, WEST: 10 },
    };

    setCounts(presets[preset] || counts);
    setResult(null);
  };

  const handleRunSimulation = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/traffic/simulation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          junctionId,
          ...counts,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        setResult(data.data || data);
        onSimulationResult?.(data.data || data);
      }
    } catch (error) {
      console.error("Simulation failed:", error);
    } finally {
      setLoading(false);
    }
  };

  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div className={`space-y-6 ${className}`}>
      {/* Vehicle Count Inputs */}
      <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
        <h3 className="text-[#f0f4f8] font-bold mb-4">Vehicle Counts</h3>
        <div className="space-y-4">
          {["NORTH", "SOUTH", "EAST", "WEST"].map((dir) => (
            <div key={dir}>
              <div className="flex justify-between mb-2">
                <label className="text-[#94a3b8] text-sm">{dir}</label>
                <span className="text-[#f0f4f8] font-semibold">{counts[dir as keyof typeof counts]}</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={counts[dir as keyof typeof counts]}
                onChange={(e) =>
                  setCounts((prev) => ({
                    ...prev,
                    [dir]: parseInt(e.target.value),
                  }))
                }
                className="w-full"
              />
              <input
                type="number"
                min="0"
                value={counts[dir as keyof typeof counts]}
                onChange={(e) =>
                  setCounts((prev) => ({
                    ...prev,
                    [dir]: parseInt(e.target.value) || 0,
                  }))
                }
                className="w-full mt-2 px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
              />
            </div>
          ))}

          <div className="pt-4 border-t border-[#1e3a5f]">
            <p className="text-[#94a3b8] text-sm">Total: <span className="text-[#f0f4f8] font-semibold">{total}</span></p>
          </div>
        </div>
      </div>

      {/* Preset Buttons */}
      <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
        <h3 className="text-[#f0f4f8] font-bold mb-4">Presets</h3>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          {[
            { key: "morning", label: "🌅 Morning Rush" },
            { key: "evening", label: "🌆 Evening Rush" },
            { key: "night", label: "🌙 Night Time" },
            { key: "random", label: "🎲 Randomize" },
            { key: "accident", label: "⚠️ Accident" },
          ].map((preset) => (
            <button
              key={preset.key}
              onClick={() => handlePreset(preset.key)}
              className="px-3 py-2 bg-[#1a3a5c] hover:bg-[#1e3a5c] text-[#94a3b8] hover:text-[#0ea5e9] rounded-lg text-sm font-semibold transition-colors"
            >
              {preset.label}
            </button>
          ))}
          <button
            onClick={() => setCounts({ NORTH: 0, SOUTH: 0, EAST: 0, WEST: 0 })}
            className="px-3 py-2 bg-red-600/20 hover:bg-red-600/30 text-red-400 rounded-lg text-sm font-semibold transition-colors"
          >
            🗑️ Clear All
          </button>
        </div>
      </div>

      {/* Run Button */}
      <button
        onClick={handleRunSimulation}
        disabled={loading}
        className="w-full px-6 py-3 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 disabled:opacity-50 text-white rounded-lg font-semibold transition-colors"
      >
        {loading ? "Running Simulation..." : "▶ Run Simulation"}
      </button>

      {/* Results */}
      {result && (
        <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6 space-y-4">
          <h3 className="text-[#f0f4f8] font-bold">Simulation Results</h3>

          {/* Phase Timeline if available */}
          {result.phases && (
            <PhaseTimeline
              phases={result.phases}
              currentPhaseIndex={0}
              timeInCurrentPhase={0}
            />
          )}

          {/* Reasoning */}
          {result.reasoning && (
            <div className="bg-[#1a3a5c] rounded-lg p-4">
              <p className="text-[#94a3b8] text-sm">{result.reasoning}</p>
            </div>
          )}

          {/* Cycle Time */}
          {result.totalCycleTime && (
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-[#94a3b8] text-sm">Cycle Time</p>
                <p className="text-[#f0f4f8] text-2xl font-bold">{result.totalCycleTime}s</p>
              </div>
              <div>
                <p className="text-[#94a3b8] text-sm">Efficiency</p>
                <p className="text-[#f0f4f8] text-2xl font-bold">{result.efficiency || "N/A"}%</p>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
