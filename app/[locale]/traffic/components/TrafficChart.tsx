"use client";

import { ReactNode } from "react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  AreaChart,
  Area,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

interface TrafficChartProps {
  data: any[];
  type: "line" | "bar" | "area" | "pie";
  title: string;
  xKey: string;
  yKeys?: { key: string; color: string; name: string }[];
  height?: number;
}

export function TrafficChart({
  data,
  type,
  title,
  xKey,
  yKeys = [],
  height = 300,
}: TrafficChartProps) {
  if (!data || data.length === 0) {
    return (
      <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
        <h3 className="text-[#f0f4f8] font-bold mb-4">{title}</h3>
        <div className="h-64 flex items-center justify-center text-[#94a3b8]">
          No data available
        </div>
      </div>
    );
  }

  const chartConfig = {
    margin: { top: 5, right: 30, left: 0, bottom: 5 },
  };

  return (
    <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
      <h3 className="text-[#f0f4f8] font-bold mb-4">{title}</h3>
      <ResponsiveContainer width="100%" height={height}>
        {type === "line" && (
          <LineChart data={data} {...chartConfig}>
            <CartesianGrid stroke="#1e3a5f" />
            <XAxis dataKey={xKey} stroke="#94a3b8"/>
            <YAxis stroke="#94a3b8" />
            <Tooltip
              contentStyle={{
                backgroundColor: "#0f2847",
                border: "1px solid #1e3a5f",
                borderRadius: "8px",
              }}
              labelStyle={{ color: "#f0f4f8" }}
            />
            <Legend />
            {yKeys.map((yk) => (
              <Line
                key={yk.key}
                type="monotone"
                dataKey={yk.key}
                stroke={yk.color}
                isAnimationActive
                name={yk.name}
              />
            ))}
          </LineChart>
        )}

        {type === "bar" && (
          <BarChart data={data} {...chartConfig}>
            <CartesianGrid stroke="#1e3a5f" />
            <XAxis dataKey={xKey} stroke="#94a3b8" />
            <YAxis stroke="#94a3b8" />
            <Tooltip
              contentStyle={{
                backgroundColor: "#0f2847",
                border: "1px solid #1e3a5f",
                borderRadius: "8px",
              }}
              labelStyle={{ color: "#f0f4f8" }}
            />
            <Legend />
            {yKeys.map((yk) => (
              <Bar key={yk.key} dataKey={yk.key} fill={yk.color} name={yk.name} />
            ))}
          </BarChart>
        )}

        {type === "area" && (
          <AreaChart data={data} {...chartConfig}>
            <CartesianGrid stroke="#1e3a5f" />
            <XAxis dataKey={xKey} stroke="#94a3b8" />
            <YAxis stroke="#94a3b8" />
            <Tooltip
              contentStyle={{
                backgroundColor: "#0f2847",
                border: "1px solid #1e3a5f",
                borderRadius: "8px",
              }}
              labelStyle={{ color: "#f0f4f8" }}
            />
            <Legend />
            {yKeys.map((yk) => (
              <Area
                key={yk.key}
                type="monotone"
                dataKey={yk.key}
                fill={yk.color}
                stroke={yk.color}
                fillOpacity={0.3}
                name={yk.name}
              />
            ))}
          </AreaChart>
        )}

        {type === "pie" && (
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              outerRadius={100}
              label
            >
              {data.map((entry, index) => (
                <Cell
                  key={`cell-${index}`}
                  fill={yKeys[index]?.color || `hsl(${(index * 360) / data.length}, 70%, 50%)`}
                />
              ))}
            </Pie>
            <Tooltip
              contentStyle={{
                backgroundColor: "#0f2847",
                border: "1px solid #1e3a5f",
                borderRadius: "8px",
              }}
              labelStyle={{ color: "#f0f4f8" }}
            />
          </PieChart>
        )}
      </ResponsiveContainer>
    </div>
  );
}
