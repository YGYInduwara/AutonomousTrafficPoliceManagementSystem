"use client";

import { useRef, useState, useEffect } from "react";
import { useCameraStream } from "../hooks/useCameraStream";
import { useVehicleDetection } from "../hooks/useVehicleDetection";
import { Play, Square, Camera, AlertCircle } from "lucide-react";

interface WebcamViewerProps {
  onFrameCapture?: (base64Image: string) => void;
  onDetectionResult?: (result: any) => void;
  autoDetect?: boolean;
  detectionIntervalMs?: number;
  showControls?: boolean;
  className?: string;
}

export function WebcamViewer({
  onFrameCapture,
  onDetectionResult,
  autoDetect = false,
  detectionIntervalMs = 3000,
  showControls = true,
  className = ""
}: WebcamViewerProps) {
  const { videoRef, fps, connectionStatus, startWebcam, stopStream, captureFrame } =
    useCameraStream("LAPTOP");
  const { serverStatus, detectFromImage } = useVehicleDetection();
  const [isDetecting, setIsDetecting] = useState(autoDetect);
  const [resolution, setResolution] = useState({ width: 640, height: 480 });
  const detectionIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const detectingRef = useRef(false);

  // Auto-detection loop
  useEffect(() => {
    if (!isDetecting || !autoDetect) return;

    detectionIntervalRef.current = setInterval(async () => {
      if (detectingRef.current) return;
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
        {/* Webcam video element */}
        <video
          ref={videoRef}
          autoPlay
          playsInline
          className="w-full max-w-full bg-black rounded-lg"
          onLoadedMetadata={(e) => {
            const video = e.currentTarget;
            setResolution({
              width: video.videoWidth,
              height: video.videoHeight,
            });
          }}
        />

        {/* Status indicator */}
        <div className="absolute top-4 right-4 flex items-center gap-2">
          <div className={`w-3 h-3 rounded-full ${getStatusColor()}`} />
          <span className="text-[#94a3b8] text-xs">
            {connectionStatus === "connected" && `${resolution.width}x${resolution.height}`}
            {connectionStatus === "connecting" && "Connecting..."}
            {connectionStatus === "disconnected" && "Offline"}
          </span>
        </div>

        {/* Error overlay */}
        {connectionStatus === "disconnected" && (
          <div className="absolute inset-0 bg-black/70 flex flex-col items-center justify-center gap-3">
            <AlertCircle className="w-8 h-8 text-red-500" />
            <p className="text-[#94a3b8] text-center">Webcam Offline</p>
            <button
              onClick={startWebcam}
              className="px-3 py-1 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white text-xs rounded transition-colors"
            >
              Retry
            </button>
          </div>
        )}
      </div>

      {/* Controls */}
      {showControls && (
        <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4 space-y-3">
          <div className="flex gap-2">
            <button
              onClick={startWebcam}
              className="flex items-center gap-2 px-4 py-2 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded-lg font-semibold transition-colors flex-1"
            >
              <Play className="w-4 h-4" />
              Start Webcam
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
          <p className="text-[#94a3b8] text-xs">Resolution</p>
          <p className="text-[#f0f4f8] font-semibold text-sm">
            {resolution.width}x{resolution.height}
          </p>
        </div>
      </div>
    </div>
  );
}
