"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, X, MapPin, Phone } from "lucide-react";

interface PoliceNotificationModalProps {
  isOpen: boolean;
  onClose: () => void;
  alert: {
    _id: string;
    junctionId: string;
    type: string;
    severity: string;
    message: string;
    details: any;
  } | null;
  junctionName?: string;
  junctionLocation?: { lat: number; lng: number };
  className?: string;
}

export function PoliceNotificationModal({
  isOpen,
  onClose,
  alert,
  junctionName,
  junctionLocation,
  className = ""
}: PoliceNotificationModalProps) {
  const [showDismissReason, setShowDismissReason] = useState(false);
  const [dismissReason, setDismissReason] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (isOpen && alert) {
      // Play alert sound if available
      const audio = new Audio(
        "data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAAB9AAACABAAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj=="
      );
      audio.play().catch(() => {});
    }
  }, [isOpen, alert]);

  const handleNotifyPolice = async () => {
    if (!alert) return;

    setSending(true);
    try {
      const response = await fetch("/api/traffic/police/notify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          alertId: alert._id,
          junctionId: alert.junctionId,
          junctionName,
          severity: alert.severity,
          message: alert.message,
        }),
      });

      if (response.ok) {
        window.alert("Police notification sent successfully");
        onClose();
      }
    } catch (error) {
      console.error("Failed to notify police:", error);
    } finally {
      setSending(false);
    }
  };

  if (!isOpen || !alert) return null;

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case "CRITICAL":
        return "from-red-600 to-red-700 border-red-500";
      case "HIGH":
        return "from-orange-600 to-orange-700 border-orange-500";
      case "MEDIUM":
        return "from-yellow-600 to-yellow-700 border-yellow-500";
      default:
        return "from-blue-600 to-blue-700 border-blue-500";
    }
  };

  return (
    <div className={`fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 ${className}`}>
      {/* Pulsing background animation for critical alerts */}
      {alert.severity === "CRITICAL" && (
        <div className="absolute inset-0 opacity-20 animate-pulse bg-red-500" />
      )}

      {/* Modal */}
      <div
        className={`relative w-full max-w-md bg-gradient-to-b ${getSeverityColor(
          alert.severity
        )} rounded-2xl p-6 border-2 shadow-2xl`}
      >
        {/* Close Button */}
        <button
          onClick={() => {
            setShowDismissReason(true);
          }}
          className="absolute top-4 right-4 p-2 hover:bg-white/10 rounded-lg transition-colors"
        >
          <X className="w-5 h-5 text-white" />
        </button>

        {/* Header */}
        <div className="flex items-center gap-3 mb-6">
          <AlertTriangle className="w-8 h-8 text-white flex-shrink-0" />
          <div>
            <p className="text-white font-bold text-lg">{alert.severity} ALERT</p>
            <p className="text-white/80 text-sm">{alert.type}</p>
          </div>
        </div>

        {/* Alert Details */}
        <div className="space-y-4 mb-6 text-white">
          {/* Junction */}
          <div>
            <p className="text-sm font-semibold text-white/80">JUNCTION</p>
            <p className="text-lg font-bold">{junctionName || alert.junctionId}</p>
          </div>

          {/* Direction/Details */}
          {alert.details?.direction && (
            <div>
              <p className="text-sm font-semibold text-white/80">DIRECTION</p>
              <p className="text-lg font-bold">{alert.details.direction}</p>
            </div>
          )}

          {/* Vehicle Count */}
          {alert.details?.vehicleCount && (
            <div>
              <p className="text-sm font-semibold text-white/80">VEHICLE COUNT</p>
              <p className="text-lg font-bold">{alert.details.vehicleCount} vehicles</p>
            </div>
          )}

          {/* Message */}
          <div>
            <p className="text-sm font-semibold text-white/80">MESSAGE</p>
            <p className="text-sm">{alert.message}</p>
          </div>

          {/* Time */}
          <div>
            <p className="text-sm font-semibold text-white/80">REPORTED</p>
            <p className="text-sm">
              {new Date(alert.details?.createdAt || new Date()).toLocaleString()}
            </p>
          </div>
        </div>

        {/* Google Maps Link */}
        {junctionLocation && (
          <a
            href={`https://maps.google.com/?q=${junctionLocation.lat},${junctionLocation.lng}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-4 py-2 bg-white/20 hover:bg-white/30 rounded-lg text-white font-semibold mb-4 transition-colors w-full justify-center"
          >
            <MapPin className="w-4 h-4" />
            Open in Maps
          </a>
        )}

        {/* Action Buttons */}
        {!showDismissReason ? (
          <div className="grid grid-cols-2 gap-3">
            <button
              onClick={handleNotifyPolice}
              disabled={sending}
              className="px-4 py-3 bg-white text-red-600 font-bold rounded-lg hover:bg-white/90 disabled:opacity-50 transition-colors"
            >
              {sending ? "Sending..." : "🚨 Notify Police"}
            </button>
            <button
              onClick={() => setShowDismissReason(true)}
              className="px-4 py-3 bg-white/20 text-white font-bold rounded-lg hover:bg-white/30 transition-colors border border-white/30"
            >
              Dismiss
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <textarea
              placeholder="Reason for dismissal..."
              value={dismissReason}
              onChange={(e) => setDismissReason(e.target.value)}
              className="w-full px-3 py-2 bg-white/20 border border-white/30 rounded-lg text-white placeholder-white/50 focus:outline-none focus:border-white"
              rows={3}
            />
            <button
              onClick={() => {
                onClose();
                setShowDismissReason(false);
                setDismissReason("");
              }}
              className="w-full px-4 py-2 bg-white/20 text-white font-semibold rounded-lg hover:bg-white/30 transition-colors"
            >
              Confirm Dismissal
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
