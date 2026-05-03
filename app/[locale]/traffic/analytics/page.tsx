"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { LoadingSpinner } from "../components/LoadingSpinner";
import {
  Activity, Brain, BarChart3, TrendingUp, TrendingDown, Minus, AlertTriangle,
  CheckCircle, Shield, Gauge, Eye, Clock, Car, Network, Target, Zap,
  ArrowUp, ArrowDown, ArrowLeft, ArrowRight, RefreshCw, Download, Info,
  ChevronDown, ChevronUp, MapPin, Lightbulb, Waves, Timer, Calendar,
  ThermometerSun, PieChart as PieChartIcon, Layers, Search, Bell
} from "lucide-react";

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

interface DirectionDetail {
  current: number;
  historicalAvg: number;
  deviation: number;
}

interface JunctionAnalytics {
  junctionId: string;
  name: string;
  currentPCU: number;
  baseline: number;
  deviation: number;
  anomalyScore: number;
  zScore: number;
  utilization: number;
  capacityPCUph: number;
  hourlyPCU: number;
  directionBalance: number;
  trendSlope: number;
  healthScore: number;
  peakClass: string;
  directions: Record<string, DirectionDetail>;
}

interface Recommendation {
  priority: "CRITICAL" | "WARNING" | "INFO";
  type: string;
  junction: string;
  junctionName: string;
  message: string;
  metric: number;
}

interface ForecastData {
  hourly: { hour: string; dayOfWeek: string; predictedPCU: number }[];
  peakHour: string;
  peakPCU: number;
  avgPCU: number;
}

interface HourlyPattern {
  hour: number;
  avgPCU: number;
  totalPCU: number;
  junctionCount: number;
}

interface DOWPattern {
  day: string;
  avgNetworkPCU: number;
  peakHour: number;
}

interface CongestionData {
  nodeCongestion: Record<string, number>;
  edgeCongestion: Record<string, any>;
  bottlenecks: any[];
  networkAvgCongestion: number;
}

interface AnalyticsResult {
  success: boolean;
  generatedAt: string;
  networkHealth: number;
  networkUtilization: number;
  networkAnomalyScore: number;
  criticalJunctions: string[];
  anomalousJunctions: string[];
  junctionAnalytics: Record<string, JunctionAnalytics>;
  congestion: CongestionData;
  forecasts: Record<string, ForecastData>;
  dowPattern: DOWPattern[];
  hourlyPattern: HourlyPattern[];
  vehicleTypeBreakdown: Record<string, number>;
  recommendations: Recommendation[];
  comparison: {
    currentNetworkPCU: number;
    baselineNetworkPCU: number;
    networkDeviation: number;
  };
}

type AnalyticsTab = "overview" | "junctions" | "patterns" | "forecast" | "decisions" | "network";

const DIRECTIONS = ["NORTH", "SOUTH", "EAST", "WEST"] as const;
const DIR_COLORS: Record<string, string> = { NORTH: "#3b82f6", SOUTH: "#22c55e", EAST: "#f59e0b", WEST: "#ef4444" };
const DIR_ICONS: Record<string, any> = {
  NORTH: <ArrowUp className="w-3.5 h-3.5" />,
  SOUTH: <ArrowDown className="w-3.5 h-3.5" />,
  EAST: <ArrowRight className="w-3.5 h-3.5" />,
  WEST: <ArrowLeft className="w-3.5 h-3.5" />,
};

const VTYPE_COLORS: Record<string, string> = {
  car: "#22c55e", bus: "#3b82f6", truck: "#f97316", motorcycle: "#eab308",
  bicycle: "#06b6d4", van: "#a855f7", threeWheeler: "#ec4899", other: "#6b7280",
};
const VTYPE_ICONS: Record<string, string> = {
  car: "🚗", bus: "🚌", truck: "🚛", motorcycle: "🏍️", bicycle: "🚲", van: "🚐", threeWheeler: "🛺", other: "🚙",
};

// ════════════════════════════════════════════════════════════════════════════
// ERROR BOUNDARY
// ════════════════════════════════════════════════════════════════════════════

class AnalyticsErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, error: "" };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message };
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col items-center justify-center gap-4 p-8" style={{ minHeight: "60vh" }}>
          <AlertTriangle className="w-12 h-12 text-red-400" />
          <p className="text-[#f0f4f8] text-lg font-bold">Something went wrong</p>
          <p className="text-red-400 text-sm max-w-md text-center">{this.state.error}</p>
          <button
            onClick={() => { this.setState({ hasError: false, error: "" }); window.location.reload(); }}
            className="px-4 py-2 bg-[#0ea5e9] text-white rounded-lg text-sm hover:bg-[#0ea5e9]/80"
          >
            Reload Page
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

// ════════════════════════════════════════════════════════════════════════════
// MAIN PAGE
// ════════════════════════════════════════════════════════════════════════════

export default function AnalyticsPage() {
  return (
    <AnalyticsErrorBoundary>
      <AnalyticsPageInner />
    </AnalyticsErrorBoundary>
  );
}

