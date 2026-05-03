"use client";

import { TrafficLightColor, Direction, Movement } from "../types/traffic";
import { useMemo } from "react";

interface TrafficLightVisualizerProps {
  direction: Direction;
  currentPhase: TrafficLightColor;
  remainingTime: number;
  allowedMovements: Movement[];
  size?: "sm" | "md" | "lg";
  isActive?: boolean;
}

export function TrafficLightVisualizer({
  direction,
  currentPhase,
  remainingTime,
  allowedMovements,
  size = "md",
  isActive = true,
}: TrafficLightVisualizerProps) {
  const sizeClasses = useMemo(() => {
    switch (size) {
      case "sm":
        return { container: "w-16 h-24", light: "w-3 h-3" };
      case "md":
        return { container: "w-24 h-36", light: "w-5 h-5" };
      case "lg":
        return { container: "w-32 h-48", light: "w-7 h-7" };
    }
  }, [size]);

  const getLightColor = (light: "red" | "yellow" | "green") => {
    const colors = {
      red: { active: "#ef4444", glow: "0 0 20px #ef4444, 0 0 40px #ef4444", inactive: "#3a1a1a" },
      yellow: { active: "#eab308", glow: "0 0 20px #eab308, 0 0 40px #eab308", inactive: "#3a3a1a" },
      green: { active: "#22c55e", glow: "0 0 20px #22c55e, 0 0 40px #22c55e", inactive: "#1a3a1a" },
    };

    if (!isActive) {
      return {
        color: colors[light].inactive,
        boxShadow: "none"
      };
    }

    const isActive_ = currentPhase === light.toUpperCase();
    return {
      color: isActive_ ? colors[light].active : "#6b7280",
      boxShadow: isActive_ ? colors[light].glow : "none",
    };
  };

  return (
    <div className="flex flex-col items-center gap-2">
      {/* Housing */}
      <div
        className={`flex flex-col gap-2 p-3 rounded-lg bg-[#1a1a2e] border border-[#1e3a5f] ${sizeClasses.container}`}
      >
        {/* Red Light */}
        <div
          className={`rounded-full ${sizeClasses.light} transition-all duration-500`}
          style={{
            backgroundColor: getLightColor("red").color,
            boxShadow: getLightColor("red").boxShadow,
          }}
        />
        {/* Yellow Light */}
        <div
          className={`rounded-full ${sizeClasses.light} transition-all duration-500`}
          style={{
            backgroundColor: getLightColor("yellow").color,
            boxShadow: getLightColor("yellow").boxShadow,
          }}
        />
        {/* Green Light */}
        <div
          className={`rounded-full ${sizeClasses.light} transition-all duration-500`}
          style={{
            backgroundColor: getLightColor("green").color,
            boxShadow: getLightColor("green").boxShadow,
          }}
        />
      </div>

      {/* Timer */}
      {isActive && currentPhase === "GREEN" && (
        <p className="text-[#f0f4f8] font-bold font-mono text-lg">
          {String(Math.max(0, remainingTime)).padStart(2, "0")}s
        </p>
      )}

      {/* Movements */}
      <div className="flex gap-1 text-sm">
        <span className={allowedMovements.includes("LEFT") ? "text-white" : "text-[#6b7280]"}>
          ←
        </span>
        <span className={allowedMovements.includes("STRAIGHT") ? "text-white" : "text-[#6b7280]"}>
          ↑
        </span>
        <span className={allowedMovements.includes("RIGHT") ? "text-white" : "text-[#6b7280]"}>
          →
        </span>
      </div>

      {/* Direction Label */}
      <p className="text-[#94a3b8] text-sm font-medium">{direction}</p>
    </div>
  );
}
