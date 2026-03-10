"use client";

import { IJunction, Direction } from "../types/traffic";
import { getTrafficDensityColor } from "../lib/trafficUtils";

interface JunctionVisualizerProps {
  junction: IJunction;
  vehicleCounts?: Record<Direction, number>;
  size?: "sm" | "md" | "lg";
  onDirectionClick?: (dir: Direction) => void;
  animated?: boolean;
}

export function JunctionVisualizer({
  junction,
  vehicleCounts,
  size = "md",
  onDirectionClick,
  animated = false,
}: JunctionVisualizerProps) {
  const sizeMap = { sm: 200, md: 400, lg: 600 };
  const containerSize = sizeMap[size];

  const getVehicleCountColor = (count: number) => {
    if (count < 16) return "rgba(34, 197, 94, 0.3)"; // green
    if (count < 36) return "rgba(234, 179, 8, 0.3)"; // yellow
    return "rgba(239, 68, 68, 0.3)"; // red
  };

  const roadSize = containerSize * 0.3;
  const centerSize = containerSize * 0.2;
  const halfSize = containerSize / 2;

  return (
    <svg
      width={containerSize}
      height={containerSize}
      viewBox={`0 0 ${containerSize} ${containerSize}`}
      className="bg-black rounded-lg border border-[#1e3a5f]"
    >
      {/* Background */}
      <rect width={containerSize} height={containerSize} fill="#0a1628" />

      {/* Roads */}
      {/* North Road */}
      <rect
        x={halfSize - roadSize / 2}
        y={0}
        width={roadSize}
        height={halfSize}
        fill={getVehicleCountColor(vehicleCounts?.NORTH || 0)}
        style={{ cursor: "pointer" }}
        onClick={() => onDirectionClick?.("NORTH")}
      />

      {/* South Road */}
      <rect
        x={halfSize - roadSize / 2}
        y={halfSize}
        width={roadSize}
        height={halfSize}
        fill={getVehicleCountColor(vehicleCounts?.SOUTH || 0)}
        style={{ cursor: "pointer" }}
        onClick={() => onDirectionClick?.("SOUTH")}
      />

      {/* East Road */}
      <rect
        x={halfSize}
        y={halfSize - roadSize / 2}
        width={halfSize}
        height={roadSize}
        fill={getVehicleCountColor(vehicleCounts?.EAST || 0)}
        style={{ cursor: "pointer" }}
        onClick={() => onDirectionClick?.("EAST")}
      />

      {/* West Road */}
      <rect
        x={0}
        y={halfSize - roadSize / 2}
        width={halfSize}
        height={roadSize}
        fill={getVehicleCountColor(vehicleCounts?.WEST || 0)}
        style={{ cursor: "pointer" }}
        onClick={() => onDirectionClick?.("WEST")}
      />

      {/* Center Intersection */}
      <rect
        x={halfSize - centerSize / 2}
        y={halfSize - centerSize / 2}
        width={centerSize}
        height={centerSize}
        fill="#1e1e1e"
        stroke="#0ea5e9"
        strokeWidth="2"
      />

      {/* Direction Labels and Counts */}
      {/* North */}
      <text
        x={halfSize}
        y={containerSize * 0.08}
        textAnchor="middle"
        fill="#94a3b8"
        fontSize={containerSize * 0.04}
        fontWeight="bold"
      >
        ↓ N
      </text>
      {vehicleCounts?.NORTH !== undefined && (
        <text
          x={halfSize}
          y={containerSize * 0.15}
          textAnchor="middle"
          fill={getTrafficDensityColor(vehicleCounts.NORTH)}
          fontSize={containerSize * 0.06}
          fontWeight="bold"
        >
          {vehicleCounts.NORTH}
        </text>
      )}

      {/* South */}
      <text
        x={halfSize}
        y={containerSize * 0.92}
        textAnchor="middle"
        fill="#94a3b8"
        fontSize={containerSize * 0.04}
        fontWeight="bold"
      >
        ↑ S
      </text>
      {vehicleCounts?.SOUTH !== undefined && (
        <text
          x={halfSize}
          y={containerSize * 0.85}
          textAnchor="middle"
          fill={getTrafficDensityColor(vehicleCounts.SOUTH)}
          fontSize={containerSize * 0.06}
          fontWeight="bold"
        >
          {vehicleCounts.SOUTH}
        </text>
      )}

      {/* East */}
      <text
        x={containerSize * 0.92}
        y={halfSize - containerSize * 0.05}
        textAnchor="middle"
        fill="#94a3b8"
        fontSize={containerSize * 0.04}
        fontWeight="bold"
      >
        ← E
      </text>
      {vehicleCounts?.EAST !== undefined && (
        <text
          x={containerSize * 0.85}
          y={halfSize + containerSize * 0.05}
          textAnchor="middle"
          fill={getTrafficDensityColor(vehicleCounts.EAST)}
          fontSize={containerSize * 0.06}
          fontWeight="bold"
        >
          {vehicleCounts.EAST}
        </text>
      )}

      {/* West */}
      <text
        x={containerSize * 0.08}
        y={halfSize - containerSize * 0.05}
        textAnchor="middle"
        fill="#94a3b8"
        fontSize={containerSize * 0.04}
        fontWeight="bold"
      >
        W →
      </text>
      {vehicleCounts?.WEST !== undefined && (
        <text
          x={containerSize * 0.15}
          y={halfSize + containerSize * 0.05}
          textAnchor="middle"
          fill={getTrafficDensityColor(vehicleCounts.WEST)}
          fontSize={containerSize * 0.06}
          fontWeight="bold"
        >
          {vehicleCounts.WEST}
        </text>
      )}
    </svg>
  );
}
