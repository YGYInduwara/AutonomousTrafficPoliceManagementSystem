"use client";

import { useState, useEffect, useMemo } from "react";
import { LoadingSpinner } from "../components/LoadingSpinner";
import { StatsCard } from "../components/StatsCard";
import { JunctionCard } from "../components/JunctionCard";
import { AlertBanner, IAlert } from "../components/AlertBanner";
import { TrafficChart } from "../components/TrafficChart";
import { JunctionGeoTopologyMap } from "../components/JunctionGeoTopologyMap";
import {
  GitBranch,
  Car,
  AlertTriangle,
  Settings,
  Plus,
  Play,
  BarChart3,
} from "lucide-react";

export default function DashboardPage() {
  const [junctions, setJunctions] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<IAlert[]>([]);
  const [loading, setLoading] = useState(true);
  const [initialLoad, setInitialLoad] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [chartData, setChartData] = useState<any[]>([]);
  const [vehicleCount, setVehicleCount] = useState(0);
  const [selectedMapJunction, setSelectedMapJunction] = useState<string | null>(null);
  const [selectedMapEdge, setSelectedMapEdge] = useState<string | null>(null);

  useEffect(() => {
    const fetchData = async (isRefresh = false) => {
      try {
        // Only show loading spinner on initial load, not on refresh
        if (!isRefresh) {
          setLoading(true);
        }
        setError(null);

        // Fetch junctions
        const junctionsRes = await fetch("/api/traffic/junctions");
        if (!junctionsRes.ok) throw new Error("Failed to fetch junctions");
        const junctionsData = await junctionsRes.json();
        setJunctions(junctionsData.data || []);

        // Fetch active alerts
        const alertsRes = await fetch("/api/traffic/alerts?status=ACTIVE");
        if (!alertsRes.ok) throw new Error("Failed to fetch alerts");
        const alertsData = await alertsRes.json();
        setAlerts(alertsData.data || []);

        // Fetch vehicle counts for chart
        const today = new Date();
        const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());
        const vehiclesRes = await fetch(
          `/api/traffic/vehicle-count/history?from=${startOfDay.toISOString()}&to=${new Date().toISOString()}`
        );
        if (vehiclesRes.ok) {
          const vehiclesData = await vehiclesRes.json();
          if (vehiclesData.data) {
            // Group by hour
            const hourlyData: Record<number, number> = {};
            vehiclesData.data.forEach((vc: any) => {
              const hour = new Date(vc.timestamp).getHours();
              hourlyData[hour] = (hourlyData[hour] || 0) + vc.count;
            });

            const chartDataPoints = Array.from({ length: 24 }, (_, i) => ({
              hour: `${i}:00`,
              count: hourlyData[i] || 0,
            }));
            setChartData(chartDataPoints);

            // Total vehicle count
            const totalCount = vehiclesData.data.reduce((sum: number, vc: any) => sum + vc.count, 0);
            setVehicleCount(totalCount);
          }
        }

        setLoading(false);
        setInitialLoad(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unknown error");
        setLoading(false);
        setInitialLoad(false);
      }
    };

    fetchData(false); // Initial load
    const interval = setInterval(() => fetchData(true), 30000); // Refresh every 30 seconds (quieter refresh)
    return () => clearInterval(interval);
  }, []);

  const handleAckowledgeAlert = async (id: string) => {
    try {
      const res = await fetch("/api/traffic/alerts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status: "ACKNOWLEDGED" }),
      });

      if (res.ok) {
        setAlerts((prev) => prev.filter((alert) => alert._id !== id));
      }
    } catch (error) {
      console.error("Failed to acknowledge alert:", error);
    }
  };

  const handleResolveAlert = async (id: string) => {
    try {
      const res = await fetch("/api/traffic/alerts", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, status: "RESOLVED" }),
      });

      if (res.ok) {
        setAlerts((prev) => prev.filter((alert) => alert._id !== id));
      }
    } catch (error) {
      console.error("Failed to resolve alert:", error);
    }
  };

  const mapConnections = useMemo(
    () => junctions.flatMap((junction) =>
      (junction.connectedJunctions || []).map((connection: any) => ({
        fromJunctionId: junction.junctionId,
        fromJunctionName: junction.name,
        toJunctionId: connection.junctionId,
        direction: connection.direction,
        distance: connection.distance,
        estimatedTravelTime: connection.estimatedTravelTime,
      }))
    ),
    [junctions]
  );

  if (initialLoad) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <LoadingSpinner text="Loading dashboard..." />
      </div>
    );
  }

  const activeJunctionsCount = junctions.filter((j) => j.status === "ACTIVE").length;
  const systemMode = junctions.length > 0 ? junctions[0].mode : "N/A";

  return (
    <div className="space-y-6">
      {/* Page Title */}
      <div className="rounded-2xl border border-[#1e3a5f] bg-gradient-to-r from-[#0f2847]/80 via-[#12335c]/70 to-[#0f2847]/80 p-5">
        <h1 className="text-3xl font-bold text-[#f0f4f8]">Dashboard</h1>
        <p className="text-[#94a3b8] mt-2">Real-time traffic management overview</p>
      </div>

      {error && (
        <div className="bg-[#ef4444]/20 border border-[#ef4444] rounded-lg p-4 text-[#ef4444]">
          {error}
        </div>
      )}

      {/* Stats Cards Row */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatsCard
          title="Active Junctions"
          value={`${activeJunctionsCount}/${junctions.length}`}
          icon={<GitBranch className="w-6 h-6" />}
          trend={activeJunctionsCount === junctions.length ? "STABLE" : "DOWN"}
        />
        <StatsCard
          title="Vehicles (Last Hour)"
          value={vehicleCount}
          icon={<Car className="w-6 h-6" />}
          color="#06b6d4"
        />
        <StatsCard
          title="Active Alerts"
          value={alerts.length}
          icon={<AlertTriangle className="w-6 h-6" />}
          color={alerts.length > 0 ? "#ef4444" : "#22c55e"}
        />
        <StatsCard
          title="System Mode"
          value={systemMode}
          icon={<Settings className="w-6 h-6" />}
          color="#0ea5e9"
        />
      </div>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-3 bg-[#0f2847] border border-[#1e3a5f] rounded-xl overflow-hidden">
          <div className="p-4 border-b border-[#1e3a5f] flex items-center justify-between gap-3">
            <div>
              <h3 className="text-[#f0f4f8] font-bold">Live Network Map</h3>
              <p className="text-[#94a3b8] text-sm mt-1">Real junction coordinates and active network topology.</p>
            </div>
            <a href="/traffic/map" className="text-[#0ea5e9] hover:underline text-sm whitespace-nowrap">
              Open full map →
            </a>
          </div>
          {junctions.length > 0 ? (
            <JunctionGeoTopologyMap
              junctions={junctions}
              connections={mapConnections}
              edgeCongestion={{}}
              selectedJunction={selectedMapJunction}
              selectedEdge={selectedMapEdge}
              onSelectJunction={setSelectedMapJunction}
              onSelectEdge={setSelectedMapEdge}
            />
          ) : (
            <div className="h-96 flex items-center justify-center p-6 text-center text-[#94a3b8]">
              No live junction data available yet. Add junctions to render the network map.
            </div>
          )}
        </div>

        {/* Junction Status - col-span-2 */}
        <div className="lg:col-span-2 bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
          <h3 className="text-[#f0f4f8] font-bold mb-4">Junction Status</h3>
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {junctions.length === 0 ? (
              <p className="text-[#94a3b8] text-sm text-center py-8">No junctions yet</p>
            ) : (
              junctions.map((junction) => (
                <div
                  key={junction.junctionId}
                  className="bg-[#1a3a5c] p-3 rounded-lg border border-[#1e3a5f] hover:border-[#0ea5e9]/50 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-[#f0f4f8] font-semibold text-sm">{junction.name}</p>
                      <p className="text-[#94a3b8] text-xs">{junction.junctionId}</p>
                    </div>
                    <div
                      className={`w-3 h-3 rounded-full ${
                        junction.status === "ACTIVE" ? "bg-[#22c55e]" : "bg-[#ef4444]"
                      }`}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Traffic Chart */}
      <div className="w-full">
        <TrafficChart
          data={chartData}
          type="line"
          title="Today's Traffic Overview"
          xKey="hour"
          yKeys={[{ key: "count", color: "#0ea5e9", name: "Vehicles" }]}
          height={300}
        />
      </div>

      {/* Junctions Grid */}
      {junctions.length > 0 && (
        <div>
          <h2 className="text-xl font-bold text-[#f0f4f8] mb-4">Junctions</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {junctions.slice(0, 6).map((junction) => (
              <JunctionCard key={junction.junctionId} junction={junction} />
            ))}
          </div>
          {junctions.length > 6 && (
            <a
              href="/traffic/junctions"
              className="mt-4 inline-block text-[#0ea5e9] hover:underline text-sm font-medium"
            >
              View All Junctions →
            </a>
          )}
        </div>
      )}

      {/* Recent Alerts */}
      {alerts.length > 0 && (
        <div>
          <h2 className="text-xl font-bold text-[#f0f4f8] mb-4">Recent Alerts</h2>
          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {alerts.slice(0, 10).map((alert) => (
                <AlertBanner
                  key={alert._id}
                  alert={alert}
                  onAcknowledge={handleAckowledgeAlert}
                  onResolve={handleResolveAlert}
                />
              ))}
            </div>
            <a href="/traffic/alerts" className="mt-4 inline-block text-[#0ea5e9] hover:underline text-sm font-medium">
              View All Alerts →
            </a>
          </div>
        </div>
      )}

      {/* Quick Actions */}
      <div>
        <h2 className="text-xl font-bold text-[#f0f4f8] mb-4">Quick Actions</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          <a
            href="/traffic/junctions"
            className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4 md:p-6 hover:border-[#0ea5e9]/50 transition-all text-center group hover:scale-[1.02]"
          >
            <Plus className="w-8 h-8 text-[#0ea5e9] mx-auto mb-2 group-hover:scale-110 transition-transform" />
            <p className="text-[#f0f4f8] font-semibold text-sm">Add Junction</p>
          </a>
          <a
            href="/traffic/simulation"
            className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4 md:p-6 hover:border-[#0ea5e9]/50 transition-all text-center group hover:scale-[1.02]"
          >
            <Play className="w-8 h-8 text-[#8b5cf6] mx-auto mb-2 group-hover:scale-110 transition-transform" />
            <p className="text-[#f0f4f8] font-semibold text-sm">Simulation</p>
          </a>
          <a
            href="/traffic/analytics"
            className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4 md:p-6 hover:border-[#0ea5e9]/50 transition-all text-center group hover:scale-[1.02]"
          >
            <BarChart3 className="w-8 h-8 text-[#06b6d4] mx-auto mb-2 group-hover:scale-110 transition-transform" />
            <p className="text-[#f0f4f8] font-semibold text-sm">Analytics</p>
          </a>
        </div>
      </div>
    </div>
  );
}