function AnalyticsPageInner() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState<AnalyticsResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AnalyticsTab>("overview");
  const [selectedJunction, setSelectedJunction] = useState<string | null>(null);
  const [daysBack, setDaysBack] = useState(30);
  const [searchQuery, setSearchQuery] = useState("");

  const fetchAnalytics = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true); else setLoading(true);
    setError(null);
    console.log("[ANALYTICS] Fetching analytics data...");
    try {
      const res = await fetch("/api/traffic/analytics-engine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ daysBack }),
      });
      const result = await res.json();
      console.log("[ANALYTICS] Response:", res.status, "success:", result?.success, "keys:", Object.keys(result || {}));
      if (res.ok && result.success) {
        setData(result);
      } else {
        setError(result.error || `Server returned ${res.status}`);
      }
    } catch (err: any) {
      console.error("[ANALYTICS] Fetch failed:", err);
      setError(err?.message || "Failed to connect to analytics engine");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [daysBack]);

  useEffect(() => { fetchAnalytics(); }, [fetchAnalytics]);

  const junctionList = useMemo(() => {
    if (!data?.junctionAnalytics) return [];
    return Object.values(data.junctionAnalytics).filter(
      j => !searchQuery || j.name?.toLowerCase().includes(searchQuery.toLowerCase()) || j.junctionId?.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [data, searchQuery]);

  if (loading) return (
    <div className="flex items-center justify-center" style={{ minHeight: "60vh" }}>
      <LoadingSpinner text="Analyzing traffic network..." />
    </div>
  );

  if (error || !data) return (
    <div className="flex flex-col items-center justify-center gap-4" style={{ minHeight: "60vh" }}>
      <AlertTriangle className="w-12 h-12 text-red-400" />
      <p className="text-[#94a3b8] text-lg">Failed to load analytics</p>
      {error && <p className="text-red-400 text-sm max-w-md text-center">{error}</p>}
      <button onClick={() => fetchAnalytics()} className="px-4 py-2 bg-[#0ea5e9] text-white rounded-lg text-sm hover:bg-[#0ea5e9]/80">
        Try Again
      </button>
    </div>
  );

  const networkHealth = data.networkHealth ?? 0;
  const networkUtil = data.networkUtilization ?? 0;
  const congestion = data.congestion || { networkAvgCongestion: 0, bottlenecks: [], nodeCongestion: {}, edgeCongestion: {} };
  const comparison = data.comparison || { currentNetworkPCU: 0, baselineNetworkPCU: 0, networkDeviation: 0 };
  const recommendations = data.recommendations || [];
  const junctionAnalytics = data.junctionAnalytics || {};
  const forecasts = data.forecasts || {};
  const hourlyPattern = data.hourlyPattern || [];
  const dowPattern = data.dowPattern || [];
  const vehicleTypeBreakdown = data.vehicleTypeBreakdown || {};

  const healthColor = getHealthColor(networkHealth);
  const utilColor = getUtilColor(networkUtil);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#f0f4f8] flex items-center gap-3">
            <Brain className="w-8 h-8 text-[#0ea5e9]" />
            AI Traffic Analytics
          </h1>
          <p className="text-[#94a3b8] mt-1">
            Real-time intelligence, historical patterns &amp; AI-driven recommendations
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select
            value={daysBack}
            onChange={e => setDaysBack(parseInt(e.target.value))}
            className="px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] text-sm focus:outline-none focus:border-[#0ea5e9]"
          >
            <option value={7}>Last 7 days</option>
            <option value={14}>Last 14 days</option>
            <option value={30}>Last 30 days</option>
            <option value={60}>Last 60 days</option>
            <option value={90}>Last 90 days</option>
          </select>
          <button onClick={() => fetchAnalytics(true)} disabled={refreshing} className="flex items-center gap-2 px-4 py-2 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors">
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} /> Refresh
          </button>
          <span className="text-xs text-[#64748b]">
            {data.generatedAt ? new Date(data.generatedAt).toLocaleTimeString() : ""}
          </span>
        </div>
      </div>

      {/* ══════ TOP METRIC CARDS ══════ */}
      <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-3">
        <MetricCard icon={<Shield className="w-5 h-5" />} label="Network Health" value={safeNum(networkHealth)} suffix="/100" color={healthColor} />
        <MetricCard icon={<Gauge className="w-5 h-5" />} label="Utilization" value={`${safeNum(networkUtil * 100)}%`} color={utilColor} />
        <MetricCard icon={<Activity className="w-5 h-5" />} label="Avg Congestion" value={`${safeNum(congestion.networkAvgCongestion * 100)}%`} color={getCongColor(congestion.networkAvgCongestion)} />
        <MetricCard icon={<Car className="w-5 h-5" />} label="Current PCU" value={safeNum(comparison.currentNetworkPCU)} subtext={`Baseline: ${safeNum(comparison.baselineNetworkPCU)}`} color="#0ea5e9" />
        <MetricCard icon={<AlertTriangle className="w-5 h-5" />} label="Bottlenecks" value={congestion.bottlenecks?.length ?? 0} color={(congestion.bottlenecks?.length ?? 0) > 0 ? "#ef4444" : "#22c55e"} />
        <MetricCard icon={<Bell className="w-5 h-5" />} label="Alerts" value={recommendations.length} subtext={`${recommendations.filter(r => r.priority === "CRITICAL").length} critical`} color={recommendations.filter(r => r.priority === "CRITICAL").length > 0 ? "#ef4444" : "#eab308"} />
      </div>

      {/* Network Deviation Banner */}
      {Math.abs(comparison.networkDeviation ?? 0) > 10 && (
        <div className={`rounded-xl p-4 border flex items-center gap-3 ${
          comparison.networkDeviation > 0
            ? "bg-red-500/10 border-red-500/30 text-red-400"
            : "bg-green-500/10 border-green-500/30 text-green-400"
        }`}>
          {comparison.networkDeviation > 0 ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />}
          <span className="text-sm">
            Network traffic is <strong>{safeNum(Math.abs(comparison.networkDeviation))}% {comparison.networkDeviation > 0 ? "above" : "below"}</strong> the
            historical baseline ({safeNum(comparison.currentNetworkPCU)} PCU vs {safeNum(comparison.baselineNetworkPCU)} PCU expected)
          </span>
        </div>
      )}

      {/* ══════ TAB NAVIGATION ══════ */}
      <div className="flex items-center gap-1 bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-1.5 overflow-x-auto">
        {([
          { id: "overview" as AnalyticsTab, label: "Overview", icon: <Eye className="w-4 h-4" /> },
          { id: "junctions" as AnalyticsTab, label: "Junction Analysis", icon: <MapPin className="w-4 h-4" /> },
          { id: "patterns" as AnalyticsTab, label: "Patterns", icon: <BarChart3 className="w-4 h-4" /> },
          { id: "forecast" as AnalyticsTab, label: "Demand Forecast", icon: <TrendingUp className="w-4 h-4" /> },
          { id: "decisions" as AnalyticsTab, label: "AI Decisions", icon: <Brain className="w-4 h-4" /> },
          { id: "network" as AnalyticsTab, label: "Network Map", icon: <Network className="w-4 h-4" /> },
        ]).map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all whitespace-nowrap ${
              activeTab === tab.id ? "bg-[#0ea5e9] text-white shadow-lg shadow-[#0ea5e9]/20" : "text-[#94a3b8] hover:text-[#f0f4f8] hover:bg-[#1a3a5c]"
            }`}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {/* ══════════════════════════════════════════════════════════════ */}
      {/*  OVERVIEW TAB                                                 */}
      {/* ══════════════════════════════════════════════════════════════ */}
      {activeTab === "overview" && (
        <div className="space-y-6">

          {/* Health Ring + Comparison + Vehicle Types */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

            {/* Network Health Ring */}
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6 flex flex-col items-center">
              <h3 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2"><Shield className="w-5 h-5 text-[#0ea5e9]" /> Network Health</h3>
              <HealthRing score={networkHealth} size={160} />
              <div className="mt-4 grid grid-cols-3 gap-4 w-full text-center">
                <div>
                  <div className="text-xs text-[#94a3b8]">Utilization</div>
                  <div className="text-sm font-bold" style={{ color: utilColor }}>{safeNum(networkUtil * 100)}%</div>
                </div>
                <div>
                  <div className="text-xs text-[#94a3b8]">Anomaly</div>
                  <div className="text-sm font-bold" style={{ color: (data.networkAnomalyScore ?? 0) > 0.5 ? "#ef4444" : "#22c55e" }}>
                    {safeNum((data.networkAnomalyScore ?? 0) * 100)}%
                  </div>
                </div>
                <div>
                  <div className="text-xs text-[#94a3b8]">Congestion</div>
                  <div className="text-sm font-bold" style={{ color: getCongColor(congestion.networkAvgCongestion) }}>
                    {safeNum(congestion.networkAvgCongestion * 100)}%
                  </div>
                </div>
              </div>
            </div>

            {/* Current vs Baseline */}
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
              <h3 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2"><Target className="w-5 h-5 text-[#0ea5e9]" /> Current vs Baseline</h3>
              <div className="space-y-4">
                <ComparisonBar label="Network PCU" current={comparison.currentNetworkPCU} baseline={comparison.baselineNetworkPCU} />
                {Object.values(junctionAnalytics).slice(0, 6).map(ja => (
                  <ComparisonBar key={ja.junctionId} label={ja.name} current={ja.currentPCU} baseline={ja.baseline} />
                ))}
              </div>
            </div>

            {/* Vehicle Type Breakdown */}
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
              <h3 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2"><PieChartIcon className="w-5 h-5 text-[#0ea5e9]" /> Vehicle Distribution</h3>
              <VehiclePieChart breakdown={vehicleTypeBreakdown} />
            </div>
          </div>

          {/* Junction Health Grid */}
          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
            <h3 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2"><MapPin className="w-5 h-5 text-[#0ea5e9]" /> Junction Health Overview</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
              {Object.values(junctionAnalytics)
                .sort((a, b) => a.healthScore - b.healthScore)
                .map(ja => (
                  <button
                    key={ja.junctionId}
                    onClick={() => { setSelectedJunction(ja.junctionId); setActiveTab("junctions"); }}
                    className="bg-[#1a3a5c]/50 rounded-xl p-3 text-center hover:bg-[#1a3a5c] transition-colors border border-transparent hover:border-[#0ea5e9]/30"
                  >
                    <div className="text-2xl font-bold" style={{ color: getHealthColor(ja.healthScore) }}>{ja.healthScore}</div>
                    <div className="text-[10px] text-[#94a3b8] truncate">{ja.name}</div>
                    <div className="mt-1 flex items-center justify-center gap-1">
                      <span className={`inline-block w-2 h-2 rounded-full ${ja.peakClass === "PEAK" ? "bg-red-400" : ja.peakClass === "OFF_PEAK" ? "bg-blue-400" : "bg-green-400"}`} />
                      <span className="text-[8px] text-[#64748b]">{ja.peakClass}</span>
                    </div>
                  </button>
                ))
              }
            </div>
          </div>

          {/* Hourly Pattern Today */}
          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
            <h3 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2"><Clock className="w-5 h-5 text-[#0ea5e9]" /> Today&apos;s Hourly Pattern (Historical Average)</h3>
            <HourlyBarChart data={hourlyPattern} currentHour={new Date().getHours()} />
          </div>

          {/* Top Recommendations */}
          {recommendations.length > 0 && (
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
              <h3 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2"><Lightbulb className="w-5 h-5 text-[#eab308]" /> AI Recommendations ({recommendations.length})</h3>
              <div className="space-y-2">
                {recommendations.slice(0, 5).map((r, i) => (
                  <RecommendationRow key={i} rec={r} />
                ))}
                {recommendations.length > 5 && (
                  <button onClick={() => setActiveTab("decisions")} className="text-[#0ea5e9] text-sm hover:underline">
                    View all {recommendations.length} recommendations →
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════ */}
      {/*  JUNCTIONS TAB                                                */}
      {/* ══════════════════════════════════════════════════════════════ */}
      {activeTab === "junctions" && (
        <div className="space-y-4">
          {/* Search */}
          <div className="flex items-center gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#64748b]" />
              <input
                type="text" value={searchQuery} onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search junctions..."
                className="w-full pl-10 pr-4 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] text-sm focus:outline-none focus:border-[#0ea5e9]"
              />
            </div>
            <span className="text-sm text-[#94a3b8]">{junctionList.length} junctions</span>
          </div>

          {/* Junction Cards */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {junctionList
              .sort((a, b) => a.healthScore - b.healthScore)
              .map(ja => (
                <JunctionAnalyticsCard
                  key={ja.junctionId}
                  analytics={ja}
                  forecast={forecasts[ja.junctionId]}
                  isSelected={selectedJunction === ja.junctionId}
                  onClick={() => setSelectedJunction(selectedJunction === ja.junctionId ? null : ja.junctionId)}
                />
              ))
            }
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════ */}
      {/*  PATTERNS TAB                                                 */}
      {/* ══════════════════════════════════════════════════════════════ */}
      {activeTab === "patterns" && (
        <div className="space-y-6">

          {/* Day of Week Pattern */}
          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
            <h3 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2"><Calendar className="w-5 h-5 text-[#0ea5e9]" /> Day of Week Pattern</h3>
            <DOWChart data={dowPattern} />
          </div>

          {/* Hourly Pattern */}
          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
            <h3 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2"><Clock className="w-5 h-5 text-[#0ea5e9]" /> Hourly Traffic Pattern (Today&apos;s Day)</h3>
            <HourlyBarChart data={hourlyPattern} currentHour={new Date().getHours()} />
          </div>

          {/* 7×24 Heatmap built from historical */}
          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
            <h3 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2"><ThermometerSun className="w-5 h-5 text-[#0ea5e9]" /> Weekly Traffic Heat Map</h3>
            <WeeklyHeatmap junctionAnalytics={junctionAnalytics} forecasts={forecasts} dowPattern={dowPattern} />
          </div>

          {/* Vehicle Type Trend */}
          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
            <h3 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2"><Layers className="w-5 h-5 text-[#0ea5e9]" /> Vehicle Type Distribution ({daysBack} days)</h3>
            <VehiclePieChart breakdown={vehicleTypeBreakdown} showTable />
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════ */}
      {/*  FORECAST TAB                                                 */}
      {/* ══════════════════════════════════════════════════════════════ */}
      {activeTab === "forecast" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-2">
            {Object.entries(forecasts).map(([jid, fc]) => (
              <button
                key={jid}
                onClick={() => setSelectedJunction(selectedJunction === jid ? null : jid)}
                className={`p-3 rounded-xl text-left transition-all border ${
                  selectedJunction === jid ? "bg-[#0ea5e9]/10 border-[#0ea5e9]/50" : "bg-[#0f2847] border-[#1e3a5f] hover:border-[#0ea5e9]/30"
                }`}
              >
                <div className="text-sm text-[#f0f4f8] font-bold truncate">{junctionAnalytics[jid]?.name || jid}</div>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs text-[#94a3b8]">Peak: <span className="text-[#0ea5e9] font-bold">{fc.peakHour}</span></span>
                  <span className="text-xs text-[#94a3b8]">Avg: <span className="text-[#f0f4f8]">{fc.avgPCU}</span></span>
                </div>
              </button>
            ))}
          </div>

          {/* Forecast Charts */}
          {(selectedJunction && forecasts[selectedJunction] ? [selectedJunction] : Object.keys(forecasts).slice(0, 4)).map(jid => (
            <div key={jid} className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
              <h3 className="text-[#f0f4f8] font-bold mb-1 flex items-center gap-2">
                <TrendingUp className="w-5 h-5 text-[#0ea5e9]" />
                {junctionAnalytics[jid]?.name || jid} — 24h Forecast
              </h3>
              <p className="text-[#64748b] text-xs mb-4">
                Peak at <span className="text-[#0ea5e9] font-bold">{forecasts[jid]?.peakHour}</span> ({forecasts[jid]?.peakPCU} PCU) | Avg: {forecasts[jid]?.avgPCU} PCU
              </p>
              {forecasts[jid] && <ForecastChart forecast={forecasts[jid]} />}
            </div>
          ))}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════ */}
      {/*  AI DECISIONS TAB                                             */}
      {/* ══════════════════════════════════════════════════════════════ */}
      {activeTab === "decisions" && (
        <div className="space-y-6">
          {/* Priority summary */}
          <div className="grid grid-cols-3 gap-4">
            {(["CRITICAL", "WARNING", "INFO"] as const).map(p => {
              const count = recommendations.filter(r => r.priority === p).length;
              const colors: Record<string, string> = { CRITICAL: "#ef4444", WARNING: "#f59e0b", INFO: "#0ea5e9" };
              return (
                <div key={p} className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4 text-center">
                  <div className="text-3xl font-bold" style={{ color: colors[p] }}>{count}</div>
                  <div className="text-xs text-[#94a3b8]">{p}</div>
                </div>
              );
            })}
          </div>

          {/* All recommendations */}
          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
            <h3 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2"><Brain className="w-5 h-5 text-[#0ea5e9]" /> All AI Recommendations</h3>
            {recommendations.length === 0 ? (
              <div className="text-center py-8 text-[#94a3b8]">
                <CheckCircle className="w-12 h-12 mx-auto mb-2 text-green-400" />
                <p>No issues detected. Network operating normally.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {recommendations.map((r, i) => (
                  <RecommendationCard key={i} rec={r} />
                ))}
              </div>
            )}
          </div>

          {/* Bottleneck Detail */}
          {(congestion.bottlenecks?.length ?? 0) > 0 && (
            <div className="bg-[#0f2847] border border-red-500/30 rounded-xl p-6">
              <h3 className="text-red-400 font-bold mb-4 flex items-center gap-2"><AlertTriangle className="w-5 h-5" /> Active Bottlenecks</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {congestion.bottlenecks.map((bn: any, i: number) => (
                  <div key={i} className="bg-red-500/5 border border-red-500/20 rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[#f0f4f8] font-bold">{bn.name || bn.junctionId}</span>
                      <span className="text-red-400 font-bold">{(bn.congestionRatio * 100).toFixed(0)}%</span>
                    </div>
                    <div className="w-full bg-[#1e3a5f] rounded-full h-2">
                      <div className="h-2 rounded-full bg-red-500 transition-all" style={{ width: `${Math.min(100, bn.congestionRatio * 100)}%` }} />
                    </div>
                    <div className="text-xs text-[#94a3b8] mt-1">
                      {bn.totalPCU?.toFixed(0)} PCU / {bn.capacity?.toFixed(0)} capacity
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════════ */}
      {/*  NETWORK MAP TAB                                              */}
      {/* ══════════════════════════════════════════════════════════════ */}
      {activeTab === "network" && (
        <div className="space-y-6">
          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl overflow-hidden">
            <div className="p-4 border-b border-[#1e3a5f] flex items-center justify-between">
              <h2 className="text-[#f0f4f8] font-bold flex items-center gap-2"><Network className="w-5 h-5 text-[#0ea5e9]" /> Network Health Map</h2>
              <div className="flex items-center gap-4 text-xs text-[#94a3b8]">
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#22c55e] inline-block" /> Healthy</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#eab308] inline-block" /> Warning</span>
                <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-full bg-[#ef4444] inline-block" /> Critical</span>
              </div>
            </div>
            <AnalyticsNetworkGraph
              analytics={junctionAnalytics}
              congestion={congestion}
              onSelectJunction={jid => { setSelectedJunction(jid); setActiveTab("junctions"); }}
            />
          </div>
        </div>
      )}
    </div>
  );
}


// ════════════════════════════════════════════════════════════════════════════════
// SUB-COMPONENTS
// ════════════════════════════════════════════════════════════════════════════════

function getHealthColor(score: number): string {
  if (score >= 80) return "#22c55e";
  if (score >= 60) return "#eab308";
  if (score >= 40) return "#f97316";
  return "#ef4444";
}
function getUtilColor(util: number): string {
  if (util > 0.85) return "#ef4444";
  if (util > 0.65) return "#f97316";
  if (util > 0.4) return "#eab308";
  return "#22c55e";
}
function getCongColor(ratio: number): string {
  if (ratio > 1.0) return "#ef4444";
  if (ratio > 0.85) return "#f97316";
  if (ratio > 0.6) return "#eab308";
  if (ratio > 0.3) return "#22c55e";
  return "#06b6d4";
}

function safeNum(v: any, decimals = 0): string {
  const n = Number(v);
  if (isNaN(n) || !isFinite(n)) return "0";
  return n.toFixed(decimals);
}

// ── Metric Card ──
function MetricCard({ icon, label, value, suffix, subtext, color }: { icon: any; label: string; value: string | number; suffix?: string; subtext?: string; color: string }) {
  return (
    <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4">
      <div className="flex items-center gap-2 mb-2">
        <div className="p-1.5 rounded-lg" style={{ backgroundColor: `${color}20` }}>
          <span style={{ color }}>{icon}</span>
        </div>
        <span className="text-[#94a3b8] text-xs">{label}</span>
      </div>
      <div className="text-2xl font-bold" style={{ color }}>
        {value}{suffix && <span className="text-sm text-[#64748b]">{suffix}</span>}
      </div>
      {subtext && <div className="text-[10px] text-[#64748b] mt-0.5">{subtext}</div>}
    </div>
  );
}

// ── Health Ring SVG ──
function HealthRing({ score, size = 160 }: { score: number; size?: number }) {
  const r = (size - 20) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (Math.min(100, Math.max(0, score)) / 100) * c;
  const color = getHealthColor(score);
  const cx = size / 2;
  const cy = size / 2;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#1e3a5f" strokeWidth={8} />
      <circle cx={cx} cy={cy} r={r} fill="none" stroke={color} strokeWidth={8}
        strokeDasharray={c} strokeDashoffset={offset} strokeLinecap="round"
        style={{ transform: "rotate(-90deg)", transformOrigin: `${cx}px ${cy}px`, transition: "stroke-dashoffset 1s" }}
      />
      <text x={cx} y={cy - 4} fill="#f0f4f8" fontSize={size * 0.22} fontWeight="bold"
        textAnchor="middle" dominantBaseline="middle"
      >
        {Math.round(score)}
      </text>
      <text x={cx} y={cy + size * 0.12} fill="#94a3b8" fontSize={size * 0.08}
        textAnchor="middle" dominantBaseline="middle"
      >
        / 100
      </text>
    </svg>
  );
}

// ── Comparison Bar ──
function ComparisonBar({ label, current, baseline }: { label: string; current: number; baseline: number }) {
  const maxVal = Math.max(current, baseline, 1);
  const dev = baseline > 0 ? ((current - baseline) / baseline * 100) : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="text-[#94a3b8] truncate max-w-[120px]">{label}</span>
        <span className={`font-bold ${dev > 10 ? "text-red-400" : dev < -10 ? "text-green-400" : "text-[#f0f4f8]"}`}>
          {dev > 0 ? "+" : ""}{dev.toFixed(0)}%
        </span>
      </div>
      <div className="relative h-3 bg-[#1e3a5f] rounded-full overflow-hidden">
        <div className="absolute top-0 left-0 h-full rounded-full bg-[#94a3b8]/30 transition-all" style={{ width: `${(baseline / maxVal) * 100}%` }} />
        <div className="absolute top-0 left-0 h-full rounded-full transition-all" style={{
          width: `${(current / maxVal) * 100}%`,
          backgroundColor: dev > 20 ? "#ef4444" : dev > 10 ? "#f97316" : dev < -10 ? "#22c55e" : "#0ea5e9",
        }} />
      </div>
      <div className="flex justify-between text-[10px] text-[#64748b] mt-0.5">
        <span>Current: {current.toFixed(0)}</span>
        <span>Baseline: {baseline.toFixed(0)}</span>
      </div>
    </div>
  );
}

// ── Vehicle Pie Chart (SVG) ──
function VehiclePieChart({ breakdown, showTable = false }: { breakdown: Record<string, number>; showTable?: boolean }) {
  const entries = Object.entries(breakdown).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  const total = entries.reduce((s, [, v]) => s + v, 0);
  if (total === 0) return <div className="text-[#94a3b8] text-center py-4">No vehicle data</div>;

  const size = 180;
  const r = 70;
  let cumAngle = 0;
  const slices = entries.map(([type, count]) => {
    const frac = count / total;
    const startAngle = cumAngle;
    cumAngle += frac * 2 * Math.PI;
    const endAngle = cumAngle;
    const largeArc = frac > 0.5 ? 1 : 0;
    const x1 = size / 2 + r * Math.cos(startAngle - Math.PI / 2);
    const y1 = size / 2 + r * Math.sin(startAngle - Math.PI / 2);
    const x2 = size / 2 + r * Math.cos(endAngle - Math.PI / 2);
    const y2 = size / 2 + r * Math.sin(endAngle - Math.PI / 2);
    const midAngle = (startAngle + endAngle) / 2 - Math.PI / 2;
    const labelR = r + 20;
    const lx = size / 2 + labelR * Math.cos(midAngle);
    const ly = size / 2 + labelR * Math.sin(midAngle);
    return { type, count, frac, x1, y1, x2, y2, largeArc, lx, ly, color: VTYPE_COLORS[type] || "#6b7280" };
  });

  return (
    <div className={showTable ? "grid grid-cols-1 lg:grid-cols-2 gap-4" : ""}>
      <div className="flex justify-center">
        <svg width={size + 50} height={size + 30} viewBox={`-25 -15 ${size + 50} ${size + 30}`}>
          {slices.map(s => (
            <g key={s.type}>
              <path
                d={`M ${size / 2} ${size / 2} L ${s.x1} ${s.y1} A ${r} ${r} 0 ${s.largeArc} 1 ${s.x2} ${s.y2} Z`}
                fill={s.color} fillOpacity={0.8} stroke="#0f2847" strokeWidth={2}
              />
              {s.frac > 0.05 && (
                <text x={s.lx} y={s.ly} fill="#f0f4f8" fontSize={9} textAnchor="middle" dominantBaseline="middle" fontWeight="bold">
                  {(s.frac * 100).toFixed(0)}%
                </text>
              )}
            </g>
          ))}
        </svg>
      </div>
      {/* Legend / Table */}
      <div className="space-y-1.5">
        {entries.map(([type, count]) => (
          <div key={type} className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-sm inline-block" style={{ backgroundColor: VTYPE_COLORS[type] || "#6b7280" }} />
              <span className="text-[#94a3b8]">{VTYPE_ICONS[type] || "🚙"} {type}</span>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-[#f0f4f8] font-bold">{count.toLocaleString()}</span>
              {showTable && <span className="text-[#64748b]">({(count / total * 100).toFixed(1)}%)</span>}
            </div>
          </div>
        ))}
        {showTable && (
          <div className="border-t border-[#1e3a5f] pt-1 mt-2 flex justify-between text-xs font-bold">
            <span className="text-[#94a3b8]">Total</span>
            <span className="text-[#f0f4f8]">{total.toLocaleString()}</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Hourly Bar Chart ──
function HourlyBarChart({ data, currentHour }: { data: HourlyPattern[]; currentHour: number }) {
  const maxVal = Math.max(...data.map(d => d.totalPCU), 1);
  return (
    <div className="flex items-end gap-[2px] h-36">
      {data.map(d => {
        const pct = (d.totalPCU / maxVal) * 100;
        const isCurrent = d.hour === currentHour;
        return (
          <div key={d.hour} className="flex-1 flex flex-col items-center gap-0.5 group relative">
            <span className={`text-[8px] ${isCurrent ? "text-[#0ea5e9] font-bold" : "text-[#64748b]"}`}>{d.totalPCU.toFixed(0)}</span>
            <div
              className={`w-full rounded-t transition-all cursor-pointer ${isCurrent ? "ring-2 ring-[#0ea5e9]" : ""}`}
              style={{
                height: `${Math.max(2, pct)}%`,
                backgroundColor: isCurrent ? "#0ea5e9" : d.totalPCU > maxVal * 0.8 ? "#ef4444" : d.totalPCU > maxVal * 0.5 ? "#eab308" : "#22c55e",
                opacity: isCurrent ? 1 : 0.7,
              }}
              title={`${d.hour}:00 — ${d.totalPCU.toFixed(0)} PCU (${d.junctionCount} junctions active)`}
            />
            <span className={`text-[8px] ${isCurrent ? "text-[#0ea5e9] font-bold" : "text-[#64748b]"}`}>{d.hour}</span>
          </div>
        );
      })}
    </div>
  );
}

// ── DOW Chart ──
function DOWChart({ data }: { data: DOWPattern[] }) {
  const maxVal = Math.max(...data.map(d => d.avgNetworkPCU), 1);
  const today = new Date().toLocaleDateString("en-US", { weekday: "long" });
  return (
    <div className="flex items-end gap-2 h-40">
      {data.map(d => {
        const pct = (d.avgNetworkPCU / maxVal) * 100;
        const isToday = d.day === today;
        return (
          <div key={d.day} className="flex-1 flex flex-col items-center gap-1">
            <span className="text-[10px] text-[#94a3b8]">{d.avgNetworkPCU.toFixed(0)}</span>
            <div
              className={`w-full rounded-t transition-all ${isToday ? "ring-2 ring-[#0ea5e9]" : ""}`}
              style={{
                height: `${Math.max(4, pct)}%`,
                backgroundColor: isToday ? "#0ea5e9" : "#1e3a5f",
              }}
              title={`${d.day} — Peak hour: ${d.peakHour}:00`}
            />
            <span className={`text-[10px] ${isToday ? "text-[#0ea5e9] font-bold" : "text-[#94a3b8]"}`}>{d.day.substring(0, 3)}</span>
            <span className="text-[8px] text-[#64748b]">Peak: {d.peakHour}h</span>
          </div>
        );
      })}
    </div>
  );
}

// ── Weekly Heatmap ──
function WeeklyHeatmap({ junctionAnalytics, forecasts, dowPattern }: { junctionAnalytics: Record<string, JunctionAnalytics>; forecasts: Record<string, ForecastData>; dowPattern: DOWPattern[] }) {
  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const hours = Array.from({ length: 24 }, (_, i) => i);

  // Build a pseudo-heatmap from DOW patterns
  const maxVal = Math.max(...dowPattern.map(d => d.avgNetworkPCU), 1);

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[700px]">
        <div className="flex gap-0.5 mb-0.5">
          <div className="w-12 flex-shrink-0" />
          {hours.map(h => (
            <div key={h} className="flex-1 text-center text-[8px] text-[#64748b]">{h}</div>
          ))}
        </div>
        {days.map((day, di) => {
          const dowData = dowPattern[di];
          const basePCU = dowData?.avgNetworkPCU || 0;
          return (
            <div key={day} className="flex gap-0.5 mb-0.5">
              <div className="w-12 flex-shrink-0 text-xs text-[#94a3b8] flex items-center">{day}</div>
              {hours.map(h => {
                // Simple bell-curve estimate around peak hour
                const peak = dowData?.peakHour || 8;
                const dist = Math.abs(h - peak);
                const factor = Math.max(0.1, 1.0 - dist * 0.08);
                const val = basePCU * factor;
                const ratio = val / maxVal;
                const bg = ratio > 0.8 ? "#ef4444" : ratio > 0.6 ? "#f97316" : ratio > 0.4 ? "#eab308" : ratio > 0.2 ? "#22c55e" : "#0f172a";
                return (
                  <div
                    key={h}
                    className="flex-1 h-6 rounded-sm transition-colors cursor-pointer hover:ring-1 hover:ring-white/30"
                    style={{ backgroundColor: bg, opacity: 0.8 }}
                    title={`${day} ${h}:00 — ~${val.toFixed(0)} PCU`}
                  />
                );
              })}
            </div>
          );
        })}
        <div className="flex items-center justify-center gap-3 mt-2 text-[10px] text-[#94a3b8]">
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-[#0f172a] inline-block" /> Low</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-[#22c55e] inline-block" /> Normal</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-[#eab308] inline-block" /> Moderate</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-[#f97316] inline-block" /> High</span>
          <span className="flex items-center gap-1"><span className="w-3 h-3 rounded-sm bg-[#ef4444] inline-block" /> Critical</span>
        </div>
      </div>
    </div>
  );
}

// ── Forecast Chart ──
function ForecastChart({ forecast }: { forecast: ForecastData }) {
  const maxVal = Math.max(...forecast.hourly.map(h => h.predictedPCU), 1);
  return (
    <div className="flex items-end gap-[2px] h-32">
      {forecast.hourly.map((h, i) => {
        const pct = (h.predictedPCU / maxVal) * 100;
        const isPeak = h.hour === forecast.peakHour;
        return (
          <div key={i} className="flex-1 flex flex-col items-center gap-0.5">
            {isPeak && <span className="text-[8px] text-[#ef4444] font-bold">PEAK</span>}
            {!isPeak && <span className="text-[8px] text-[#64748b]">{h.predictedPCU.toFixed(0)}</span>}
            <div
              className={`w-full rounded-t transition-all ${isPeak ? "ring-1 ring-[#ef4444]" : ""}`}
              style={{
                height: `${Math.max(2, pct)}%`,
                backgroundColor: isPeak ? "#ef4444" : h.predictedPCU > maxVal * 0.7 ? "#f97316" : "#0ea5e9",
                opacity: 0.8,
              }}
              title={`${h.hour} (${h.dayOfWeek}) — ${h.predictedPCU.toFixed(1)} PCU`}
            />
            <span className="text-[7px] text-[#64748b]">{h.hour.slice(0, 2)}h</span>
          </div>
        );
      })}
    </div>
  );
}

// ── Recommendation Row ──
function RecommendationRow({ rec }: { rec: Recommendation }) {
  const colors: Record<string, { bg: string; border: string; text: string; icon: any }> = {
    CRITICAL: { bg: "bg-red-500/10", border: "border-red-500/30", text: "text-red-400", icon: <AlertTriangle className="w-4 h-4" /> },
    WARNING: { bg: "bg-yellow-500/10", border: "border-yellow-500/30", text: "text-yellow-400", icon: <Info className="w-4 h-4" /> },
    INFO: { bg: "bg-blue-500/10", border: "border-blue-500/30", text: "text-blue-400", icon: <Lightbulb className="w-4 h-4" /> },
  };
  const c = colors[rec.priority] || colors.INFO;
  return (
    <div className={`${c.bg} border ${c.border} rounded-lg px-4 py-2.5 flex items-start gap-3`}>
      <span className={c.text}>{c.icon}</span>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-0.5">
          <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${c.bg} ${c.text} border ${c.border}`}>{rec.priority}</span>
          <span className="text-[10px] text-[#64748b]">{rec.type.replace(/_/g, " ")}</span>
        </div>
        <p className="text-[#f0f4f8] text-xs">{rec.message}</p>
      </div>
    </div>
  );
}

