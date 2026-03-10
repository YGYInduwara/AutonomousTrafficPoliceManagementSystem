"use client";

interface HeatMapProps {
  data: { day: string; hour: number; count: number }[];
  title?: string;
  onCellClick?: (day: string, hour: number) => void;
  className?: string;
}

function getHeatColor(count: number, max: number): string {
  const percent = count / max;
  if (percent < 0.2) return "#0f172a"; // very dark blue
  if (percent < 0.4) return "#001f3f"; // dark blue
  if (percent < 0.6) return "#22c55e"; // green
  if (percent < 0.8) return "#eab308"; // yellow
  return "#ef4444"; // red
}

export function HeatMap({
  data,
  title = "Traffic Pattern (7 Days × 24 Hours)",
  onCellClick,
  className = ""
}: HeatMapProps) {
  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const hours = Array.from({ length: 24 }, (_, i) => i);

  // Find max count for scaling
  const maxCount = Math.max(...data.map((d) => d.count), 1);

  // Create a map for quick lookup
  const dataMap = new Map(data.map((d) => [`${d.day}-${d.hour}`, d.count]));

  return (
    <div className={`bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6 overflow-x-auto ${className}`}>
      <h3 className="text-[#f0f4f8] font-bold mb-4">{title}</h3>

      <div className="min-w-full">
        {/* Header (hours) */}
        <div className="flex gap-0.5 mb-0.5">
          <div className="w-24 flex-shrink-0" />{" "}
          {/* Empty space for day labels */}
          {hours.map((hour) => (
            <div key={hour} className="flex-1 text-center text-[#94a3b8] text-xs py-1">
              {hour}h
            </div>
          ))}
        </div>

        {/* Rows (days) */}
        {days.map((day) => (
          <div key={day} className="flex gap-0.5 mb-0.5">
            <div className="w-24 flex-shrink-0 text-[#94a3b8] text-xs py-1 pr-2 flex items-center">
              {day.slice(0, 3)}
            </div>
            {hours.map((hour) => {
              const count = dataMap.get(`${day}-${hour}`) || 0;
              const color = getHeatColor(count, maxCount);

              return (
                <div
                  key={hour}
                  onClick={() => onCellClick?.(day, hour)}
                  className="flex-1 h-8 rounded cursor-pointer hover:ring-2 hover:ring-[#0ea5e9] transition-all group relative"
                  style={{ backgroundColor: color }}
                  title={`${day} ${hour}:00 - ${count} vehicles`}
                >
                  <div className="hidden group-hover:block absolute bottom-full left-1/2 -translate-x-1/2 bg-[#1a3a5c] text-[#94a3b8] text-xs px-2 py-1 rounded whitespace-nowrap mb-1 z-10 border border-[#1e3a5f]">
                    {count} vehicles
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      {/* Legend */}
      <div className="mt-6 flex items-center justify-center gap-4 text-xs">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded" style={{ backgroundColor: "#0f172a" }} />
          <span className="text-[#94a3b8]">Low</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded" style={{ backgroundColor: "#22c55e" }} />
          <span className="text-[#94a3b8]">Medium</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded" style={{ backgroundColor: "#eab308" }} />
          <span className="text-[#94a3b8]">High</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 rounded" style={{ backgroundColor: "#ef4444" }} />
          <span className="text-[#94a3b8]">Critical</span>
        </div>
      </div>
    </div>
  );
}
