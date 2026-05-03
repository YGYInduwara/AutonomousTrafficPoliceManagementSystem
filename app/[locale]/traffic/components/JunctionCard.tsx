"use client";

import Link from "next/link";
import { IJunction } from "../types/traffic";
import {
  GitBranch,
  MapPin,
  Radio,
  Settings2,
  Users,
} from "lucide-react";

interface JunctionCardProps {
  junction: IJunction;
  vehicleCount?: number;
  onClick?: () => void;
}

export function JunctionCard({ junction, vehicleCount, onClick }: JunctionCardProps) {
  const getStatusColor = (status: string) => {
    switch (status) {
      case "ACTIVE":
        return "bg-[#22c55e]/20 text-[#22c55e]";
      case "INACTIVE":
        return "bg-[#6b7280]/20 text-[#6b7280]";
      case "MAINTENANCE":
        return "bg-[#eab308]/20 text-[#eab308]";
      default:
        return "bg-[#94a3b8]/20 text-[#94a3b8]";
    }
  };

  const getModeColor = (mode: string) => {
    switch (mode) {
      case "AUTO":
        return "bg-[#0ea5e9]/20 text-[#0ea5e9]";
      case "MANUAL":
        return "bg-[#f97316]/20 text-[#f97316]";
      case "EMERGENCY":
        return "bg-[#ef4444]/20 text-[#ef4444]";
      case "SIMULATION":
        return "bg-[#8b5cf6]/20 text-[#8b5cf6]";
      default:
        return "bg-[#94a3b8]/20 text-[#94a3b8]";
    }
  };

  return (
    <Link href={`/traffic/junctions/${junction.junctionId}`}>
      <div
        className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6 hover:border-[#0ea5e9]/50 hover:shadow-lg hover:shadow-[#0ea5e9]/20 transition-all cursor-pointer group h-full"
        onClick={onClick}
      >
        {/* Header */}
        <div className="mb-4">
          <h3 className="text-[#f0f4f8] font-bold text-lg mb-2 group-hover:text-[#0ea5e9] transition-colors">
            {junction.name}
          </h3>
          <p className="text-[#94a3b8] text-xs font-mono">{junction.junctionId}</p>
        </div>

        {/* Location */}
        <div className="flex items-start gap-2 mb-4 text-[#94a3b8] text-sm">
          <MapPin className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span className="line-clamp-2">{junction.location.address}</span>
        </div>

        {/* Status & Mode Badges */}
        <div className="flex gap-2 flex-wrap mb-4">
          <span className={`text-xs font-bold px-2 py-1 rounded ${getStatusColor(junction.status)}`}>
            {junction.status}
          </span>
          <span className={`text-xs font-bold px-2 py-1 rounded ${getModeColor(junction.mode)}`}>
            {junction.mode}
          </span>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          {/* Vehicle Count */}
          <div className="bg-[#1a3a5c] rounded p-3 text-center border border-[#1e3a5f]">
            <p className="text-2xl text-[#0ea5e9]">{vehicleCount || 0}</p>
            <p className="text-[#94a3b8] text-xs">Vehicles</p>
          </div>

          {/* Cameras */}
          <div className="bg-[#1a3a5c] rounded p-3 text-center border border-[#1e3a5f]">
            <p className="text-2xl text-[#06b6d4]">{junction.cameras?.length || 0}</p>
            <p className="text-[#94a3b8] text-xs">Cameras</p>
          </div>

          {/* Connected Junctions */}
          <div className="bg-[#1a3a5c] rounded p-3 text-center border border-[#1e3a5f]">
            <p className="text-2xl text-[#8b5cf6]">{junction.connectedJunctions?.length || 0}</p>
            <p className="text-[#94a3b8] text-xs">Connected</p>
          </div>

          {/* Lights */}
          <div className="bg-[#1a3a5c] rounded p-3 text-center border border-[#1e3a5f]">
            <p className="text-2xl text-[#f97316]">{junction.trafficLights?.length || 0}</p>
            <p className="text-[#94a3b8] text-xs">Lights</p>
          </div>
        </div>

        {/* Traffic Light Indicators */}
        <div className="flex gap-2 justify-center">
          {junction.trafficLights &&
            junction.trafficLights.map((light, idx) => {
              const colors = {
                RED: "bg-[#ef4444]",
                YELLOW: "bg-[#eab308]",
                GREEN: "bg-[#22c55e]",
              };
              return (
                <div
                  key={idx}
                  className={`w-3 h-3 rounded-full ${colors[light.currentPhase as keyof typeof colors] || "bg-[#6b7280]"}`}
                />
              );
            })}
        </div>
      </div>
    </Link>
  );
}
