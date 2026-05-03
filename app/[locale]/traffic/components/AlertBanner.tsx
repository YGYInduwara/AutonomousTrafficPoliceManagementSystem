"use client";

import { AlertTriangle, CheckCircle, X } from "lucide-react";
import { formatRelativeTime, getSeverityColor } from "../lib/trafficUtils";

export interface IAlert {
  _id?: string;
  junctionId: string;
  severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  type: string;
  message: string;
  status: "ACTIVE" | "ACKNOWLEDGED" | "RESOLVED";
  createdAt: Date | string;
  acknowledgedAt?: Date | string;
  resolvedAt?: Date | string;
  notifiedPolice?: boolean;
}

interface AlertBannerProps {
  alert: IAlert;
  onAcknowledge?: (id: string) => void;
  onResolve?: (id: string) => void;
}

export function AlertBanner({ alert, onAcknowledge, onResolve }: AlertBannerProps) {
  const severityColor = getSeverityColor(alert.severity);
  const isCritical = alert.severity === "CRITICAL";

  return (
    <div
      className={`border-l-4 rounded-lg p-4 mb-3 flex items-start justify-between ${
        isCritical ? "border-[#ef4444] bg-[#ef4444]/10 animate-pulse" : "border-[#eab308] bg-[#1a3a5c]"
      } border border-[#1e3a5f]`}
      style={{ borderLeftColor: severityColor }}
    >
      <div className="flex gap-3 flex-1">
        <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" style={{ color: severityColor }} />
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span
              className="text-xs font-bold px-2 py-0.5 rounded"
              style={{
                backgroundColor: `${severityColor}20`,
                color: severityColor,
              }}
            >
              {alert.severity}
            </span>
            <span className="text-xs text-[#94a3b8]">{alert.type}</span>
          </div>
          <p className="text-[#f0f4f8] text-sm mb-1">{alert.message}</p>
          <p className="text-[#94a3b8] text-xs">
            {alert.junctionId} • {formatRelativeTime(alert.createdAt)}
          </p>
        </div>
      </div>

      <div className="flex gap-2 ml-4">
        {alert.status === "ACTIVE" &&  onAcknowledge && (
          <button
            onClick={() => onAcknowledge(alert._id || "")}
            className="px-3 py-1 text-xs bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded transition-colors"
          >
            Acknowledge
          </button>
        )}
        {alert.status !== "RESOLVED" && onResolve && (
          <button
            onClick={() => onResolve(alert._id || "")}
            className="px-3 py-1 text-xs bg-[#22c55e] hover:bg-[#22c55e]/80 text-white rounded transition-colors"
          >
            Resolve
          </button>
        )}
      </div>
    </div>
  );
}
