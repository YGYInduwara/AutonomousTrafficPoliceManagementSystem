"use client";

import { useState, useEffect } from "react";
import { IJunction } from "../types/traffic";

export interface JunctionState {
  junction: IJunction | null;
  vehicleCounts: any[];
  loading: boolean;
  error: string | null;
}

export function useJunction(junctionId: string, refreshInterval: number = 5000) {
  const [state, setState] = useState<JunctionState>({
    junction: null,
    vehicleCounts: [],
    loading: true,
    error: null,
  });

  const refresh = async () => {
    try {
      setState((prev) => ({ ...prev, loading: true, error: null }));

      const res = await fetch(`/api/traffic/junctions/${junctionId}`);
      if (!res.ok) throw new Error("Failed to fetch junction");

      const data = await res.json();
      setState((prev) => ({
        ...prev,
        junction: data.data,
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

  const updateJunction = async (updates: Partial<IJunction>) => {
    try {
      const res = await fetch(`/api/traffic/junctions/${junctionId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates),
      });

      if (!res.ok) throw new Error("Failed to update junction");
      await refresh();
    } catch (error) {
      console.error("Update failed:", error);
    }
  };

  useEffect(() => {
    refresh();
    const interval = setInterval(refresh, refreshInterval);
    return () => clearInterval(interval);
  }, [junctionId, refreshInterval]);

  return { ...state, refresh, updateJunction };
}
