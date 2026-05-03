"use client";

import { ReactNode } from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

interface StatsCardProps {
  title: string;
  value: string | number;
  icon: ReactNode;
  trend?: "UP" | "DOWN" | "STABLE";
  trendValue?: string;
  color?: string;
}

export function StatsCard({
  title,
  value,
  icon,
  trend = "STABLE",
  trendValue,
  color = "#0ea5e9",
}: StatsCardProps) {
  const getTrendIcon = () => {
    switch (trend) {
      case "UP":
        return <TrendingUp className="w-4 h-4 text-[#22c55e]" />;
      case "DOWN":
        return <TrendingDown className="w-4 h-4 text-[#ef4444]" />;
      default:
        return <Minus className="w-4 h-4 text-[#94a3b8]" />;
    }
  };

  const getTrendColor = () => {
    switch (trend) {
      case "UP":
        return "text-[#22c55e]";
      case "DOWN":
        return "text-[#ef4444]";
      default:
        return "text-[#94a3b8]";
    }
  };

  return (
    <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6 hover:border-[#0ea5e9]/50 transition-all hover:scale-[1.02] cursor-default">
      <div className="flex items-start justify-between">
        <div className="flex-1">
          <p className="text-[#94a3b8] text-sm font-medium mb-2">{title}</p>
          <p className="text-[#f0f4f8] text-3xl font-bold">{value}</p>
        </div>
        <div
          className="p-3 rounded-lg flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: `${color}20` }}
        >
          <div style={{ color }}>{icon}</div>
        </div>
      </div>

      {trendValue && (
        <div className="mt-4 flex items-center gap-2">
          {getTrendIcon()}
          <span className={`text-sm font-medium ${getTrendColor()}`}>{trendValue}</span>
        </div>
      )}
    </div>
  );
}
