"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { LoadingSpinner } from "../components/LoadingSpinner";
import {
  Brain, TrendingUp, TrendingDown, Minus, AlertTriangle, CheckCircle,
  Clock, Target, RefreshCw, ArrowUp, ArrowDown, ArrowLeft, ArrowRight,
  ChevronDown, ChevronUp, MapPin, Info, Calendar, Gauge, Shield,
  Activity, BarChart3, Car, Waves, Layers, TreePine,
  BookOpen, GitBranch,
} from "lucide-react";

// ════════════════════════════════════════════════════════════════════════════
// TYPES
// ════════════════════════════════════════════════════════════════════════════

interface DirectionPred {
  predictedPCU: number;
  ratio: number;
}

interface VehicleTypePred {
  estimatedCount: number;
  estimatedPCU: number;
  ratio: number;
}

interface ModelPredictions {
  pattern: number;
  holtWinters: number;
  gradientBoosting: number;
  randomForest: number;
}

interface HourlyDetail {
  hour: number;
  targetTime: string;
  dayOfWeek: string;
  predictedPCU: number;
  confidenceUpper: number;
  confidenceLower: number;
  periodClass: "PEAK" | "OFF_PEAK" | "NORMAL";
  deviationFromBaseline: number;
  isAnomaly: boolean;
  directions: Record<string, DirectionPred>;
  vehicleTypes: Record<string, VehicleTypePred>;
  modelPredictions: ModelPredictions;
}

interface JunctionPrediction {
  junctionId: string;
  name: string;
  dataPointsUsed: number;
  forecastHours: number;
  generatedAt: string;
  confidence: number;
  hourly: HourlyDetail[];
  summary: {
    peakHour: string;
    peakPCU: number;
    minHour: string;
    minPCU: number;
    avgPCU: number;
    totalPCU: number;
    trendSlope: number;
    trend: string;
    currentPCU: number;
  };
  modelWeights: Record<string, number>;
}

interface ModelDiagnostic {
  type: string;
  description: string;
  mae?: number | null;
  rmse?: number | null;
  r2?: number | null;
  weight: number;
  featureImportance?: Record<string, number> | null;
  status: string;
}

interface JunctionDiagnostic {
  junctionId: string;
  name: string;
  dataPoints: number;
  models: Record<string, ModelDiagnostic>;
  ensembleMethod: string;
  overallMAE: number | null;
  overallR2: number | null;
  confidenceScore: number;
}

interface ExplanationModel {
  name: string;
  icon: string;
  description: string;
}

interface SystemExplanation {
  title: string;
  overview: string;
  models: ExplanationModel[];
  ensembleMethod: string;
  confidenceInterval: string;
  dataRequirements: string;
}

interface PredictionResult {
  success: boolean;
  generatedAt: string;
  forecastHours: number;
  junctionCount: number;
  totalDataPoints: number;
  predictions: Record<string, JunctionPrediction>;
  modelDiagnostics: Record<string, JunctionDiagnostic>;
  systemExplanation: SystemExplanation;
}

type PredTab = "forecast" | "models" | "directions" | "vehicles" | "explain";

// ════════════════════════════════════════════════════════════════════════════
// HELPERS
// ════════════════════════════════════════════════════════════════════════════

const DIRECTIONS = ["NORTH", "SOUTH", "EAST", "WEST"] as const;
const DIR_COLORS: Record<string, string> = { NORTH: "#3b82f6", SOUTH: "#22c55e", EAST: "#f59e0b", WEST: "#ef4444" };
const DIR_ICONS: Record<string, React.ReactNode> = {
  NORTH: <ArrowUp className="w-3 h-3" />, SOUTH: <ArrowDown className="w-3 h-3" />,
  EAST: <ArrowRight className="w-3 h-3" />, WEST: <ArrowLeft className="w-3 h-3" />,
};

const VTYPE_COLORS: Record<string, string> = {
  car: "#3b82f6", bus: "#f59e0b", truck: "#ef4444", motorcycle: "#8b5cf6",
  bicycle: "#22c55e", van: "#06b6d4", threeWheeler: "#ec4899",
};
const VTYPE_ICONS: Record<string, string> = {
  car: "🚗", bus: "🚌", truck: "🚛", motorcycle: "🏍️", bicycle: "🚲", van: "🚐", threeWheeler: "🛺",
};

function safeNum(v: any, decimals = 0): string {
  const n = Number(v);
  if (isNaN(n) || !isFinite(n)) return "0";
  return n.toFixed(decimals);
}

function getConfidenceColor(c: number): string {
  if (c >= 70) return "#22c55e";
  if (c >= 45) return "#eab308";
  return "#ef4444";
}

function getTrendIcon(trend: string) {
  if (trend === "INCREASING") return <TrendingUp className="w-4 h-4" />;
  if (trend === "DECREASING") return <TrendingDown className="w-4 h-4" />;
  return <Minus className="w-4 h-4" />;
}

function getPeriodColor(p: string): string {
  if (p === "PEAK") return "#ef4444";
  if (p === "OFF_PEAK") return "#3b82f6";
  return "#22c55e";
}

const MODEL_ICONS: Record<string, React.ReactNode> = {
  historicalPattern: <Calendar className="w-5 h-5" />,
  holtWinters: <Waves className="w-5 h-5" />,
  gradientBoosting: <Brain className="w-5 h-5" />,
  randomForest: <TreePine className="w-5 h-5" />,
};

const MODEL_COLORS: Record<string, string> = {
  pattern: "#8b5cf6",
  holtWinters: "#06b6d4",
  gradientBoosting: "#f59e0b",
  randomForest: "#22c55e",
};

// ════════════════════════════════════════════════════════════════════════════
// ERROR BOUNDARY
// ════════════════════════════════════════════════════════════════════════════

class PredictionsErrorBoundary extends React.Component<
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

