"use client";

import { useState, useEffect } from "react";

export interface TrafficDataState {
  junctions: any[];
  vehicleCounts: Record<string, any>;
  alerts: any[];
  loading: boolean;
  error: string | null;
}

const REFRESH_INTERVAL = 10000; // 10 seconds

export function useTrafficData(refreshInterval: number = REFRESH_INTERVAL) {
  const [state, setState] = useState<TrafficDataState>({
    junctions: [],
    vehicleCounts: {},
    alerts: [],
    loading: true,
    error: null,
  });

  const refresh = async () => {
    try {
      setState((prev) => ({ ...prev, loading: true, error: null }));

      const [junctionsRes, alertsRes] = await Promise.all([
        fetch("/api/traffic/junctions"),
        fetch("/api/traffic/alerts?status=ACTIVE"),
      ]);

      if (!junctionsRes.ok || !alertsRes.ok) {
        throw new Error("Failed to fetch data");
      }

      const junctionsData = await junctionsRes.json();
      const alertsData = await alertsRes.json();

      setState((prev) => ({
        ...prev,
        junctions: junctionsData.data || [],
        alerts: alertsData.data || [],
        loading: false,
      }));
    } catch (error) {
      setState((prev) => ({
        ...prev,
        error: error instanceof Error ? error.message : "Unknown error",
        loading: false,
      }));
    }
  };

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, refreshInterval);
    return () => clearInterval(interval);
  }, [refreshInterval]);

  return { ...state, refresh };
}
