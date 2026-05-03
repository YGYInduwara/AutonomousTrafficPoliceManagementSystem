"use client";

import { useState, useMemo } from "react";
import { ChevronDown, TrendingUp, TrendingDown, Minus, Eye, Filter, BarChart3 } from "lucide-react";

interface AdvancedODMatrixProps {
  matrix: number[][];
  labels: string[];
  names: string[];
  title?: string;
}

interface CorridorStats {
  from: string;
  to: string;
  flow: number;
  percentage: number;
  rank: number;
  trend?: "increasing" | "decreasing" | "stable";
}

export function AdvancedODMatrix({ matrix, labels, names, title }: AdvancedODMatrixProps) {
  const [hoveredCell, setHoveredCell] = useState<{ row: number; col: number } | null>(null);
  const [hoveredRow, setHoveredRow] = useState<number | null>(null);
  const [hoveredCol, setHoveredCol] = useState<number | null>(null);
  const [sortBy, setSortBy] = useState<"flow" | "name">("flow");
  const [filterMinFlow, setFilterMinFlow] = useState(0);
  const [showStats, setShowStats] = useState(true);

  // ─── Calculate Statistics ───
  const stats = useMemo(() => {
    const flat = matrix.flat().filter(v => v > 0);
    const total = flat.reduce((a, b) => a + b, 0);
    const avg = flat.length > 0 ? total / flat.length : 0;
    const max = Math.max(...flat, 1);
    const min = flat.length > 0 ? Math.min(...flat) : 0;

    // Get top corridors
    const corridors: CorridorStats[] = [];
    matrix.forEach((row, ri) => {
      row.forEach((val, ci) => {
        if (val > 0) {
          corridors.push({
            from: names[ri],
            to: names[ci],
            flow: val,
            percentage: (val / total) * 100,
            rank: 0,
            trend: undefined,
          });
        }
      });
    });

    corridors.sort((a, b) => b.flow - a.flow);
    corridors.forEach((c, i) => (c.rank = i + 1));

    return { total, avg, max, min, corridors: corridors.slice(0, 10), totalJunctions: names.length, nonZeroCells: corridors.length };
  }, [matrix, names]);

  // ─── Get Heatmap Color ───
  const getHeatColor = (val: number, isActive: boolean = false) => {
    if (val === 0) return "bg-[#0a1628]";
    const ratio = val / stats.max;
    let color = "";
    if (ratio > 0.8) color = "bg-red-500";
    else if (ratio > 0.6) color = "bg-orange-500";
    else if (ratio > 0.4) color = "bg-yellow-500";
    else if (ratio > 0.2) color = "bg-green-500";
    else color = "bg-cyan-500";
    return `${color}/${isActive ? "90" : "60"}`;
  };

  // ─── Get Text Color for contrast ───
  const getTextColor = (val: number) => {
    if (val === 0) return "text-[#1e3a5f]";
    const ratio = val / stats.max;
    if (ratio > 0.4) return "text-white font-bold";
    return "text-white font-bold";
  };

  return (
    <div className="p-4 space-y-6 bg-gradient-to-b from-[#0f2847] to-[#0a1628] rounded-xl">
      {/* Header with Controls */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h3 className="text-[#f0f4f8] font-bold flex items-center gap-2 text-lg">
            <BarChart3 className="w-5 h-5 text-[#0ea5e9]" />
            {title || "Advanced OD Matrix"}
          </h3>
          <p className="text-[#94a3b8] text-xs mt-1">
            {stats.totalJunctions} junctions • {stats.nonZeroCells} active corridors • {stats.total.toFixed(0)} total PCU
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowStats(!showStats)}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
              showStats ? "bg-[#0ea5e9]/20 text-[#0ea5e9] border border-[#0ea5e9]/30" : "bg-[#1a3a5c] text-[#94a3b8] border border-[#1e3a5f]"
            }`}
          >
            <Eye className="w-3 h-3" /> Stats
          </button>
          <select
            value={sortBy}
            onChange={e => setSortBy(e.target.value as "flow" | "name")}
            className="px-3 py-1.5 bg-[#1a3a5c] border border-[#1e3a5f] text-[#94a3b8] text-xs rounded-lg focus:outline-none focus:border-[#0ea5e9]"
          >
            <option value="flow">Sort: Flow</option>
            <option value="name">Sort: Name</option>
          </select>
        </div>
      </div>

      {/* Statistics Panel */}
      {showStats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatBox label="Total Flow" value={stats.total.toFixed(0)} unit="PCU" color="#0ea5e9" />
          <StatBox label="Peak Flow" value={stats.max.toFixed(0)} unit="PCU" color="#ef4444" />
          <StatBox label="Avg Flow" value={stats.avg.toFixed(0)} unit="PCU" color="#eab308" />
          <StatBox label="Min Flow" value={stats.min.toFixed(0)} unit="PCU" color="#22c55e" />
        </div>
      )}

      {/* Main Matrix Grid */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className="p-2 text-[#94a3b8] text-xs text-left sticky left-0 bg-[#0f2847] z-20 border-b border-[#1e3a5f]">
                From/To
              </th>
              {names.map((name, i) => (
                <th
                  key={i}
                  className={`p-2 text-[#0ea5e9] text-[10px] font-bold text-center whitespace-nowrap sticky top-0 bg-[#0f2847] z-10 border-b border-[#1e3a5f] transition-colors ${
                    hoveredCol === i ? "bg-[#0ea5e9]/10" : ""
                  }`}
                  style={{ writingMode: "vertical-lr", transform: "rotate(180deg)", minWidth: 45 }}
                  onMouseEnter={() => setHoveredCol(i)}
                  onMouseLeave={() => setHoveredCol(null)}
                >
                  {name.length > 12 ? name.substring(0, 10) + "…" : name}
                </th>
              ))}
              <th className="p-2 text-[#94a3b8] text-xs font-semibold sticky right-0 bg-[#0f2847] z-20 border-b border-[#1e3a5f]">
                Row Total
              </th>
            </tr>
          </thead>
          <tbody>
            {matrix.map((row, ri) => {
              const rowSum = row.reduce((a, b) => a + b, 0);
              return (
                <tr
                  key={ri}
                  className={`transition-colors ${hoveredRow === ri ? "bg-[#1a3a5c]/30" : ""}`}
                  onMouseEnter={() => setHoveredRow(ri)}
                  onMouseLeave={() => setHoveredRow(null)}
                >
                  <td className="p-2 text-[#f0f4f8] text-xs font-semibold whitespace-nowrap sticky left-0 bg-[#0f2847] z-10 border-b border-[#1e3a5f]">
                    {names[ri]?.length > 15 ? names[ri].substring(0, 13) + "…" : names[ri]}
                  </td>
                  {row.map((val, ci) => {
                    const isHighlight = hoveredRow === ri || hoveredCol === ci || (hoveredCell?.row === ri && hoveredCell?.col === ci);
                    const isZero = val === 0;

                    return (
                      <td key={ci} className="p-0 border-b border-[#1e3a5f]">
                        <div
                          className={`w-full h-10 flex items-center justify-center text-[9px] transition-all cursor-help ${
                            getHeatColor(val, isHighlight)
                          } ${getTextColor(val)} ${ri === ci ? "ring-2 ring-inset ring-[#0ea5e9]/50" : ""}`}
                          title={isZero ? `${names[ri]} → ${names[ci]}: No flow` : `${names[ri]} → ${names[ci]}: ${val.toFixed(1)} PCU (${((val / stats.total) * 100).toFixed(1)}%)`}
                          onMouseEnter={() => setHoveredCell({ row: ri, col: ci })}
                          onMouseLeave={() => setHoveredCell(null)}
                        >
                          {isZero ? "N/A" : val.toFixed(1)}
                        </div>
                      </td>
                    );
                  })}
                  <td className="p-2 text-[#f0f4f8] text-xs font-bold whitespace-nowrap sticky right-0 bg-[#0f2847] z-10 border-b border-[#1e3a5f]">
                    {rowSum > 0 ? rowSum.toFixed(0) : "—"}
                  </td>
                </tr>
              );
            })}
            {/* Column Totals Row */}
            <tr className="bg-[#1a3a5c]/50 font-bold">
              <td className="p-2 text-[#94a3b8] text-xs sticky left-0 bg-[#1a3a5c]/50 z-10">Col Total</td>
              {names.map((_, ci) => {
                const colSum = matrix.reduce((s, r) => s + (r[ci] || 0), 0);
                return (
                  <td key={ci} className="p-2 text-center text-[#0ea5e9] text-xs">
                    {colSum > 0 ? colSum.toFixed(0) : "—"}
                  </td>
                );
              })}
              <td className="p-2 text-[#0ea5e9] text-xs sticky right-0 bg-[#1a3a5c]/50 z-10">
                {stats.total.toFixed(0)}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* Legend & Color Scale */}
      <div className="flex items-center gap-3 flex-wrap p-3 bg-[#0a1628] rounded-lg text-xs text-[#94a3b8]">
        <span className="font-semibold">Flow Scale:</span>
        <span className="flex items-center gap-1">
          <span className="w-5 h-3 bg-cyan-500/60 rounded" /> Low ({(stats.max * 0.1).toFixed(0)}+)
        </span>
        <span className="flex items-center gap-1">
          <span className="w-5 h-3 bg-green-500/60 rounded" /> Med ({(stats.max * 0.3).toFixed(0)}+)
        </span>
        <span className="flex items-center gap-1">
          <span className="w-5 h-3 bg-yellow-500/60 rounded" /> High ({(stats.max * 0.6).toFixed(0)}+)
        </span>
        <span className="flex items-center gap-1">
          <span className="w-5 h-3 bg-orange-500/60 rounded" /> V.High ({(stats.max * 0.8).toFixed(0)}+)
        </span>
        <span className="flex items-center gap-1">
          <span className="w-5 h-3 bg-red-500/60 rounded" /> Critical (Peak)
        </span>
      </div>

      {/* Top Corridors */}
      {stats.corridors.length > 0 && (
        <div className="border-t border-[#1e3a5f] pt-4">
          <h4 className="text-[#f0f4f8] font-bold text-sm mb-3 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#0ea5e9]" /> Top Corridors by Flow
          </h4>
          <div className="space-y-2">
            {stats.corridors.slice(0, 5).map((corridor, i) => (
              <div key={i} className="flex items-center justify-between p-2 bg-[#0a1628] rounded-lg">
                <div className="flex items-center gap-2 flex-1 min-w-0">
                  <span className="text-[#0ea5e9] font-bold text-xs">{i + 1}</span>
                  <div className="flex-1 min-w-0">
                    <div className="text-[#f0f4f8] text-xs font-semibold truncate">
                      {corridor.from} → {corridor.to}
                    </div>
                    <div className="text-[#64748b] text-[10px]">{corridor.percentage.toFixed(1)}% of total</div>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[#0ea5e9] font-bold text-xs">{corridor.flow.toFixed(0)} PCU</div>
                  <div className="w-16 h-1.5 bg-[#1e3a5f] rounded-full mt-1 overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-cyan-500 to-blue-500"
                      style={{ width: `${corridor.percentage}%` }}
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Helper: Stat Box ───
function StatBox({ label, value, unit, color }: { label: string; value: string; unit: string; color: string }) {
  return (
    <div className="bg-[#0a1628] border border-[#1e3a5f] rounded-lg p-3 text-center">
      <div className="text-[10px] text-[#94a3b8] mb-1">{label}</div>
      <div className="text-lg font-bold text-[#f0f4f8]" style={{ color }}>
        {value}
      </div>
      <div className="text-[9px] text-[#64748b]">{unit}</div>
    </div>
  );
}
