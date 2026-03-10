"use client";

interface DirectionIndicatorProps {
  counts?: { NORTH: number; SOUTH: number; EAST: number; WEST: number };
  activeDirections?: string[];
  size?: "sm" | "md" | "lg";
  className?: string;
}

function getTrafficColor(count: number): string {
  if (count <= 15) return "#22c55e"; // green
  if (count <= 35) return "#eab308"; // yellow
  return "#ef4444"; // red
}

export function DirectionIndicator({
  counts = { NORTH: 0, SOUTH: 0, EAST: 0, WEST: 0 },
  activeDirections = [],
  size = "md",
  className = ""
}: DirectionIndicatorProps) {
  const sizeDimensions = {
    sm: { outer: 80, inner: 60, fontSize: "12px" },
    md: { outer: 120, inner: 90, fontSize: "14px" },
    lg: { outer: 160, inner: 120, fontSize: "16px" },
  };

  const dims = sizeDimensions[size];
  const centerX = dims.outer / 2;
  const centerY = dims.outer / 2;
  const innerRadius = dims.inner / 2;

  const directions = [
    { name: "NORTH", angle: -90, label: "N" },
    { name: "EAST", angle: 0, label: "E" },
    { name: "SOUTH", angle: 90, label: "S" },
    { name: "WEST", angle: 180, label: "W" },
  ];

  return (
    <svg
      width={dims.outer}
      height={dims.outer}
      viewBox={`0 0 ${dims.outer} ${dims.outer}`}
      className={`mx-auto ${className}`}
    >
      {/* Background circle */}
      <circle cx={centerX} cy={centerY} r={innerRadius} fill="#0f2847" stroke="#1e3a5f" strokeWidth="2" />

      {/* Direction indicators */}
      {directions.map((dir) => {
        const isActive = activeDirections.includes(dir.name);
        const count = counts[dir.name as keyof typeof counts];
        const angleRad = (dir.angle * Math.PI) / 180;
        const radius = innerRadius * 0.75;
        const x = centerX + radius * Math.cos(angleRad);
        const y = centerY + radius * Math.sin(angleRad);

        return (
          <g key={dir.name}>
            {/* Direction circle */}
            <circle
              cx={x}
              cy={y}
              r={innerRadius * 0.2}
              fill={getTrafficColor(count)}
              opacity={isActive ? 1 : 0.5}
              stroke={isActive ? "#fff" : "none"}
              strokeWidth="2"
            />
            {/* Label */}
            <text
              x={x}
              y={y}
              textAnchor="middle"
              dy="0.3em"
              fill="#fff"
              fontSize={dims.fontSize}
              fontWeight="bold"
            >
              {dir.label}
            </text>
            {/* Count */}
            <text
              x={x}
              y={y + 16}
              textAnchor="middle"
              dy="0.3em"
              fill="#94a3b8"
              fontSize="10px"
            >
              {count}
            </text>
          </g>
        );
      })}

      {/* Center arrow for active direction */}
      {activeDirections.length > 0 && (
        <text x={centerX} y={centerY} textAnchor="middle" dy="0.3em" fill="#0ea5e9" fontSize="24px">
          ↑
        </text>
      )}
    </svg>
  );
}
