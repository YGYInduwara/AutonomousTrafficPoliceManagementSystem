import { VehicleCounts } from "../types/traffic";

export function getTrafficDensityColor(count: number): string {
  if (count <= 15) return "#22c55e"; // green
  if (count <= 35) return "#eab308"; // yellow
  return "#ef4444"; // red
}

export function getTrafficDensityLevel(count: number): "low" | "moderate" | "high" {
  if (count <= 15) return "low";
  if (count <= 35) return "moderate";
  return "high";
}

export function getSeverityColor(severity: string): string {
  switch (severity) {
    case "LOW":
      return "#22c55e";
    case "MEDIUM":
      return "#eab308";
    case "HIGH":
      return "#f97316";
    case "CRITICAL":
      return "#ef4444";
    default:
      return "#6b7280";
  }
}

export function getPhaseColor(phase: string): string {
  switch (phase) {
    case "RED":
      return "#ef4444";
    case "YELLOW":
      return "#eab308";
    case "GREEN":
      return "#22c55e";
    default:
      return "#6b7280";
  }
}

export function formatRelativeTime(date: Date | string): string {
  const now = new Date();
  const then = new Date(date);
  const diffMs = now.getTime() - then.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);
  const diffDay = Math.floor(diffHr / 24);

  if (diffSec < 60) return `${diffSec}s ago`;
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${diffDay}d ago`;
}

export function getIntervalStart(date: Date): Date {
  const d = new Date(date);
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() < 30 ? 0 : 30);
  return d;
}

export function getDayOfWeek(date: Date): string {
  return ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][
    date.getDay()
  ];
}

export function getWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
}

export function generateId(prefix: string = "ID"): string {
  return `${prefix}${Date.now().toString(36).toUpperCase()}`;
}

export function totalVehicleCount(counts: VehicleCounts): number {
  return Object.values(counts).reduce((sum, val) => sum + val, 0);
}
