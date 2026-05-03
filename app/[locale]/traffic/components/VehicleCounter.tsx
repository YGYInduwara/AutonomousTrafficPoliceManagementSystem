"use client";

import { VehicleCounts, Direction } from "../types/traffic";

interface VehicleCounterProps {
  counts: VehicleCounts & { total: number };
  direction?: Direction;
  animated?: boolean;
}

export function VehicleCounter({ counts, direction, animated = false }: VehicleCounterProps) {
  const vehicleIcons = {
    car: "🚗",
    bus: "🚌",
    truck: "🚛",
    motorcycle: "🏍️",
    bicycle: "🚲",
    van: "🚐",
    threeWheeler: "🛺",
    other: "📦",
  };

  const vehicleLabels = {
    car: "Car",
    bus: "Bus",
    truck: "Truck",
    motorcycle: "Motorcycle",
    bicycle: "Bicycle",
    van: "Van",
    threeWheeler: "3W",
    other: "Other",
  };

  return (
    <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
      {direction && (
        <div className="mb-4 inline-block px-3 py-1 bg-[#0ea5e9]/20 text-[#0ea5e9] text-xs font-bold rounded">
          {direction}
        </div>
      )}

      <div className="mb-6">
        <p className="text-[#94a3b8] text-sm mb-1">Total Count</p>
        <p className="text-[#f0f4f8] text-4xl font-bold">{counts.total}</p>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {(
          [
            "car",
            "bus",
            "truck",
            "motorcycle",
            "bicycle",
            "van",
            "threeWheeler",
            "other",
          ] as const
        ).map((type) => (
          <div
            key={type}
            className="bg-[#1a3a5c] rounded-lg p-3 text-center border border-[#1e3a5f] hover:border-[#0ea5e9]/50 transition-all"
          >
            <p className="text-2xl mb-1">{vehicleIcons[type]}</p>
            <p className="text-[#f0f4f8] font-bold text-lg">{counts[type as keyof typeof counts]}</p>
            <p className="text-[#94a3b8] text-xs">{vehicleLabels[type]}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
