"use client";

import { useState, useEffect } from "react";
import { LoadingSpinner } from "../components/LoadingSpinner";
import { JunctionVisualizer } from "../components/JunctionVisualizer";
import { TrafficLightVisualizer } from "../components/TrafficLightVisualizer";
import { PhaseTimeline } from "../components/PhaseTimeline";
import { Play, Pause, RotateCcw, Settings } from "lucide-react";

export default function TrafficLightsPage() {
  const [junctions, setJunctions] = useState<any[]>([]);
  const [selectedJunction, setSelectedJunction] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isAutoMode, setIsAutoMode] = useState(true);
  const [manualPhase, setManualPhase] = useState<string>("");
  const [currentPhase, setCurrentPhase] = useState<any>(null);
  const [phaseHistory, setPhaseHistory] = useState<any[]>([]);

  useEffect(() => {
    const fetchJunctions = async () => {
      try {
        const res = await fetch("/api/traffic/junctions");
        if (res.ok) {
          const data = await res.json();
          setJunctions(data.data || []);
          if (data.data && data.data.length > 0) {
            setSelectedJunction(data.data[0].junctionId);
          }
        }
      } catch (error) {
        console.error("Failed to fetch junctions:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchJunctions();
  }, []);

  // Real-time phase updates
  useEffect(() => {
    if (!selectedJunction) return;

    const interval = setInterval(async () => {
      try {
        const res = await fetch(`/api/traffic/junctions/${selectedJunction}/phase`);
        if (res.ok) {
          const data = await res.json();
          setCurrentPhase(data);
          setPhaseHistory(prev => [data, ...prev].slice(0, 10));
        }
      } catch (err) {
        console.error("Failed to fetch phase:", err);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [selectedJunction]);

  const handleManualControl = async (phase: string) => {
    if (!selectedJunction) return;

    try {
      const res = await fetch(`/api/traffic/junctions/${selectedJunction}/phase`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ phase, manual: true }),
      });

      if (res.ok) {
        setManualPhase(phase);
        setIsAutoMode(false);
      }
    } catch (err) {
      console.error("Failed to set manual phase:", err);
    }
  };

  const handleResetToAuto = async () => {
    if (!selectedJunction) return;

    try {
      const res = await fetch(`/api/traffic/junctions/${selectedJunction}/phase`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ auto: true }),
      });

      if (res.ok) {
        setIsAutoMode(true);
        setManualPhase("");
      }
    } catch (err) {
      console.error("Failed to reset to auto:", err);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner text="Loading traffic lights..." />
      </div>
    );
  }

  const currentJunction = junctions.find((j) => j.junctionId === selectedJunction);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-[#f0f4f8]">Traffic Lights Control</h1>
        <p className="text-[#94a3b8] mt-2">Monitor and control traffic light states</p>
      </div>

      {junctions.length === 0 ? (
        <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6 text-center text-[#94a3b8]">
          No junctions are configured yet. Add a junction first to manage live traffic-light phases.
        </div>
      ) : (
        <>
          {/* Junction Selector */}
          <div className="flex gap-2 flex-wrap">
            {junctions.map((junction) => (
              <button
                key={junction.junctionId}
                onClick={() => setSelectedJunction(junction.junctionId)}
                className={`px-4 py-2 rounded-lg font-semibold transition-all ${
                  selectedJunction === junction.junctionId
                    ? "bg-[#0ea5e9] text-white"
                    : "bg-[#1a3a5c] text-[#94a3b8] hover:bg-[#1e3a5c]"
                }`}
              >
                {junction.name}
              </button>
            ))}
          </div>

          {currentJunction && (
            <>
              {/* Control Panel */}
              <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-[#f0f4f8] font-bold">Control Panel</h3>
                  <div className="flex items-center gap-2">
                    <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                      isAutoMode ? "bg-green-600 text-white" : "bg-yellow-600 text-white"
                    }`}>
                      {isAutoMode ? "AUTO" : "MANUAL"}
                    </span>
                  </div>
                </div>

                <div className="flex gap-4 flex-wrap">
                  <button
                    onClick={handleResetToAuto}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg font-semibold transition-all ${
                      isAutoMode
                        ? "bg-[#0ea5e9] text-white"
                        : "bg-[#1a3a5c] text-[#94a3b8] hover:bg-[#1e3a5c]"
                    }`}
                  >
                    <Play className="w-4 h-4" />
                    Auto Mode
                  </button>

                  {!isAutoMode && (
                    <>
                      <button
                        onClick={() => handleManualControl("RED")}
                        className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg font-semibold hover:bg-red-700"
                      >
                        <Pause className="w-4 h-4" />
                        Force Red
                      </button>
                      <button
                        onClick={() => handleManualControl("GREEN")}
                        className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg font-semibold hover:bg-green-700"
                      >
                        <Play className="w-4 h-4" />
                        Force Green
                      </button>
                      <button
                        onClick={() => handleManualControl("YELLOW")}
                        className="flex items-center gap-2 px-4 py-2 bg-yellow-600 text-white rounded-lg font-semibold hover:bg-yellow-700"
                      >
                        <RotateCcw className="w-4 h-4" />
                        Force Yellow
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Current Phase Display */}
              {currentPhase && (
                <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
                  <h3 className="text-[#f0f4f8] font-bold mb-4">Current Phase</h3>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[#94a3b8]">Phase: <span className="text-[#f0f4f8] font-semibold">{currentPhase.phase}</span></p>
                      <p className="text-[#94a3b8]">Remaining: <span className="text-[#0ea5e9] font-semibold">{currentPhase.remainingTime}s</span></p>
                    </div>
                    <PhaseTimeline
                      phases={currentPhase.phases || []}
                      currentPhaseIndex={typeof currentPhase.phase === 'number' ? currentPhase.phase : 0}
                    />
                  </div>
                </div>
              )}

              {/* Junction Visualizer */}
              <div className="flex justify-center">
                <JunctionVisualizer junction={currentJunction} size="lg" />
              </div>

              {/* Traffic Lights Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-6 justify-items-center">
                {currentJunction.trafficLights &&
                  currentJunction.trafficLights.map((light: any, idx: number) => (
                    <TrafficLightVisualizer
                      key={idx}
                      direction={light.direction}
                      currentPhase={currentPhase?.phase || light.currentPhase}
                      remainingTime={currentPhase?.remainingTime || 30}
                      allowedMovements={light.allowedMovements}
                      size="lg"
                    />
                  ))}
              </div>

              {/* Phase History */}
              {phaseHistory.length > 0 && (
                <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
                  <h3 className="text-[#f0f4f8] font-bold mb-4">Phase History</h3>
                  <div className="space-y-2">
                    {phaseHistory.slice(0, 5).map((phase, idx) => (
                      <div key={idx} className="flex items-center justify-between py-2 border-b border-[#1e3a5f] last:border-b-0">
                        <span className="text-[#94a3b8]">{phase.timestamp || new Date().toLocaleTimeString()}</span>
                        <span className={`px-2 py-1 rounded text-sm font-semibold ${
                          phase.phase === 'GREEN' ? 'bg-green-600' :
                          phase.phase === 'YELLOW' ? 'bg-yellow-600' : 'bg-red-600'
                        } text-white`}>
                          {phase.phase}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