// ── Recommendation Card (full) ──
function RecommendationCard({ rec }: { rec: Recommendation }) {
  const colors: Record<string, { bg: string; border: string; text: string; icon: any }> = {
    CRITICAL: { bg: "bg-red-500/10", border: "border-red-500/30", text: "text-red-400", icon: <AlertTriangle className="w-5 h-5" /> },
    WARNING: { bg: "bg-yellow-500/10", border: "border-yellow-500/30", text: "text-yellow-400", icon: <Info className="w-5 h-5" /> },
    INFO: { bg: "bg-blue-500/10", border: "border-blue-500/30", text: "text-blue-400", icon: <Lightbulb className="w-5 h-5" /> },
  };
  const c = colors[rec.priority] || colors.INFO;
  return (
    <div className={`${c.bg} border ${c.border} rounded-xl p-4`}>
      <div className="flex items-start gap-3">
        <div className={`p-2 rounded-lg ${c.bg} ${c.text}`}>{c.icon}</div>
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className={`text-xs font-bold ${c.text}`}>{rec.priority}</span>
            <span className="text-xs text-[#64748b]">{rec.type.replace(/_/g, " ")}</span>
            <span className="text-xs text-[#0ea5e9] ml-auto">{rec.junctionName}</span>
          </div>
          <p className="text-[#f0f4f8] text-sm">{rec.message}</p>
          <div className="flex items-center gap-2 mt-2">
            <span className="text-xs text-[#94a3b8]">Metric:</span>
            <span className={`text-sm font-bold ${c.text}`}>{rec.metric}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Junction Analytics Card ──
function JunctionAnalyticsCard({ analytics: ja, forecast, isSelected, onClick }: {
  analytics: JunctionAnalytics;
  forecast?: ForecastData;
  isSelected: boolean;
  onClick: () => void;
}) {
  const hc = getHealthColor(ja.healthScore);

  return (
    <div className={`bg-[#0f2847] border rounded-xl overflow-hidden transition-all ${
      isSelected ? "border-[#0ea5e9]/60 ring-1 ring-[#0ea5e9]/30" :
      ja.healthScore < 40 ? "border-red-500/40" : "border-[#1e3a5f]"
    }`}>
      {/* Header */}
      <div className="p-4 cursor-pointer" onClick={onClick}>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center text-xl font-bold" style={{ backgroundColor: `${hc}20`, color: hc }}>
              {ja.healthScore}
            </div>
            <div>
              <h3 className="text-[#f0f4f8] font-bold">{ja.name}</h3>
              <span className="text-[#64748b] text-xs">{ja.junctionId}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
              ja.peakClass === "PEAK" ? "bg-red-500/20 text-red-400 border-red-500/30" :
              ja.peakClass === "OFF_PEAK" ? "bg-blue-500/20 text-blue-400 border-blue-500/30" :
              "bg-green-500/20 text-green-400 border-green-500/30"
            }`}>{ja.peakClass}</span>
            {isSelected ? <ChevronUp className="w-4 h-4 text-[#94a3b8]" /> : <ChevronDown className="w-4 h-4 text-[#94a3b8]" />}
          </div>
        </div>

        {/* Quick Metrics */}
        <div className="grid grid-cols-4 gap-2">
          <MiniMetric label="Current" value={`${ja.currentPCU.toFixed(0)}`} sub="PCU" color="#0ea5e9" />
          <MiniMetric label="Utilization" value={`${(ja.utilization * 100).toFixed(0)}%`} color={getUtilColor(ja.utilization)} />
          <MiniMetric label="Deviation" value={`${ja.deviation > 0 ? "+" : ""}${ja.deviation.toFixed(0)}%`} color={Math.abs(ja.deviation) > 20 ? "#f97316" : "#22c55e"} />
          <MiniMetric label="Anomaly" value={`${(ja.anomalyScore * 100).toFixed(0)}%`} color={ja.anomalyScore > 0.5 ? "#ef4444" : "#22c55e"} />
        </div>
      </div>

      {/* Expanded Detail */}
      {isSelected && (
        <div className="border-t border-[#1e3a5f] p-4 space-y-4">
          {/* Direction Breakdown */}
          <div>
            <span className="text-xs text-[#94a3b8] font-medium block mb-2">Direction Analysis</span>
            <div className="space-y-2">
              {DIRECTIONS.map(d => {
                const dd = ja.directions[d];
                if (!dd) return null;
                const maxDir = Math.max(...DIRECTIONS.map(dir => ja.directions[dir]?.current || 0), 1);
                return (
                  <div key={d} className="flex items-center gap-2">
                    <span className="w-5 flex justify-center" style={{ color: DIR_COLORS[d] }}>{DIR_ICONS[d]}</span>
                    <span className="w-12 text-xs text-[#94a3b8]">{d}</span>
                    <div className="flex-1 bg-[#1e3a5f] rounded-full h-3 overflow-hidden relative">
                      <div className="absolute top-0 left-0 h-full rounded-full bg-[#94a3b8]/20 transition-all" style={{ width: `${(dd.historicalAvg / maxDir) * 100}%` }} />
                      <div className="absolute top-0 left-0 h-full rounded-full transition-all" style={{
                        width: `${(dd.current / maxDir) * 100}%`,
                        backgroundColor: DIR_COLORS[d],
                        opacity: 0.7,
                      }} />
                    </div>
                    <span className="w-24 text-right text-[10px] text-[#94a3b8]">
                      {dd.current.toFixed(0)} <span className="text-[#64748b]">(avg {dd.historicalAvg.toFixed(0)})</span>
                    </span>
                    <span className={`w-14 text-right text-[10px] font-bold ${
                      dd.deviation > 20 ? "text-red-400" : dd.deviation < -20 ? "text-green-400" : "text-[#94a3b8]"
                    }`}>
                      {dd.deviation > 0 ? "+" : ""}{dd.deviation.toFixed(0)}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Capacity & Stats */}
          <div className="grid grid-cols-3 gap-3">
            <div className="bg-[#1a3a5c]/30 rounded-lg p-2.5 text-center">
              <span className="text-[10px] text-[#94a3b8] block">Capacity</span>
              <span className="text-sm font-bold text-[#f0f4f8]">{ja.capacityPCUph.toLocaleString()}</span>
              <span className="text-[8px] text-[#64748b] block">PCU/hour</span>
            </div>
            <div className="bg-[#1a3a5c]/30 rounded-lg p-2.5 text-center">
              <span className="text-[10px] text-[#94a3b8] block">Current Load</span>
              <span className="text-sm font-bold" style={{ color: getUtilColor(ja.utilization) }}>{ja.hourlyPCU.toFixed(0)}</span>
              <span className="text-[8px] text-[#64748b] block">PCU/hour</span>
            </div>
            <div className="bg-[#1a3a5c]/30 rounded-lg p-2.5 text-center">
              <span className="text-[10px] text-[#94a3b8] block">Balance</span>
              <span className="text-sm font-bold" style={{ color: ja.directionBalance > 0.6 ? "#22c55e" : "#f97316" }}>
                {(ja.directionBalance * 100).toFixed(0)}%
              </span>
              <span className="text-[8px] text-[#64748b] block">Evenness</span>
            </div>
          </div>

          {/* Z-Score & Trend */}
          <div className="flex items-center gap-4 text-xs">
            <span className="text-[#94a3b8]">Z-Score: <span className={`font-bold ${Math.abs(ja.zScore) > 2 ? "text-red-400" : "text-[#f0f4f8]"}`}>{ja.zScore.toFixed(2)}</span></span>
            <span className="text-[#94a3b8]">Trend: <span className={`font-bold ${ja.trendSlope > 1 ? "text-red-400" : ja.trendSlope < -1 ? "text-green-400" : "text-[#f0f4f8]"}`}>
              {ja.trendSlope > 0 ? "↑" : ja.trendSlope < 0 ? "↓" : "→"} {ja.trendSlope.toFixed(2)}
            </span></span>
            <span className="text-[#94a3b8]">Baseline: <span className="text-[#f0f4f8] font-bold">{ja.baseline.toFixed(0)} PCU</span></span>
          </div>

          {/* Mini Forecast */}
          {forecast && (
            <div>
              <span className="text-xs text-[#94a3b8] font-medium block mb-2">24h Demand Forecast</span>
              <div className="flex items-end gap-[1px] h-16">
                {forecast.hourly.map((h, i) => {
                  const maxF = forecast.peakPCU || 1;
                  return (
                    <div key={i} className="flex-1 rounded-t" style={{
                      height: `${Math.max(2, (h.predictedPCU / maxF) * 100)}%`,
                      backgroundColor: h.hour === forecast.peakHour ? "#ef4444" : "#0ea5e9",
                      opacity: 0.6,
                    }} title={`${h.hour}: ${h.predictedPCU.toFixed(1)} PCU`} />
                  );
                })}
              </div>
              <div className="flex justify-between text-[8px] text-[#64748b] mt-0.5">
                <span>Now</span>
                <span>Peak: {forecast.peakHour} ({forecast.peakPCU} PCU)</span>
                <span>+24h</span>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function MiniMetric({ label, value, sub, color }: { label: string; value: string; sub?: string; color: string }) {
  return (
    <div className="bg-[#1a3a5c]/40 rounded-lg p-2 text-center">
      <div className="text-[10px] text-[#64748b]">{label}</div>
      <div className="text-sm font-bold" style={{ color }}>{value}</div>
      {sub && <div className="text-[8px] text-[#64748b]">{sub}</div>}
    </div>
  );
}

// ── Analytics Network Graph ──
function AnalyticsNetworkGraph({ analytics, congestion, onSelectJunction }: {
  analytics: Record<string, JunctionAnalytics>;
  congestion: CongestionData;
  onSelectJunction: (jid: string) => void;
}) {
  const junctionList = Object.values(analytics);
  const W = 900, H = 500, PAD = 70;

  // Position nodes. We don't have location data here directly, so use a force-like layout
  const positions = useMemo(() => {
    if (junctionList.length === 0) return {};
    const n = junctionList.length;
    const result: Record<string, { x: number; y: number }> = {};

    // Arrange in a grid-like pattern
    const cols = Math.ceil(Math.sqrt(n));
    const rows = Math.ceil(n / cols);
    const cellW = (W - 2 * PAD) / Math.max(cols, 1);
    const cellH = (H - 2 * PAD) / Math.max(rows, 1);

    junctionList.forEach((ja, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      result[ja.junctionId] = {
        x: PAD + cellW / 2 + col * cellW,
        y: PAD + cellH / 2 + row * cellH,
      };
    });
    return result;
  }, [junctionList]);

  // Build edge list from congestion data
  const edges = useMemo(() => {
    const result: { from: string; to: string; ratio: number }[] = [];
    if (!congestion.edgeCongestion) return result;
    for (const [key, ec] of Object.entries(congestion.edgeCongestion)) {
      const parts = key.split("->");
      if (parts.length === 2 && positions[parts[0]] && positions[parts[1]]) {
        result.push({ from: parts[0], to: parts[1], ratio: ec.congestionRatio || 0 });
      }
    }
    return result;
  }, [congestion, positions]);

  return (
    <svg width={W} height={H} className="w-full bg-[#060e1a]" viewBox={`0 0 ${W} ${H}`}>
      {/* Grid */}
      <g opacity="0.03">
        {Array.from({ length: 19 }).map((_, i) => <line key={`v${i}`} x1={i * 50} y1={0} x2={i * 50} y2={H} stroke="#0ea5e9" />)}
        {Array.from({ length: 11 }).map((_, i) => <line key={`h${i}`} x1={0} y1={i * 50} x2={W} y2={i * 50} stroke="#0ea5e9" />)}
      </g>

      {/* Edges */}
      {edges.map((e, i) => {
        const from = positions[e.from];
        const to = positions[e.to];
        if (!from || !to) return null;
        const color = getCongColor(e.ratio);
        return <line key={i} x1={from.x} y1={from.y} x2={to.x} y2={to.y} stroke={color} strokeWidth={1 + e.ratio * 3} opacity={0.5} />;
      })}

      {/* Nodes */}
      {junctionList.map(ja => {
        const pos = positions[ja.junctionId];
        if (!pos) return null;
        const hc = getHealthColor(ja.healthScore);
        const r = 18 + (1 - ja.healthScore / 100) * 10;
        return (
          <g key={ja.junctionId} className="cursor-pointer" onClick={() => onSelectJunction(ja.junctionId)}>
            {ja.healthScore < 50 && (
              <circle cx={pos.x} cy={pos.y} r={r + 8} fill="none" stroke={hc} strokeWidth={1.5} opacity={0.3}>
                <animate attributeName="r" from={r + 2} to={r + 16} dur="2s" repeatCount="indefinite" />
                <animate attributeName="opacity" from="0.5" to="0" dur="2s" repeatCount="indefinite" />
              </circle>
            )}
            <circle cx={pos.x} cy={pos.y} r={r} fill={hc} fillOpacity={0.2} stroke={hc} strokeWidth={2} />
            <text x={pos.x} y={pos.y - 2} fill="#fff" fontSize={11} fontWeight="bold" textAnchor="middle" dominantBaseline="middle" className="pointer-events-none select-none">{ja.healthScore}</text>
            <text x={pos.x} y={pos.y + 10} fill={hc} fontSize={7} textAnchor="middle" className="pointer-events-none select-none">
              {(ja.utilization * 100).toFixed(0)}%
            </text>
            <text x={pos.x} y={pos.y + r + 14} fill="#94a3b8" fontSize={9} textAnchor="middle" className="pointer-events-none select-none">
              {ja.name.length > 16 ? ja.name.substring(0, 14) + "…" : ja.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
