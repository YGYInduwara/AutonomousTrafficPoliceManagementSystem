"use client";

import { PieChart, Pie, Cell, Legend, Tooltip, ResponsiveContainer } from "recharts";

interface VehicleTypeBreakdownProps {
  counts: {
    car: number;
    bus: number;
    truck: number;
    motorcycle: number;
    bicycle: number;
    van: number;
    threeWheeler: number;
    other: number;
  };
  title?: string;
  className?: string;
}

const COLORS = {
  car: "#22c55e",
  bus: "#3b82f6",
  truck: "#f97316",
  motorcycle: "#eab308",
  bicycle: "#06b6d4",
  van: "#a855f7",
  threeWheeler: "#ec4899",
  other: "#6b7280",
};

const VEHICLE_ICONS = {
  car: "🚗",
  bus: "🚌",
  truck: "🚛",
  motorcycle: "🏍️",
  bicycle: "🚲",
  van: "🚐",
  threeWheeler: "🛺",
  other: "🚙",
};

export function VehicleTypeBreakdown({
  counts,
  title = "Vehicle Types",
  className = ""
}: VehicleTypeBreakdownProps) {
  const data = Object.entries(counts)
    .filter(([, value]) => value > 0)
    .map(([key, value]) => ({
      name: key,
      value,
      icon: VEHICLE_ICONS[key as keyof typeof VEHICLE_ICONS],
    }));

  const total = Object.values(counts).reduce((a, b) => a + b, 0);

  return (
    <div className={`bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6 ${className}`}>
      <h3 className="text-[#f0f4f8] font-bold mb-4">{title}</h3>

      <ResponsiveContainer width="100%" height={300}>
        <PieChart>
          <Pie
            data={data}
            cx="50%"
            cy="50%"
            innerRadius={60}
            outerRadius={100}
            paddingAngle={2}
            dataKey="value"
          >
            {data.map((entry) => (
              <Cell
                key={`cell-${entry.name}`}
                fill={COLORS[entry.name as keyof typeof COLORS]}
              />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: "#0f2847",
              border: "1px solid #1e3a5f",
              borderRadius: "8px",
            }}
            formatter={(value) => [(value as number).toLocaleString(), "Count"]}
          />
        </PieChart>
      </ResponsiveContainer>

      {/* Legend with counts and percentages */}
      <div className="mt-6 grid grid-cols-2 gap-2">
        {data.map((item) => (
          <div key={item.name} className="flex items-center gap-2 p-2 bg-[#1a3a5c] rounded">
            <div
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: COLORS[item.name as keyof typeof COLORS] }}
            />
            <span className="text-[#94a3b8] text-sm flex-1">
              {item.icon} {item.name}
            </span>
            <span className="text-[#f0f4f8] font-semibold text-sm">
              {item.value} ({((item.value / total) * 100).toFixed(0)}%)
            </span>
          </div>
        ))}
      </div>

      {/* Center text showing total */}
      <div className="mt-4 text-center">
        <p className="text-[#94a3b8] text-sm">Total Vehicles</p>
        <p className="text-[#f0f4f8] text-3xl font-bold">{total}</p>
      </div>
    </div>
  );
}
