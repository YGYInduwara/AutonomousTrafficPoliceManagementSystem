"use client";

import { useRef, useState, useEffect } from "react";
import { useCameraStream } from "../hooks/useCameraStream";
import { useVehicleDetection } from "../hooks/useVehicleDetection";
import { Play, Square, Camera, AlertCircle } from "lucide-react";

interface ESP32CamViewerProps {
  onFrameCapture?: (base64Image: string) => void;
  onDetectionResult?: (result: any) => void;
  autoDetect?: boolean;
  detectionIntervalMs?: number;
  showControls?: boolean;
  className?: string;
}

export function ESP32CamViewer({
  onFrameCapture,
  onDetectionResult,
  autoDetect = false,
  detectionIntervalMs = 3000,
  showControls = true,
  className = ""
}: ESP32CamViewerProps) {
  const { canvasRef, fps, connectionStatus, startESP32Stream, stopStream, captureFrame } =
    useCameraStream("ESP32-CAM");
  const { detecting, lastResult, serverStatus, detectFromImage } = useVehicleDetection();
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const detectionIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const detectingRef = useRef(false);
  const [isDetecting, setIsDetecting] = useState(autoDetect);

  // Auto-detection loop
  useEffect(() => {
    if (!isDetecting || !autoDetect) return;

    detectionIntervalRef.current = setInterval(async () => {
      if (detectingRef.current) return; // Skip if previous detection still running
      const base64 = captureFrame();
      if (base64) {
        detectingRef.current = true;
        try {
          const result = await detectFromImage(base64);
          if (result && onDetectionResult) {
            onDetectionResult(result);
          }
        } finally {
          detectingRef.current = false;
        }
      }
    }, detectionIntervalMs);

    return () => {
      if (detectionIntervalRef.current) clearInterval(detectionIntervalRef.current);
    };
  }, [isDetecting, autoDetect, detectionIntervalMs, captureFrame, onDetectionResult, detectFromImage]);

  const handleCapture = () => {
    const base64 = captureFrame();
    if (base64) {
      onFrameCapture?.(base64);
    }
  };

  const getStatusColor = () => {
    switch (connectionStatus) {
      case "connected":
        return "bg-green-500";
      case "connecting":
        return "bg-yellow-500";
      case "disconnected":
        return "bg-red-500";
      default:
        return "bg-gray-500";
    }
  };

  return (
    <div className={`space-y-4 ${className}`}>
      <div className="relative bg-[#0f2847] border border-[#1e3a5f] rounded-xl overflow-hidden">
        {/* Canvas for ESP32 stream */}
        <canvas
          ref={canvasRef}
          width={160}
          height={120}
          className="w-full max-w-[640px] mx-auto bg-black"
        />

        {/* Overlay canvas for detections */}
        <canvas
          ref={overlayCanvasRef}
          className="absolute inset-0 w-full max-w-[640px]"
          style={{ display: lastResult?.detections?.length ? "block" : "none" }}
        />

        {/* Connection status indicator */}
        <div className="absolute top-4 right-4 flex items-center gap-2">
          <div className={`w-3 h-3 rounded-full ${getStatusColor()}`} />
          <span className="text-[#94a3b8] text-xs">
            {connectionStatus === "connected" && `${fps} FPS`}
            {connectionStatus === "connecting" && "Connecting..."}
            {connectionStatus === "disconnected" && "Offline"}
          </span>
        </div>

        {/* Error overlay */}
        {connectionStatus === "disconnected" && (
          <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center gap-3">
            <AlertCircle className="w-8 h-8 text-red-500" />
            <p className="text-[#94a3b8] text-center">Camera Offline</p>
            <button
              onClick={startESP32Stream}
              className="px-3 py-1 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white text-xs rounded transition-colors"
            >
              Retry
            </button>
          </div>
        )}

        {/* Vehicle count badge */}
        {lastResult && (
          <div className="absolute top-4 left-4 bg-[#0ea5e9] text-white px-3 py-1 rounded-lg text-sm font-semibold">
            🚗 {lastResult.counts?.total || 0}
          </div>
        )}
      </div>

      {/* Controls */}
      {showControls && (
        <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4 space-y-3">
          <div className="flex gap-2">
            <button
              onClick={startESP32Stream}
              className="flex items-center gap-2 px-4 py-2 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded-lg font-semibold transition-colors flex-1"
            >
              <Play className="w-4 h-4" />
              Start Stream
            </button>
            <button
              onClick={stopStream}
              className="flex items-center gap-2 px-4 py-2 bg-red-600/20 hover:bg-red-600/30 text-red-400 rounded-lg font-semibold transition-colors flex-1"
            >
              <Square className="w-4 h-4" />
              Stop
            </button>
          </div>

          <button
            onClick={handleCapture}
            className="w-full flex items-center gap-2 px-4 py-2 bg-[#1a3a5c] hover:bg-[#1e3a5c] text-[#f0f4f8] rounded-lg font-semibold transition-colors"
          >
            <Camera className="w-4 h-4" />
            Capture Frame
          </button>

          {/* Detection toggle */}
          <label className="flex items-center gap-3 px-4 py-2 bg-[#1a3a5c] rounded-lg cursor-pointer hover:bg-[#1e3a5c] transition-colors">
            <input
              type="checkbox"
              checked={isDetecting}
              onChange={(e) => setIsDetecting(e.target.checked)}
              className="w-4 h-4"
            />
            <span className="text-[#94a3b8] text-sm">Auto-Detect Vehicles</span>
          </label>

          {/* Detection interval */}
          <div>
            <label className="block text-[#94a3b8] text-xs mb-2">
              Detection Interval: {detectionIntervalMs}ms
            </label>
            <input
              type="range"
              min="500"
              max="10000"
              step="500"
              value={detectionIntervalMs}
              disabled={true}
              className="w-full"
            />
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="grid grid-cols-2 gap-2 text-center">
        <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-lg p-3">
          <p className="text-[#94a3b8] text-xs">Server Status</p>
          <p className={`font-semibold ${serverStatus === "online" ? "text-green-400" : "text-red-400"}`}>
            {serverStatus === "online" ? "🟢 Online" : "🔴 Offline"}
          </p>
        </div>
        <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-lg p-3">
          <p className="text-[#94a3b8] text-xs">Avg Confidence</p>
          <p className="text-[#f0f4f8] font-semibold">
            {lastResult?.detections?.length
              ? (lastResult.detections.reduce((sum, d) => sum + d.confidence, 0) /
                  lastResult.detections.length * 100
                ).toFixed(0)
              : "N/A"}
            %
          </p>
        </div>
      </div>
    </div>
  );
}