export default function PredictionsPage() {
  return (
    <PredictionsErrorBoundary>
      <PredictionsPageInner />
    </PredictionsErrorBoundary>
  );
}

function PredictionsPageInner() {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [data, setData] = useState<PredictionResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<PredTab>("forecast");
  const [selectedJunction, setSelectedJunction] = useState<string>("");
  const [forecastHours, setForecastHours] = useState(24);
  const [daysBack, setDaysBack] = useState(30);
  const [showExplanation, setShowExplanation] = useState(false);

  const fetchPredictions = useCallback(async (showRefresh = false) => {
    if (showRefresh) setRefreshing(true); else setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/traffic/predictions-engine", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          forecastHours,
          daysBack,
          selectedJunction: selectedJunction || null,
        }),
      });
      const result = await res.json();
      if (res.ok && result.success) {
        setData(result);
        if (!selectedJunction && result.predictions) {
          const firstKey = Object.keys(result.predictions)[0];
          if (firstKey) setSelectedJunction(firstKey);
        }
      } else {
        setError(result.error || `Server returned ${res.status}`);
      }
    } catch (err: any) {
      setError(err?.message || "Failed to connect to prediction engine");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [forecastHours, daysBack]);

  useEffect(() => { fetchPredictions(); }, [fetchPredictions]);

  const pred = useMemo(() => {
    if (!data?.predictions) return null;
    if (selectedJunction && data.predictions[selectedJunction]) return data.predictions[selectedJunction];
    const first = Object.values(data.predictions)[0];
    return first || null;
  }, [data, selectedJunction]);

  const diag = useMemo(() => {
    if (!data?.modelDiagnostics) return null;
    const key = pred?.junctionId || selectedJunction;
    if (key && data.modelDiagnostics[key]) return data.modelDiagnostics[key];
    return Object.values(data.modelDiagnostics)[0] || null;
  }, [data, pred, selectedJunction]);

  const junctionList = useMemo(() => {
    if (!data?.predictions) return [];
    return Object.values(data.predictions);
  }, [data]);

  if (loading) return (
    <div className="flex items-center justify-center" style={{ minHeight: "60vh" }}>
      <LoadingSpinner text="Training models & generating predictions..." />
    </div>
  );

  if (error || !data) return (
    <div className="flex flex-col items-center justify-center gap-4" style={{ minHeight: "60vh" }}>
      <AlertTriangle className="w-12 h-12 text-red-400" />
      <p className="text-[#94a3b8] text-lg">Failed to load predictions</p>
      {error && <p className="text-red-400 text-sm max-w-md text-center">{error}</p>}
      <button onClick={() => fetchPredictions()} className="px-4 py-2 bg-[#0ea5e9] text-white rounded-lg text-sm hover:bg-[#0ea5e9]/80">
        Try Again
      </button>
    </div>
  );

  if (!pred) return (
    <div className="flex flex-col items-center justify-center gap-4" style={{ minHeight: "60vh" }}>
      <Info className="w-12 h-12 text-[#94a3b8]" />
      <p className="text-[#94a3b8] text-lg">No prediction data available</p>
    </div>
  );

  const summary = pred.summary;
  const hourly = pred.hourly || [];
  const weights = pred.modelWeights || {};

  return (
    <div className="space-y-6">
      {/* ══════ HEADER ══════ */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-bold text-[#f0f4f8] flex items-center gap-3">
            <Brain className="w-8 h-8 text-[#0ea5e9]" />
            AI Traffic Predictions
          </h1>
          <p className="text-[#94a3b8] mt-1">
            Multi-Model Ensemble Forecasting &bull; {data.totalDataPoints.toLocaleString()} data points analyzed
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowExplanation(!showExplanation)}
            className="flex items-center gap-2 px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#94a3b8] text-sm hover:text-[#f0f4f8] hover:border-[#0ea5e9] transition-colors"
          >
            <BookOpen className="w-4 h-4" /> How It Works
          </button>
          <button onClick={() => fetchPredictions(true)} disabled={refreshing} className="flex items-center gap-2 px-4 py-2 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 disabled:opacity-50 text-white rounded-lg text-sm font-medium transition-colors">
            <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} /> Refresh
          </button>
        </div>
      </div>

      {/* ══════ HOW IT WORKS PANEL ══════ */}
      {showExplanation && data.systemExplanation && (
        <SystemExplanationPanel explanation={data.systemExplanation} onClose={() => setShowExplanation(false)} />
      )}

      {/* ══════ CONTROLS ══════ */}
      <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-5">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-[#94a3b8] text-xs mb-1.5 font-medium">Junction</label>
            <select
              value={selectedJunction}
              onChange={e => setSelectedJunction(e.target.value)}
              className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] text-sm focus:outline-none focus:border-[#0ea5e9]"
            >
              {junctionList.map(j => (
                <option key={j.junctionId} value={j.junctionId}>{j.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[#94a3b8] text-xs mb-1.5 font-medium">Forecast Horizon</label>
            <select
              value={forecastHours}
              onChange={e => setForecastHours(Number(e.target.value))}
              className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] text-sm focus:outline-none focus:border-[#0ea5e9]"
            >
              <option value={6}>6 Hours</option>
              <option value={12}>12 Hours</option>
              <option value={24}>24 Hours</option>
              <option value={48}>48 Hours</option>
              <option value={72}>72 Hours (3 Days)</option>
            </select>
          </div>
          <div>
            <label className="block text-[#94a3b8] text-xs mb-1.5 font-medium">Training Data</label>
            <select
              value={daysBack}
              onChange={e => setDaysBack(Number(e.target.value))}
              className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] text-sm focus:outline-none focus:border-[#0ea5e9]"
            >
              <option value={7}>Last 7 days</option>
              <option value={14}>Last 14 days</option>
              <option value={30}>Last 30 days</option>
              <option value={60}>Last 60 days</option>
              <option value={90}>Last 90 days</option>
            </select>
          </div>
          <div>
            <label className="block text-[#94a3b8] text-xs mb-1.5 font-medium">Confidence</label>
            <div className="flex items-center gap-2 mt-1">
              <div className="flex-1 bg-[#1a3a5c] rounded-full h-3 overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{
                    width: `${pred.confidence}%`,
                    backgroundColor: getConfidenceColor(pred.confidence),
                  }}
                />
              </div>
              <span className="text-[#f0f4f8] text-sm font-bold" style={{ color: getConfidenceColor(pred.confidence) }}>
                {safeNum(pred.confidence)}%
              </span>
            </div>
            <div className="text-[9px] text-[#64748b] mt-0.5">{pred.dataPointsUsed.toLocaleString()} training samples</div>
          </div>
        </div>
      </div>

      {/* ══════ SUMMARY CARDS ══════ */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
        <StatCard label="Current PCU" value={safeNum(summary.currentPCU, 1)} icon={<Activity className="w-5 h-5" />} color="#0ea5e9" />
        <StatCard label="Peak Predicted" value={safeNum(summary.peakPCU, 1)} subtext={summary.peakHour ? new Date(summary.peakHour).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""} icon={<Target className="w-5 h-5" />} color="#ef4444" />
        <StatCard label="Average PCU" value={safeNum(summary.avgPCU, 1)} icon={<Gauge className="w-5 h-5" />} color="#f59e0b" />
        <StatCard label="Min Predicted" value={safeNum(summary.minPCU, 1)} subtext={summary.minHour ? new Date(summary.minHour).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : ""} icon={<Shield className="w-5 h-5" />} color="#22c55e" />
        <StatCard label="Trend" value={summary.trend} icon={getTrendIcon(summary.trend)} color={summary.trend === "INCREASING" ? "#ef4444" : summary.trend === "DECREASING" ? "#22c55e" : "#eab308"} />
        <StatCard label="Total PCU" value={safeNum(summary.totalPCU)} subtext={`${forecastHours}h total`} icon={<Layers className="w-5 h-5" />} color="#8b5cf6" />
      </div>

      {/* ══════ MODEL WEIGHTS BAR ══════ */}
      <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4">
        <div className="flex items-center gap-2 mb-3">
          <GitBranch className="w-4 h-4 text-[#0ea5e9]" />
          <span className="text-[#f0f4f8] text-sm font-bold">Ensemble Model Weights</span>
          <span className="text-[#64748b] text-xs ml-2">(higher = more influence on final prediction)</span>
        </div>
        <div className="flex h-5 rounded-full overflow-hidden bg-[#1a3a5c]">
          {Object.entries(weights).map(([key, w]) => (
            <div
              key={key}
              style={{ width: `${(w as number) * 100}%`, backgroundColor: MODEL_COLORS[key] || "#6b7280" }}
              className="h-full transition-all duration-500 relative group"
              title={`${key}: ${((w as number) * 100).toFixed(1)}%`}
            />
          ))}
        </div>
        <div className="flex flex-wrap gap-4 mt-2">
          {Object.entries(weights).map(([key, w]) => (
            <div key={key} className="flex items-center gap-1.5 text-xs">
              <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: MODEL_COLORS[key] || "#6b7280" }} />
              <span className="text-[#94a3b8] capitalize">{key.replace(/([A-Z])/g, " $1").trim()}</span>
              <span className="text-[#f0f4f8] font-bold">{((w as number) * 100).toFixed(1)}%</span>
            </div>
          ))}
        </div>
      </div>

      {/* ══════ TAB NAVIGATION ══════ */}
      <div className="flex items-center gap-1 bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-1.5 overflow-x-auto">
        {([
          { id: "forecast" as PredTab, label: "Forecast", icon: <TrendingUp className="w-4 h-4" /> },
          { id: "models" as PredTab, label: "Model Performance", icon: <Brain className="w-4 h-4" /> },
          { id: "directions" as PredTab, label: "Directions", icon: <MapPin className="w-4 h-4" /> },
          { id: "vehicles" as PredTab, label: "Vehicle Types", icon: <Car className="w-4 h-4" /> },
          { id: "explain" as PredTab, label: "Explain AI", icon: <BookOpen className="w-4 h-4" /> },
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

      {/* ══════ FORECAST TAB ══════ */}
      {activeTab === "forecast" && (
        <div className="space-y-6">
          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
            <h3 className="text-[#f0f4f8] font-bold mb-1 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#0ea5e9]" />
              {forecastHours}-Hour Traffic Forecast &mdash; {pred.name}
            </h3>
            <p className="text-[#64748b] text-xs mb-4">
              Ensemble prediction with 95% confidence interval &bull; Green = off-peak, Yellow = normal, Red = peak
            </p>
            <ForecastChart hourly={hourly} />
          </div>

          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
            <h3 className="text-[#f0f4f8] font-bold mb-1 flex items-center gap-2">
              <GitBranch className="w-5 h-5 text-[#0ea5e9]" />
              Individual Model Predictions
            </h3>
            <p className="text-[#64748b] text-xs mb-4">
              Compare how each model predicts differently. The ensemble combines them with accuracy-based weights.
            </p>
            <ModelComparisonChart hourly={hourly} />
          </div>

          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
            <h3 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2">
              <Clock className="w-5 h-5 text-[#0ea5e9]" />
              Hourly Prediction Details
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="border-b border-[#1e3a5f]">
                    <th className="text-left text-[#94a3b8] py-2 px-2">Time</th>
                    <th className="text-left text-[#94a3b8] py-2 px-2">Day</th>
                    <th className="text-right text-[#94a3b8] py-2 px-2">Predicted PCU</th>
                    <th className="text-right text-[#94a3b8] py-2 px-2">Confidence Band</th>
                    <th className="text-center text-[#94a3b8] py-2 px-2">Period</th>
                    <th className="text-right text-[#94a3b8] py-2 px-2">Deviation</th>
                    <th className="text-right text-[#94a3b8] py-2 px-2">Pattern</th>
                    <th className="text-right text-[#94a3b8] py-2 px-2">Holt-Winters</th>
                    <th className="text-right text-[#94a3b8] py-2 px-2">GBR</th>
                    <th className="text-right text-[#94a3b8] py-2 px-2">RF</th>
                  </tr>
                </thead>
                <tbody>
                  {hourly.map((h, i) => (
                    <tr key={i} className={`border-b border-[#1e3a5f]/50 ${h.isAnomaly ? "bg-red-500/5" : ""}`}>
                      <td className="py-1.5 px-2 text-[#f0f4f8] font-mono">{h.targetTime.split(" ")[1] || h.targetTime}</td>
                      <td className="py-1.5 px-2 text-[#94a3b8]">{h.dayOfWeek.substring(0, 3)}</td>
                      <td className="py-1.5 px-2 text-right text-[#f0f4f8] font-bold">{safeNum(h.predictedPCU, 1)}</td>
                      <td className="py-1.5 px-2 text-right text-[#64748b]">{safeNum(h.confidenceLower, 1)} &ndash; {safeNum(h.confidenceUpper, 1)}</td>
                      <td className="py-1.5 px-2 text-center">
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold" style={{ backgroundColor: `${getPeriodColor(h.periodClass)}20`, color: getPeriodColor(h.periodClass) }}>
                          {h.periodClass}
                        </span>
                      </td>
                      <td className={`py-1.5 px-2 text-right font-bold ${h.deviationFromBaseline > 10 ? "text-red-400" : h.deviationFromBaseline < -10 ? "text-green-400" : "text-[#94a3b8]"}`}>
                        {h.deviationFromBaseline > 0 ? "+" : ""}{safeNum(h.deviationFromBaseline)}%
                        {h.isAnomaly && <AlertTriangle className="w-3 h-3 inline ml-1 text-red-400" />}
                      </td>
                      <td className="py-1.5 px-2 text-right" style={{ color: MODEL_COLORS.pattern }}>{safeNum(h.modelPredictions.pattern, 1)}</td>
                      <td className="py-1.5 px-2 text-right" style={{ color: MODEL_COLORS.holtWinters }}>{safeNum(h.modelPredictions.holtWinters, 1)}</td>
                      <td className="py-1.5 px-2 text-right" style={{ color: MODEL_COLORS.gradientBoosting }}>{safeNum(h.modelPredictions.gradientBoosting, 1)}</td>
                      <td className="py-1.5 px-2 text-right" style={{ color: MODEL_COLORS.randomForest }}>{safeNum(h.modelPredictions.randomForest, 1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ══════ MODEL PERFORMANCE TAB ══════ */}
      {activeTab === "models" && diag && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <StatCard label="Overall MAE" value={diag.overallMAE != null ? safeNum(diag.overallMAE, 2) : "N/A"} subtext="Mean Absolute Error (PCU)" icon={<Target className="w-5 h-5" />} color="#f59e0b" />
            <StatCard label="Overall R&sup2;" value={diag.overallR2 != null ? safeNum(diag.overallR2, 3) : "N/A"} subtext="Coefficient of Determination" icon={<BarChart3 className="w-5 h-5" />} color="#0ea5e9" />
            <StatCard label="Confidence Score" value={`${safeNum(diag.confidenceScore)}%`} subtext={`${diag.dataPoints.toLocaleString()} training samples`} icon={<Shield className="w-5 h-5" />} color={getConfidenceColor(diag.confidenceScore)} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {Object.entries(diag.models).map(([key, model]) => (
              <ModelCard key={key} modelKey={key} model={model} />
            ))}
          </div>

          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-5">
            <h4 className="text-[#f0f4f8] font-bold mb-2 flex items-center gap-2">
              <GitBranch className="w-5 h-5 text-[#0ea5e9]" />
              Ensemble Method: {diag.ensembleMethod}
            </h4>
            <p className="text-[#94a3b8] text-sm leading-relaxed">
              The final prediction at each time step is calculated as a weighted average of all model outputs.
              Weights are determined by the inverse of each model&apos;s Mean Absolute Error (MAE) on the validation set.
              Models with lower error receive higher weight, ensuring the most accurate model for this junction
              dominates the prediction while still benefiting from ensemble diversity and robustness.
            </p>
          </div>
        </div>
      )}

      {/* ══════ DIRECTIONS TAB ══════ */}
      {activeTab === "directions" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {DIRECTIONS.map(dir => {
              const dirData = hourly.map(h => h.directions?.[dir]?.predictedPCU ?? 0);
              const avg = dirData.length > 0 ? dirData.reduce((a, b) => a + b, 0) / dirData.length : 0;
              const peak = Math.max(...dirData, 0);
              const ratio = hourly[0]?.directions?.[dir]?.ratio ?? 0.25;
              return (
                <div key={dir} className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4">
                  <div className="flex items-center gap-2 mb-2">
                    <div className="p-1.5 rounded-lg" style={{ backgroundColor: `${DIR_COLORS[dir]}20` }}>
                      <span style={{ color: DIR_COLORS[dir] }}>{DIR_ICONS[dir]}</span>
                    </div>
                    <span className="text-[#f0f4f8] font-bold text-sm">{dir}</span>
                    <span className="text-[#64748b] text-xs ml-auto">{(ratio * 100).toFixed(0)}% share</span>
                  </div>
                  <div className="text-2xl font-bold" style={{ color: DIR_COLORS[dir] }}>{safeNum(avg, 1)}</div>
                  <div className="text-[10px] text-[#64748b]">Avg PCU &bull; Peak: {safeNum(peak, 1)}</div>
                </div>
              );
            })}
          </div>

          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
            <h3 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-[#0ea5e9]" /> Direction-Wise Forecast
            </h3>
            <DirectionChart hourly={hourly} />
          </div>

          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
            <h3 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2">
              <Layers className="w-5 h-5 text-[#0ea5e9]" /> Direction Balance Over Time
            </h3>
            <DirectionStackedChart hourly={hourly} />
          </div>
        </div>
      )}

      {/* ══════ VEHICLE TYPES TAB ══════ */}
      {activeTab === "vehicles" && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
            {Object.keys(VTYPE_COLORS).map(vt => {
              const avgCount = hourly.length > 0
                ? hourly.reduce((s, h) => s + (h.vehicleTypes?.[vt]?.estimatedCount ?? 0), 0) / hourly.length
                : 0;
              const ratio = hourly[0]?.vehicleTypes?.[vt]?.ratio ?? 0;
              return (
                <div key={vt} className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-3 text-center">
                  <span className="text-2xl">{VTYPE_ICONS[vt] || "🚙"}</span>
                  <div className="text-sm font-bold mt-1" style={{ color: VTYPE_COLORS[vt] }}>{safeNum(avgCount)}</div>
                  <div className="text-[10px] text-[#94a3b8] capitalize">{vt}</div>
                  <div className="text-[9px] text-[#64748b]">{(ratio * 100).toFixed(1)}%</div>
                </div>
              );
            })}
          </div>

          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
            <h3 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2">
              <Car className="w-5 h-5 text-[#0ea5e9]" /> Predicted Vehicle Type Distribution
            </h3>
            <VehiclePie hourly={hourly} />
          </div>

          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
            <h3 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-[#0ea5e9]" /> Vehicle Type Forecast Over Time
            </h3>
            <VehicleTypeChart hourly={hourly} />
          </div>
        </div>
      )}

      {/* ══════ EXPLAIN AI TAB ══════ */}
      {activeTab === "explain" && data.systemExplanation && (
        <SystemExplanationPanel explanation={data.systemExplanation} />
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// COMPONENT: Stat Card
// ════════════════════════════════════════════════════════════════════════════

function StatCard({ icon, label, value, subtext, color }: { icon: React.ReactNode; label: string; value: string | number; subtext?: string; color: string }) {
  return (
    <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4">
      <div className="flex items-center gap-2 mb-2">
        <div className="p-1.5 rounded-lg" style={{ backgroundColor: `${color}20` }}>
          <span style={{ color }}>{icon}</span>
        </div>
        <span className="text-[#94a3b8] text-xs">{label}</span>
      </div>
      <div className="text-2xl font-bold" style={{ color }}>{value}</div>
      {subtext && <div className="text-[10px] text-[#64748b] mt-0.5">{subtext}</div>}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// COMPONENT: Forecast Chart (SVG bar chart with confidence band)
// ════════════════════════════════════════════════════════════════════════════

function ForecastChart({ hourly }: { hourly: HourlyDetail[] }) {
  if (hourly.length === 0) return <div className="text-[#94a3b8] text-center py-8">No forecast data</div>;

  const maxVal = Math.max(...hourly.map(h => h.confidenceUpper), ...hourly.map(h => h.predictedPCU), 1);
  const W = 900, H = 280, PAD_L = 45, PAD_R = 10, PAD_T = 15, PAD_B = 40;
  const chartW = W - PAD_L - PAD_R;
  const chartH = H - PAD_T - PAD_B;
  const barW = Math.max(2, chartW / hourly.length - 2);

  const x = (i: number) => PAD_L + (i / hourly.length) * chartW + barW / 2;
  const y = (v: number) => PAD_T + chartH - (v / maxVal) * chartH;

  const bandUpper = hourly.map((h, i) => `${i === 0 ? "M" : "L"} ${x(i)} ${y(h.confidenceUpper)}`).join(" ");
  const bandLower = [...hourly].reverse().map((h, i) => `L ${x(hourly.length - 1 - i)} ${y(h.confidenceLower)}`).join(" ");

  return (
    <svg width={W} height={H} className="w-full" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
      {[0, 0.25, 0.5, 0.75, 1].map(frac => {
        const yPos = PAD_T + chartH * (1 - frac);
        return (
          <g key={frac}>
            <line x1={PAD_L} y1={yPos} x2={W - PAD_R} y2={yPos} stroke="#1e3a5f" strokeWidth={0.5} />
            <text x={PAD_L - 5} y={yPos + 3} fill="#64748b" fontSize={9} textAnchor="end">{safeNum(maxVal * frac)}</text>
          </g>
        );
      })}
      <path d={`${bandUpper} ${bandLower} Z`} fill="#0ea5e9" fillOpacity={0.08} />
      {hourly.map((h, i) => {
        const barH = (h.predictedPCU / maxVal) * chartH;
        return (
          <g key={i}>
            <rect x={x(i) - barW / 2} y={y(h.predictedPCU)} width={barW} height={Math.max(1, barH)} rx={1} fill={getPeriodColor(h.periodClass)} fillOpacity={h.isAnomaly ? 1 : 0.7} />
            <line x1={x(i)} y1={y(h.confidenceUpper)} x2={x(i)} y2={y(h.confidenceLower)} stroke="#0ea5e9" strokeWidth={0.5} strokeOpacity={0.4} />
          </g>
        );
      })}
      {hourly.map((h, i) => {
        if (hourly.length > 30 && i % 3 !== 0) return null;
        if (hourly.length > 50 && i % 6 !== 0) return null;
        const timeStr = h.targetTime.split(" ")[1]?.substring(0, 5) || `+${h.hour}h`;
        return (
          <text key={i} x={x(i)} y={H - 8} fill="#64748b" fontSize={8} textAnchor="middle" transform={`rotate(-45, ${x(i)}, ${H - 8})`}>
            {timeStr}
          </text>
        );
      })}
      <text x={12} y={PAD_T + chartH / 2} fill="#94a3b8" fontSize={10} textAnchor="middle" transform={`rotate(-90, 12, ${PAD_T + chartH / 2})`}>
        PCU
      </text>
    </svg>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// COMPONENT: Model Comparison Chart (line overlay)
// ════════════════════════════════════════════════════════════════════════════

function ModelComparisonChart({ hourly }: { hourly: HourlyDetail[] }) {
  if (hourly.length === 0) return <div className="text-[#94a3b8] text-center py-8">No data</div>;

  const allVals = hourly.flatMap(h => [h.modelPredictions.pattern, h.modelPredictions.holtWinters, h.modelPredictions.gradientBoosting, h.modelPredictions.randomForest, h.predictedPCU]);
  const maxVal = Math.max(...allVals.filter(v => v > 0), 1);
  const W = 900, H = 240, PAD_L = 45, PAD_R = 10, PAD_T = 15, PAD_B = 30;
  const chartW = W - PAD_L - PAD_R;
  const chartH = H - PAD_T - PAD_B;

  const x = (i: number) => PAD_L + (i / Math.max(hourly.length - 1, 1)) * chartW;
  const y = (v: number) => PAD_T + chartH - (Math.max(0, v) / maxVal) * chartH;

  const makeLine = (vals: number[]) => vals.map((v, i) => `${i === 0 ? "M" : "L"} ${x(i)} ${y(v)}`).join(" ");

  const lines = [
    { key: "pattern", vals: hourly.map(h => h.modelPredictions.pattern), color: MODEL_COLORS.pattern, label: "Pattern" },
    { key: "hw", vals: hourly.map(h => h.modelPredictions.holtWinters), color: MODEL_COLORS.holtWinters, label: "Holt-Winters" },
    { key: "gbr", vals: hourly.map(h => h.modelPredictions.gradientBoosting), color: MODEL_COLORS.gradientBoosting, label: "Gradient Boost" },
    { key: "rf", vals: hourly.map(h => h.modelPredictions.randomForest), color: MODEL_COLORS.randomForest, label: "Random Forest" },
    { key: "ensemble", vals: hourly.map(h => h.predictedPCU), color: "#f0f4f8", label: "Ensemble (Final)" },
  ];

  return (
    <div>
      <svg width={W} height={H} className="w-full" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
        {[0, 0.25, 0.5, 0.75, 1].map(frac => {
          const yPos = PAD_T + chartH * (1 - frac);
          return <line key={frac} x1={PAD_L} y1={yPos} x2={W - PAD_R} y2={yPos} stroke="#1e3a5f" strokeWidth={0.5} />;
        })}
        {lines.map(l => (
          <path key={l.key} d={makeLine(l.vals)} fill="none" stroke={l.color} strokeWidth={l.key === "ensemble" ? 2.5 : 1.5} strokeOpacity={l.key === "ensemble" ? 1 : 0.6} />
        ))}
      </svg>
      <div className="flex flex-wrap gap-4 mt-2 justify-center">
        {lines.map(l => (
          <div key={l.key} className="flex items-center gap-1.5 text-xs">
            <span className="w-4 h-0.5 rounded inline-block" style={{ backgroundColor: l.color, height: l.key === "ensemble" ? 3 : 2 }} />
            <span className="text-[#94a3b8]">{l.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// COMPONENT: Direction Chart (multi-line)
// ════════════════════════════════════════════════════════════════════════════

function DirectionChart({ hourly }: { hourly: HourlyDetail[] }) {
  if (hourly.length === 0) return <div className="text-[#94a3b8] text-center py-8">No data</div>;

  const allVals = hourly.flatMap(h => DIRECTIONS.map(d => h.directions?.[d]?.predictedPCU ?? 0));
  const maxVal = Math.max(...allVals, 1);
  const W = 900, H = 220, PAD_L = 45, PAD_R = 10, PAD_T = 10, PAD_B = 25;
  const chartW = W - PAD_L - PAD_R;
  const chartH = H - PAD_T - PAD_B;

  const x = (i: number) => PAD_L + (i / Math.max(hourly.length - 1, 1)) * chartW;
  const y = (v: number) => PAD_T + chartH - (v / maxVal) * chartH;

  return (
    <div>
      <svg width={W} height={H} className="w-full" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
        {DIRECTIONS.map(dir => {
          const vals = hourly.map(h => h.directions?.[dir]?.predictedPCU ?? 0);
          const path = vals.map((v, i) => `${i === 0 ? "M" : "L"} ${x(i)} ${y(v)}`).join(" ");
          return <path key={dir} d={path} fill="none" stroke={DIR_COLORS[dir]} strokeWidth={2} strokeOpacity={0.8} />;
        })}
      </svg>
      <div className="flex gap-4 justify-center mt-2">
        {DIRECTIONS.map(d => (
          <div key={d} className="flex items-center gap-1.5 text-xs">
            <span className="w-3 h-0.5 rounded" style={{ backgroundColor: DIR_COLORS[d] }} />
            <span style={{ color: DIR_COLORS[d] }}>{d}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// COMPONENT: Direction Stacked Chart
// ════════════════════════════════════════════════════════════════════════════

function DirectionStackedChart({ hourly }: { hourly: HourlyDetail[] }) {
  if (hourly.length === 0) return <div className="text-[#94a3b8] text-center py-8">No data</div>;

  const maxVal = Math.max(...hourly.map(h => h.predictedPCU), 1);
  const W = 900, H = 180, PAD_L = 45, PAD_R = 10, PAD_T = 10, PAD_B = 5;
  const chartW = W - PAD_L - PAD_R;
  const chartH = H - PAD_T - PAD_B;
  const barW = Math.max(2, chartW / hourly.length - 1);

  return (
    <svg width={W} height={H} className="w-full" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
      {hourly.map((h, i) => {
        const xPos = PAD_L + (i / hourly.length) * chartW;
        let yOffset = 0;
        return (
          <g key={i}>
            {DIRECTIONS.map(dir => {
              const val = h.directions?.[dir]?.predictedPCU ?? 0;
              const segH = (val / maxVal) * chartH;
              const segY = PAD_T + chartH - yOffset - segH;
              yOffset += segH;
              return (
                <rect key={dir} x={xPos} y={segY} width={barW} height={Math.max(0.5, segH)} fill={DIR_COLORS[dir]} fillOpacity={0.7} />
              );
            })}
          </g>
        );
      })}
    </svg>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// COMPONENT: Vehicle Pie Chart
// ════════════════════════════════════════════════════════════════════════════

function VehiclePie({ hourly }: { hourly: HourlyDetail[] }) {
  const types = Object.keys(VTYPE_COLORS);
  const totals: Record<string, number> = {};
  for (const vt of types) {
    totals[vt] = hourly.reduce((s, h) => s + (h.vehicleTypes?.[vt]?.estimatedCount ?? 0), 0);
  }
  const grandTotal = Object.values(totals).reduce((a, b) => a + b, 0);
  if (grandTotal === 0) return <div className="text-[#94a3b8] text-center py-4">No vehicle type data</div>;

  const size = 200;
  const r = 80;
  let cumAngle = 0;
  const slices = types.filter(t => totals[t] > 0).map(type => {
    const frac = totals[type] / grandTotal;
    const startAngle = cumAngle;
    cumAngle += frac * 2 * Math.PI;
    const endAngle = cumAngle;
    const largeArc = frac > 0.5 ? 1 : 0;
    const x1 = size / 2 + r * Math.cos(startAngle - Math.PI / 2);
    const y1 = size / 2 + r * Math.sin(startAngle - Math.PI / 2);
    const x2 = size / 2 + r * Math.cos(endAngle - Math.PI / 2);
    const y2 = size / 2 + r * Math.sin(endAngle - Math.PI / 2);
    return { type, frac, x1, y1, x2, y2, largeArc, color: VTYPE_COLORS[type] || "#6b7280" };
  });

  return (
    <div className="flex flex-col md:flex-row items-center gap-6">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {slices.map(s => (
          <path key={s.type} d={`M ${size / 2} ${size / 2} L ${s.x1} ${s.y1} A ${r} ${r} 0 ${s.largeArc} 1 ${s.x2} ${s.y2} Z`}
            fill={s.color} fillOpacity={0.8} stroke="#0f2847" strokeWidth={2} />
        ))}
      </svg>
      <div className="space-y-1.5">
        {types.filter(t => totals[t] > 0).map(t => (
          <div key={t} className="flex items-center justify-between gap-4 text-xs min-w-[180px]">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-sm" style={{ backgroundColor: VTYPE_COLORS[t] }} />
              <span className="text-[#94a3b8]">{VTYPE_ICONS[t]} {t}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[#f0f4f8] font-bold">{totals[t].toLocaleString()}</span>
              <span className="text-[#64748b]">({(totals[t] / grandTotal * 100).toFixed(1)}%)</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// COMPONENT: Vehicle Type Chart (stacked bars over time)
// ════════════════════════════════════════════════════════════════════════════

function VehicleTypeChart({ hourly }: { hourly: HourlyDetail[] }) {
  if (hourly.length === 0) return <div className="text-[#94a3b8] text-center py-8">No data</div>;

  const types = Object.keys(VTYPE_COLORS);
  const maxVal = Math.max(...hourly.map(h => types.reduce((s, t) => s + (h.vehicleTypes?.[t]?.estimatedCount ?? 0), 0)), 1);
  const W = 900, H = 200, PAD_L = 45, PAD_R = 10, PAD_T = 10, PAD_B = 5;
  const chartW = W - PAD_L - PAD_R;
  const chartH = H - PAD_T - PAD_B;
  const barW = Math.max(2, chartW / hourly.length - 1);

  return (
    <svg width={W} height={H} className="w-full" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
      {hourly.map((h, i) => {
        const xPos = PAD_L + (i / hourly.length) * chartW;
        let yOffset = 0;
        return (
          <g key={i}>
            {types.map(t => {
              const cnt = h.vehicleTypes?.[t]?.estimatedCount ?? 0;
              const segH = (cnt / maxVal) * chartH;
              const segY = PAD_T + chartH - yOffset - segH;
              yOffset += segH;
              return <rect key={t} x={xPos} y={segY} width={barW} height={Math.max(0, segH)} fill={VTYPE_COLORS[t]} fillOpacity={0.7} />;
            })}
          </g>
        );
      })}
    </svg>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// COMPONENT: Model Performance Card
// ════════════════════════════════════════════════════════════════════════════

function ModelCard({ modelKey, model }: { modelKey: string; model: ModelDiagnostic }) {
  const [expanded, setExpanded] = useState(false);
  const statusColor = model.status === "active" ? "#22c55e" : "#eab308";

  return (
    <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-5">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg" style={{ backgroundColor: `${MODEL_COLORS[modelKey] || "#6b7280"}20` }}>
            <span style={{ color: MODEL_COLORS[modelKey] || "#6b7280" }}>
              {MODEL_ICONS[modelKey] || <Brain className="w-5 h-5" />}
            </span>
          </div>
          <div>
            <h4 className="text-[#f0f4f8] font-bold text-sm">{model.type}</h4>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: statusColor }} />
              <span className="text-[10px]" style={{ color: statusColor }}>{model.status === "active" ? "Active" : "Insufficient Data"}</span>
            </div>
          </div>
        </div>
        <div className="text-right">
          <div className="text-lg font-bold" style={{ color: MODEL_COLORS[modelKey] || "#6b7280" }}>
            {safeNum((model.weight) * 100)}%
          </div>
          <div className="text-[9px] text-[#64748b]">weight</div>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2 mb-3">
        <div className="bg-[#1a3a5c]/40 rounded-lg p-2 text-center">
          <div className="text-[9px] text-[#64748b]">MAE</div>
          <div className="text-sm font-bold text-[#f0f4f8]">{model.mae != null ? safeNum(model.mae, 2) : "–"}</div>
        </div>
        <div className="bg-[#1a3a5c]/40 rounded-lg p-2 text-center">
          <div className="text-[9px] text-[#64748b]">RMSE</div>
          <div className="text-sm font-bold text-[#f0f4f8]">{model.rmse != null ? safeNum(model.rmse, 2) : "–"}</div>
        </div>
        <div className="bg-[#1a3a5c]/40 rounded-lg p-2 text-center">
          <div className="text-[9px] text-[#64748b]">R&sup2;</div>
          <div className="text-sm font-bold" style={{ color: (model.r2 ?? 0) > 0.7 ? "#22c55e" : (model.r2 ?? 0) > 0.3 ? "#eab308" : "#ef4444" }}>
            {model.r2 != null ? safeNum(model.r2, 3) : "–"}
          </div>
        </div>
      </div>

      <p className="text-[#94a3b8] text-xs leading-relaxed">{model.description}</p>

      {model.featureImportance && (
        <div className="mt-3">
          <button onClick={() => setExpanded(!expanded)} className="flex items-center gap-1 text-xs text-[#0ea5e9] hover:text-[#0ea5e9]/80">
            {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            Feature Importance
          </button>
          {expanded && (
            <div className="mt-2 space-y-1">
              {Object.entries(model.featureImportance)
                .sort(([, a], [, b]) => b - a)
                .map(([feat, imp]) => (
                  <div key={feat} className="flex items-center gap-2 text-[10px]">
                    <span className="text-[#94a3b8] w-24 truncate">{feat}</span>
                    <div className="flex-1 bg-[#1a3a5c] rounded-full h-1.5 overflow-hidden">
                      <div className="h-full rounded-full bg-[#0ea5e9]" style={{ width: `${imp * 100}%` }} />
                    </div>
                    <span className="text-[#64748b] w-10 text-right">{(imp * 100).toFixed(1)}%</span>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ════════════════════════════════════════════════════════════════════════════
// COMPONENT: System Explanation Panel
// ════════════════════════════════════════════════════════════════════════════

const EXPLAIN_ICONS: Record<string, React.ReactNode> = {
  calendar: <Calendar className="w-6 h-6" />,
  waves: <Waves className="w-6 h-6" />,
  brain: <Brain className="w-6 h-6" />,
  trees: <TreePine className="w-6 h-6" />,
};

const EXPLAIN_COLORS = ["#8b5cf6", "#06b6d4", "#f59e0b", "#22c55e"];

function SystemExplanationPanel({ explanation, onClose }: { explanation: SystemExplanation; onClose?: () => void }) {
  return (
    <div className="bg-gradient-to-br from-[#0f2847] to-[#0a1e38] border border-[#1e3a5f] rounded-xl p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-bold text-[#f0f4f8] flex items-center gap-3">
            <BookOpen className="w-6 h-6 text-[#0ea5e9]" />
            {explanation.title}
          </h2>
          <p className="text-[#94a3b8] mt-2 leading-relaxed text-sm max-w-3xl">
            {explanation.overview}
          </p>
        </div>
        {onClose && (
          <button onClick={onClose} className="text-[#64748b] hover:text-[#f0f4f8] text-lg px-2">&times;</button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {explanation.models.map((model, i) => (
          <div key={model.name} className="bg-[#1a3a5c]/30 border border-[#1e3a5f] rounded-xl p-5">
            <div className="flex items-center gap-3 mb-3">
              <div className="p-2.5 rounded-xl" style={{ backgroundColor: `${EXPLAIN_COLORS[i]}15` }}>
                <span style={{ color: EXPLAIN_COLORS[i] }}>{EXPLAIN_ICONS[model.icon] || <Brain className="w-6 h-6" />}</span>
              </div>
              <div>
                <h4 className="text-[#f0f4f8] font-bold">{model.name}</h4>
                <span className="text-[9px] px-2 py-0.5 rounded-full font-bold" style={{ backgroundColor: `${EXPLAIN_COLORS[i]}20`, color: EXPLAIN_COLORS[i] }}>
                  Model {i + 1}
                </span>
              </div>
            </div>
            <p className="text-[#94a3b8] text-xs leading-relaxed">{model.description}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-[#1a3a5c]/30 border border-[#1e3a5f] rounded-xl p-5">
          <h4 className="text-[#f0f4f8] font-bold mb-2 flex items-center gap-2">
            <GitBranch className="w-5 h-5 text-[#0ea5e9]" /> Ensemble Averaging
          </h4>
          <p className="text-[#94a3b8] text-xs leading-relaxed">{explanation.ensembleMethod}</p>
        </div>
        <div className="bg-[#1a3a5c]/30 border border-[#1e3a5f] rounded-xl p-5">
          <h4 className="text-[#f0f4f8] font-bold mb-2 flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#0ea5e9]" /> Confidence Intervals
          </h4>
          <p className="text-[#94a3b8] text-xs leading-relaxed">{explanation.confidenceInterval}</p>
        </div>
      </div>

      <div className="bg-[#1a3a5c]/30 border border-[#1e3a5f] rounded-xl p-5">
        <h4 className="text-[#f0f4f8] font-bold mb-2 flex items-center gap-2">
          <Info className="w-5 h-5 text-[#0ea5e9]" /> Data Requirements &amp; Accuracy Scaling
        </h4>
        <p className="text-[#94a3b8] text-xs leading-relaxed">{explanation.dataRequirements}</p>
      </div>
    </div>
  );
}
