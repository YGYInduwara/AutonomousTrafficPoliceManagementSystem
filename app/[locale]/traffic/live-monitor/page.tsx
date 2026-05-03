"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { VehicleTypeBreakdown } from "../components/VehicleTypeBreakdown";
import { TrafficChart } from "../components/TrafficChart";
import { ImageUploadDetector } from "../components/ImageUploadDetector";
import {
  Video,
  Camera,
  Upload,
  Play,
  Square,
  RefreshCw,
  Save,
  Eye,
  AlertCircle,
  CheckCircle,
  Wifi,
  WifiOff,
  MapPin,
  Compass,
  Activity,
  Zap,
  Settings,
  ExternalLink,
} from "lucide-react";

type CameraSource = "WEBCAM" | "ESP32" | "UPLOAD" | "NONE";

interface VehicleCounts {
  car: number;
  bus: number;
  truck: number;
  motorcycle: number;
  bicycle: number;
  van: number;
  threeWheeler: number;
  other: number;
  total: number;
}

interface CameraConfig {
  cameraId: string;
  direction: string;
  type: string;
  ip: string;
  streamUrl: string;
  isActive: boolean;
}

export default function LiveMonitorPage() {
  // Junction and direction state
  const [junctions, setJunctions] = useState<any[]>([]);
  const [selectedJunction, setSelectedJunction] = useState<string>("");
  const [selectedDirection, setSelectedDirection] = useState<string>("NORTH");
  const [loadingJunctions, setLoadingJunctions] = useState(true);

  // Camera state
  const [cameraSource, setCameraSource] = useState<CameraSource>("NONE");
  const [isStreaming, setIsStreaming] = useState(false);
  const [connectionStatus, setConnectionStatus] = useState<"connected" | "connecting" | "disconnected">("disconnected");
  const [resolution, setResolution] = useState({ width: 640, height: 480 });

  // ESP32-CAM state
  const [esp32Camera, setEsp32Camera] = useState<CameraConfig | null>(null);
  const [esp32Status, setEsp32Status] = useState<"online" | "offline" | "checking">("checking");
  const [esp32HasFrame, setEsp32HasFrame] = useState(false);

  const esp32CanvasRef = useRef<HTMLCanvasElement>(null);

  // Detection state
  const [isDetecting, setIsDetecting] = useState(false);
  const [autoDetect, setAutoDetect] = useState(false);
  const [autoSave, setAutoSave] = useState(false);
  const [serverStatus, setServerStatus] = useState<"online" | "offline" | "checking">("checking");
  const [lastDetectionTime, setLastDetectionTime] = useState<string>("");

  // Detection results
  const [currentCounts, setCurrentCounts] = useState<VehicleCounts>({
    car: 0, bus: 0, truck: 0, motorcycle: 0,
    bicycle: 0, van: 0, threeWheeler: 0, other: 0, total: 0
  });
  const [detectionHistory, setDetectionHistory] = useState<any[]>([]);
  const [chartData, setChartData] = useState<any[]>([]);
  const [processedImage, setProcessedImage] = useState<string | null>(null);

  // Refs
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectionIntervalRef = useRef<NodeJS.Timeout | null>(null);
  const detectingRef = useRef(false);

  // Fetch junctions on mount
  useEffect(() => {
    const fetchJunctions = async () => {
      try {
        const res = await fetch("/api/traffic/junctions");
        if (res.ok) {
          const data = await res.json();
          const junctionList = data.data || [];
          setJunctions(junctionList);
          if (junctionList.length > 0) {
            setSelectedJunction(junctionList[0].junctionId);
          }
        }
      } catch (err) {
        console.error("Failed to fetch junctions:", err);
      } finally {
        setLoadingJunctions(false);
      }
    };
    fetchJunctions();
  }, []);

  // Update ESP32 camera when junction or direction changes
  useEffect(() => {
    if (!selectedJunction || !selectedDirection) {
      setEsp32Camera(null);
      return;
    }

    const junction = junctions.find(j => j.junctionId === selectedJunction);
    if (junction && junction.cameras) {
      // Find ESP32-CAM for selected direction
      const cam = junction.cameras.find(
        (c: CameraConfig) => c.direction === selectedDirection && c.type === "ESP32-CAM"
      );
      if (cam) {
        setEsp32Camera(cam);
        checkEsp32Status(cam.ip);
      } else {
        // Try to find any ESP32-CAM for this junction
        const anyEsp32 = junction.cameras.find((c: CameraConfig) => c.type === "ESP32-CAM");
        if (anyEsp32) {
          setEsp32Camera(anyEsp32);
          checkEsp32Status(anyEsp32.ip);
        } else {
          setEsp32Camera(null);
        }
      }
    } else {
      setEsp32Camera(null);
    }
  }, [selectedJunction, selectedDirection, junctions]);

  // Check ESP32-CAM status
  const checkEsp32Status = async (ip: string) => {
    setEsp32Status("checking");
    try {
      // Try to reach the ESP32-CAM (this will likely fail due to CORS, but we try)
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);
      
      await fetch(`http://${ip}/`, {
        mode: "no-cors",
        signal: controller.signal
      });
      clearTimeout(timeoutId);
      setEsp32Status("online");
    } catch {
      // Even if fetch fails, the device might still be reachable
      // We'll mark it as "offline" but user can still try to connect
      setEsp32Status("offline");
    }
  };

  // ESP32 streaming control ref
  const esp32StopRef = useRef(false);

  // Render RGB565 data onto canvas
  const renderRgb565 = useCallback((buffer: ArrayBuffer) => {
    const canvas = esp32CanvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const width = 160;
    const height = 120;
    canvas.width = width;
    canvas.height = height;

    const data = new Uint16Array(buffer);
    if (data.length !== width * height) return;

    const imageData = ctx.createImageData(width, height);
    for (let i = 0; i < data.length; i++) {
      // Byte swap (ESP32 sends little-endian)
      const p = ((data[i] & 0xFF) << 8) | ((data[i] >> 8) & 0xFF);
      const r = (p >> 11) & 0x1F;
      const g = (p >> 5) & 0x3F;
      const b = p & 0x1F;
      const idx = i * 4;
      imageData.data[idx] = (r << 3) | (r >> 2);
      imageData.data[idx + 1] = (g << 2) | (g >> 4);
      imageData.data[idx + 2] = (b << 3) | (b >> 2);
      imageData.data[idx + 3] = 255;
    }
    ctx.putImageData(imageData, 0, 0);
  }, []);

  // Capture current ESP32 canvas as base64 JPEG for detection
  const captureEsp32Frame = useCallback((): string | null => {
    const canvas = esp32CanvasRef.current;
    if (!canvas) return null;
    return canvas.toDataURL("image/jpeg", 0.85);
  }, []);

  // Start ESP32-CAM streaming (via server proxy, raw RGB565)
  const startEsp32Stream = useCallback(async () => {
    if (!esp32Camera) return;
    
    setConnectionStatus("connecting");
    esp32StopRef.current = false;
    let consecutiveErrors = 0;
    
    const fetchLoop = async () => {
      while (!esp32StopRef.current) {
        try {
          const proxyUrl = `/api/traffic/camera/capture?ip=${encodeURIComponent(esp32Camera.ip)}`;
          const res = await fetch(proxyUrl, {
            signal: AbortSignal.timeout(10000)
          });
          
          if (res.ok) {
            const buffer = await res.arrayBuffer();
            renderRgb565(buffer);
            setEsp32HasFrame(true);
            setConnectionStatus("connected");
            setIsStreaming(true);
            consecutiveErrors = 0;
          } else {
            consecutiveErrors++;
          }
        } catch (err) {
          consecutiveErrors++;
        }

        if (consecutiveErrors >= 15) {
          console.error("ESP32-CAM: too many consecutive errors, stopping");
          setConnectionStatus("disconnected");
          break;
        }

        if (!esp32StopRef.current) {
          await new Promise(r => setTimeout(r, consecutiveErrors > 0 ? 1500 : 300));
        }
      }
    };

    fetchLoop();
  }, [esp32Camera, renderRgb565]);

  // Stop ESP32-CAM streaming
  const stopEsp32Stream = useCallback(() => {
    esp32StopRef.current = true;
    setIsStreaming(false);
    setConnectionStatus("disconnected");
    setEsp32HasFrame(false);
    setAutoDetect(false);
  }, []);

  // Check detection server status via Python health endpoint
  useEffect(() => {
    const checkServer = async () => {
      try {
        const res = await fetch("/api/traffic/camera/detect", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ healthCheck: true }),
          signal: AbortSignal.timeout(3000)
        });
        const data = await res.json();
        setServerStatus(data.serverStatus === "online" ? "online" : "offline");
      } catch {
        setServerStatus("offline");
      }
    };
    checkServer();
    const interval = setInterval(checkServer, 30000);
    return () => clearInterval(interval);
  }, []);

  // Start webcam
  const startWebcam = useCallback(async () => {
    try {
      setConnectionStatus("connecting");
      
      // Stop any existing stream
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }

      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { 
          width: { ideal: 1280 }, 
          height: { ideal: 720 },
          facingMode: "environment"
        }
      });

      streamRef.current = mediaStream;
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        await videoRef.current.play();
        setIsStreaming(true);
        setConnectionStatus("connected");
        
        // Get actual resolution
        const track = mediaStream.getVideoTracks()[0];
        const settings = track.getSettings();
        setResolution({
          width: settings.width || 640,
          height: settings.height || 480
        });
      }
    } catch (err: any) {
      console.error("Webcam error:", err);
      setConnectionStatus("disconnected");
      alert("Failed to access webcam: " + (err.message || "Permission denied"));
    }
  }, []);

  // Stop webcam
  const stopWebcam = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsStreaming(false);
    setConnectionStatus("disconnected");
    setAutoDetect(false);
    
    if (detectionIntervalRef.current) {
      clearInterval(detectionIntervalRef.current);
      detectionIntervalRef.current = null;
    }
  }, []);

  // Capture frame from video
  const captureFrame = useCallback((): string | null => {
    if (!videoRef.current || !isStreaming) return null;
    
    const canvas = document.createElement("canvas");
    canvas.width = videoRef.current.videoWidth || 640;
    canvas.height = videoRef.current.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    
    ctx.drawImage(videoRef.current, 0, 0);
    return canvas.toDataURL("image/jpeg", 0.85);
  }, [isStreaming]);

  // Run detection on captured frame
  const runDetection = useCallback(async () => {
    if (detectingRef.current) return;
    
    const imageData = captureFrame();
    if (!imageData) return;

    detectingRef.current = true;
    setIsDetecting(true);

    try {
      const base64 = imageData.includes(",") ? imageData.split(",")[1] : imageData;
      
      const res = await fetch("/api/traffic/camera/detect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: base64 }),
        signal: AbortSignal.timeout(15000)
      });

      const data = await res.json();

      if (data.success && data.counts) {
        const counts: VehicleCounts = {
          car: data.counts.car || 0,
          bus: data.counts.bus || 0,
          truck: data.counts.truck || 0,
          motorcycle: data.counts.motorcycle || 0,
          bicycle: data.counts.bicycle || 0,
          van: data.counts.van || 0,
          threeWheeler: data.counts.threeWheeler || 0,
          other: data.counts.other || 0,
          total: data.counts.total || 0
        };

        setCurrentCounts(counts);
        setServerStatus("online");
        setLastDetectionTime(new Date().toLocaleTimeString());
        
        if (data.processedImage) {
          setProcessedImage(data.processedImage);
        }

        // Add to history
        const entry = {
          timestamp: new Date().toLocaleTimeString(),
          ...counts
        };
        setDetectionHistory(prev => [entry, ...prev].slice(0, 30));
        setChartData(prev => [...prev, { time: entry.timestamp, count: counts.total }].slice(-20));

        // Auto-save to database
        if (autoSave && selectedJunction && selectedDirection) {
          fetch("/api/traffic/vehicle-count", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              junctionId: selectedJunction,
              direction: selectedDirection,
              count: counts.total,
              vehicleTypes: counts,
              source: "CAMERA"
            })
          }).catch(err => console.error("Failed to save:", err));
        }
      }
    } catch (err) {
      console.error("Detection error:", err);
      setServerStatus("offline");
    } finally {
      detectingRef.current = false;
      setIsDetecting(false);
    }
  }, [captureFrame, autoSave, selectedJunction, selectedDirection]);

  // Run detection on an image URL (for ESP32-CAM)
  const runDetectionOnImage = useCallback(async (imageUrl: string) => {
    if (detectingRef.current) return;

    detectingRef.current = true;
    setIsDetecting(true);

    try {
      // Fetch image and convert to base64
      const res = await fetch(imageUrl);
      const blob = await res.blob();
      const reader = new FileReader();
      
      const base64Promise = new Promise<string>((resolve) => {
        reader.onloadend = () => {
          const base64 = (reader.result as string).split(",")[1];
          resolve(base64);
        };
        reader.readAsDataURL(blob);
      });

      const base64 = await base64Promise;
      
      const detectRes = await fetch("/api/traffic/camera/detect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image: base64 }),
        signal: AbortSignal.timeout(15000)
      });

      const data = await detectRes.json();

      if (data.success && data.counts) {
        const counts: VehicleCounts = {
          car: data.counts.car || 0,
          bus: data.counts.bus || 0,
          truck: data.counts.truck || 0,
          motorcycle: data.counts.motorcycle || 0,
          bicycle: data.counts.bicycle || 0,
          van: data.counts.van || 0,
          threeWheeler: data.counts.threeWheeler || 0,
          other: data.counts.other || 0,
          total: data.counts.total || 0
        };

        setCurrentCounts(counts);
        setServerStatus("online");
        setLastDetectionTime(new Date().toLocaleTimeString());
        
        if (data.processedImage) {
          setProcessedImage(data.processedImage);
        }

        const entry = { timestamp: new Date().toLocaleTimeString(), ...counts };
        setDetectionHistory(prev => [entry, ...prev].slice(0, 30));
        setChartData(prev => [...prev, { time: entry.timestamp, count: counts.total }].slice(-20));

        if (autoSave && selectedJunction && selectedDirection) {
          fetch("/api/traffic/vehicle-count", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              junctionId: selectedJunction,
              direction: selectedDirection,
              count: counts.total,
              vehicleTypes: counts,
              source: "ESP32-CAM"
            })
          }).catch(err => console.error("Failed to save:", err));
        }
      }
    } catch (err) {
      console.error("ESP32 detection error:", err);
      setServerStatus("offline");
    } finally {
      detectingRef.current = false;
      setIsDetecting(false);
    }
  }, [autoSave, selectedJunction, selectedDirection]);

  // Auto-detection loop
  useEffect(() => {
    if (autoDetect && isStreaming) {
      detectionIntervalRef.current = setInterval(() => {
        if (cameraSource === "WEBCAM") {
          runDetection();
        } else if (cameraSource === "ESP32" && esp32HasFrame) {
          const frame = captureEsp32Frame();
          if (frame) runDetectionOnImage(frame);
        }
      }, 3000);
    } else if (detectionIntervalRef.current) {
      clearInterval(detectionIntervalRef.current);
      detectionIntervalRef.current = null;
    }

    return () => {
      if (detectionIntervalRef.current) {
        clearInterval(detectionIntervalRef.current);
      }
    };
  }, [autoDetect, isStreaming, cameraSource, esp32HasFrame, captureEsp32Frame, runDetection, runDetectionOnImage]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopWebcam();
      stopEsp32Stream();
    };
  }, [stopWebcam, stopEsp32Stream]);

  // Handle camera source change
  const handleSourceChange = (source: CameraSource) => {
    stopWebcam();
    stopEsp32Stream();
    setCameraSource(source);
    setProcessedImage(null);
  };

  // Handle image upload detection result
  const handleUploadResult = (result: any) => {
    if (result && result.counts) {
      const counts: VehicleCounts = {
        car: result.counts.car || 0,
        bus: result.counts.bus || 0,
        truck: result.counts.truck || 0,
        motorcycle: result.counts.motorcycle || 0,
        bicycle: result.counts.bicycle || 0,
        van: result.counts.van || 0,
        threeWheeler: result.counts.threeWheeler || 0,
        other: result.counts.other || 0,
        total: result.counts.total || 0
      };
      setCurrentCounts(counts);
      setLastDetectionTime(new Date().toLocaleTimeString());
      
      const entry = { timestamp: new Date().toLocaleTimeString(), ...counts };
      setDetectionHistory(prev => [entry, ...prev].slice(0, 30));
    }
  };

  const selectedJunctionData = junctions.find(j => j.junctionId === selectedJunction);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#f0f4f8] flex items-center gap-2">
            <Video className="w-7 h-7 text-[#0ea5e9]" />
            Live Monitor
          </h1>
          <p className="text-[#94a3b8] mt-1">Real-time vehicle detection and counting</p>
        </div>
        
        {/* Server Status Badge */}
        <div className={`flex items-center gap-2 px-4 py-2 rounded-full text-sm font-medium ${
          serverStatus === "online" 
            ? "bg-green-500/20 text-green-400 border border-green-500/30"
            : serverStatus === "offline"
            ? "bg-red-500/20 text-red-400 border border-red-500/30"
            : "bg-yellow-500/20 text-yellow-400 border border-yellow-500/30"
        }`}>
          {serverStatus === "online" ? <Wifi className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
          Detection Server: {serverStatus === "online" ? "Online" : serverStatus === "offline" ? "Offline" : "Checking..."}
        </div>
      </div>

      {/* Junction & Direction Selection */}
      <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4">
        <div className="flex flex-wrap items-end gap-4">
          <div className="flex-1 min-w-[200px]">
            <label className="flex items-center gap-2 text-sm text-[#94a3b8] mb-2">
              <MapPin className="w-4 h-4" />
              Junction
            </label>
            <select
              value={selectedJunction}
              onChange={(e) => setSelectedJunction(e.target.value)}
              disabled={loadingJunctions}
              className="w-full bg-[#1a3a5c] border border-[#1e3a5f] text-[#f0f4f8] rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0ea5e9] disabled:opacity-50"
            >
              {loadingJunctions ? (
                <option>Loading junctions...</option>
              ) : junctions.length === 0 ? (
                <option>No junctions available</option>
              ) : (
                junctions.map((j) => (
                  <option key={j.junctionId} value={j.junctionId}>
                    {j.name} ({j.junctionId})
                  </option>
                ))
              )}
            </select>
          </div>
          
          <div className="min-w-[150px]">
            <label className="flex items-center gap-2 text-sm text-[#94a3b8] mb-2">
              <Compass className="w-4 h-4" />
              Direction
            </label>
            <select
              value={selectedDirection}
              onChange={(e) => setSelectedDirection(e.target.value)}
              className="w-full bg-[#1a3a5c] border border-[#1e3a5f] text-[#f0f4f8] rounded-lg px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-[#0ea5e9]"
            >
              {["NORTH", "SOUTH", "EAST", "WEST"].map((dir) => (
                <option key={dir} value={dir}>{dir}</option>
              ))}
            </select>
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={async () => {
                setLoadingJunctions(true);
                try {
                  const res = await fetch("/api/traffic/junctions");
                  if (res.ok) {
                    const data = await res.json();
                    setJunctions(data.data || []);
                  }
                } finally {
                  setLoadingJunctions(false);
                }
              }}
              disabled={loadingJunctions}
              className="p-2.5 bg-[#1a3a5c] hover:bg-[#1e3a5c] text-[#94a3b8] rounded-lg transition-colors disabled:opacity-50"
              title="Refresh Junctions"
            >
              <RefreshCw className={`w-4 h-4 ${loadingJunctions ? "animate-spin" : ""}`} />
            </button>
            
            {selectedJunction && (
              <a
                href={`/traffic/junctions/${selectedJunction}`}
                className="p-2.5 bg-[#1a3a5c] hover:bg-[#1e3a5c] text-[#0ea5e9] rounded-lg transition-colors"
                title="Configure Junction Cameras"
              >
                <Settings className="w-4 h-4" />
              </a>
            )}
          </div>

          {selectedJunctionData && (
            <div className="flex items-center gap-2 px-4 py-2 bg-[#1a3a5c] rounded-lg">
              <Activity className="w-4 h-4 text-[#0ea5e9]" />
              <span className="text-[#94a3b8] text-sm">
                Status: <span className={selectedJunctionData.status === "ACTIVE" ? "text-green-400" : "text-yellow-400"}>
                  {selectedJunctionData.status}
                </span>
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Camera Source Selection */}
      <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4">
        <p className="text-[#94a3b8] text-sm mb-3">Select Camera Source</p>
        <div className="flex flex-wrap gap-2">
          {[
            { key: "WEBCAM" as CameraSource, icon: Camera, label: "Laptop Webcam", color: "blue" },
            { key: "ESP32" as CameraSource, icon: Video, label: "ESP32-CAM", color: "purple" },
            { key: "UPLOAD" as CameraSource, icon: Upload, label: "Upload Image", color: "green" },
          ].map(({ key, icon: Icon, label, color }) => (
            <button
              key={key}
              onClick={() => handleSourceChange(key)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg font-medium transition-all ${
                cameraSource === key
                  ? `bg-[#0ea5e9] text-white shadow-lg shadow-[#0ea5e9]/25`
                  : "bg-[#1a3a5c] text-[#94a3b8] hover:bg-[#1e3a5c] hover:text-[#f0f4f8]"
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Camera Feed Section */}
        <div className="xl:col-span-2 space-y-4">
          {/* Webcam View */}
          {cameraSource === "WEBCAM" && (
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl overflow-hidden">
              {/* Video Container */}
              <div className="relative aspect-video bg-black">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-contain"
                  onLoadedMetadata={(e) => {
                    const video = e.currentTarget;
                    setResolution({
                      width: video.videoWidth,
                      height: video.videoHeight
                    });
                  }}
                />

                {/* Overlay when not streaming */}
                {!isStreaming && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0a1628]/90">
                    <Camera className="w-16 h-16 text-[#1e3a5f] mb-4" />
                    <p className="text-[#94a3b8] mb-4">Webcam not started</p>
                    <button
                      onClick={startWebcam}
                      className="flex items-center gap-2 px-6 py-3 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded-lg font-semibold transition-colors"
                    >
                      <Play className="w-5 h-5" />
                      Start Webcam
                    </button>
                  </div>
                )}

                {/* Status Badge */}
                {isStreaming && (
                  <div className="absolute top-4 left-4 flex items-center gap-2 px-3 py-1.5 bg-black/60 backdrop-blur-sm rounded-full">
                    <div className={`w-2.5 h-2.5 rounded-full ${
                      connectionStatus === "connected" ? "bg-green-500 animate-pulse" : "bg-red-500"
                    }`} />
                    <span className="text-white text-xs font-medium">
                      LIVE • {resolution.width}x{resolution.height}
                    </span>
                  </div>
                )}

                {/* Detection Indicator */}
                {isDetecting && (
                  <div className="absolute top-4 right-4 flex items-center gap-2 px-3 py-1.5 bg-[#0ea5e9]/80 backdrop-blur-sm rounded-full">
                    <RefreshCw className="w-3.5 h-3.5 text-white animate-spin" />
                    <span className="text-white text-xs font-medium">Detecting...</span>
                  </div>
                )}
              </div>

              {/* Controls */}
              <div className="p-4 border-t border-[#1e3a5f]">
                <div className="flex flex-wrap gap-3">
                  {!isStreaming ? (
                    <button
                      onClick={startWebcam}
                      className="flex items-center gap-2 px-4 py-2 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded-lg font-medium transition-colors"
                    >
                      <Play className="w-4 h-4" />
                      Start Webcam
                    </button>
                  ) : (
                    <>
                      <button
                        onClick={stopWebcam}
                        className="flex items-center gap-2 px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30 rounded-lg font-medium transition-colors"
                      >
                        <Square className="w-4 h-4" />
                        Stop
                      </button>
                      
                      <button
                        onClick={runDetection}
                        disabled={isDetecting}
                        className="flex items-center gap-2 px-4 py-2 bg-green-500/20 hover:bg-green-500/30 text-green-400 border border-green-500/30 rounded-lg font-medium transition-colors disabled:opacity-50"
                      >
                        <Eye className="w-4 h-4" />
                        Detect Now
                      </button>

                      <label className="flex items-center gap-2 px-4 py-2 bg-[#1a3a5c] rounded-lg cursor-pointer hover:bg-[#1e3a5c] transition-colors">
                        <input
                          type="checkbox"
                          checked={autoDetect}
                          onChange={(e) => setAutoDetect(e.target.checked)}
                          className="w-4 h-4 accent-[#0ea5e9]"
                        />
                        <Zap className="w-4 h-4 text-yellow-400" />
                        <span className="text-[#f0f4f8] text-sm">Auto-Detect (3s)</span>
                      </label>

                      <label className="flex items-center gap-2 px-4 py-2 bg-[#1a3a5c] rounded-lg cursor-pointer hover:bg-[#1e3a5c] transition-colors">
                        <input
                          type="checkbox"
                          checked={autoSave}
                          onChange={(e) => setAutoSave(e.target.checked)}
                          className="w-4 h-4 accent-[#0ea5e9]"
                        />
                        <Save className="w-4 h-4 text-[#0ea5e9]" />
                        <span className="text-[#f0f4f8] text-sm">Auto-Save</span>
                      </label>
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* ESP32-CAM View */}
          {cameraSource === "ESP32" && (
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl overflow-hidden">
              {/* Video/Image Container */}
              <div className="relative aspect-video bg-black flex items-center justify-center">
                <canvas
                  ref={esp32CanvasRef}
                  width={160}
                  height={120}
                  className={`w-full h-full object-contain ${esp32HasFrame ? '' : 'hidden'}`}
                  style={{ imageRendering: "pixelated" }}
                />
                {!esp32HasFrame && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0a1628]/90">
                    <Video className="w-16 h-16 text-[#1e3a5f] mb-4" />
                    {esp32Camera ? (
                      <>
                        <p className="text-[#f0f4f8] font-semibold mb-2">ESP32-CAM Ready</p>
                        <p className="text-[#94a3b8] text-sm mb-4">
                          Camera IP: <code className="text-[#0ea5e9]">{esp32Camera.ip}</code>
                        </p>
                        <button
                          onClick={startEsp32Stream}
                          disabled={connectionStatus === "connecting"}
                          className="flex items-center gap-2 px-6 py-3 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded-lg font-semibold transition-colors disabled:opacity-50"
                        >
                          {connectionStatus === "connecting" ? (
                            <>
                              <RefreshCw className="w-5 h-5 animate-spin" />
                              Connecting...
                            </>
                          ) : (
                            <>
                              <Play className="w-5 h-5" />
                              Start ESP32-CAM
                            </>
                          )}
                        </button>
                      </>
                    ) : (
                      <>
                        <p className="text-[#f0f4f8] font-semibold mb-2">No ESP32-CAM Configured</p>
                        <p className="text-[#94a3b8] text-sm text-center max-w-md px-4">
                          No ESP32-CAM found for <span className="text-[#0ea5e9]">{selectedDirection}</span> direction at this junction.
                          Configure a camera in Junction settings.
                        </p>
                        <a
                          href={`/traffic/junctions/${selectedJunction}`}
                          className="mt-4 flex items-center gap-2 px-4 py-2 bg-[#1a3a5c] hover:bg-[#1e3a5c] text-[#0ea5e9] rounded-lg text-sm transition-colors"
                        >
                          <Settings className="w-4 h-4" />
                          Configure Junction Cameras
                        </a>
                      </>
                    )}
                  </div>
                )}

                {/* Status Badge */}
                {isStreaming && esp32Camera && (
                  <div className="absolute top-4 left-4 flex items-center gap-2 px-3 py-1.5 bg-black/60 backdrop-blur-sm rounded-full">
                    <div className={`w-2.5 h-2.5 rounded-full ${
                      connectionStatus === "connected" ? "bg-green-500 animate-pulse" : "bg-red-500"
                    }`} />
                    <span className="text-white text-xs font-medium">
                      ESP32 LIVE • {esp32Camera.ip}
                    </span>
                  </div>
                )}

                {/* Detection Indicator */}
                {isDetecting && (
                  <div className="absolute top-4 right-4 flex items-center gap-2 px-3 py-1.5 bg-[#0ea5e9]/80 backdrop-blur-sm rounded-full">
                    <RefreshCw className="w-3.5 h-3.5 text-white animate-spin" />
                    <span className="text-white text-xs font-medium">Detecting...</span>
                  </div>
                )}
              </div>

              {/* Camera Info Panel */}
              {esp32Camera && (
                <div className="p-4 border-t border-[#1e3a5f] bg-[#0a1628]">
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                    <div>
                      <p className="text-[#64748b] text-xs">Camera ID</p>
                      <p className="text-[#f0f4f8] font-mono">{esp32Camera.cameraId}</p>
                    </div>
                    <div>
                      <p className="text-[#64748b] text-xs">Direction</p>
                      <p className="text-[#0ea5e9]">{esp32Camera.direction}</p>
                    </div>
                    <div>
                      <p className="text-[#64748b] text-xs">IP Address</p>
                      <p className="text-[#f0f4f8] font-mono">{esp32Camera.ip}</p>
                    </div>
                    <div>
                      <p className="text-[#64748b] text-xs">Status</p>
                      <span className={`inline-flex items-center gap-1 ${
                        esp32Camera.isActive ? "text-green-400" : "text-red-400"
                      }`}>
                        <div className={`w-2 h-2 rounded-full ${esp32Camera.isActive ? "bg-green-400" : "bg-red-400"}`} />
                        {esp32Camera.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>
                  </div>
                  
                  <div className="mt-3 pt-3 border-t border-[#1e3a5f] flex flex-wrap gap-2">
                    <a
                      href={`http://${esp32Camera.ip}/`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1a3a5c] hover:bg-[#1e3a5c] text-[#94a3b8] rounded text-xs transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Web Interface
                    </a>
                    <a
                      href={`http://${esp32Camera.ip}/capture`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1a3a5c] hover:bg-[#1e3a5c] text-[#94a3b8] rounded text-xs transition-colors"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Single Capture
                    </a>
                    <a
                      href={esp32Camera.streamUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1.5 px-3 py-1.5 bg-[#1a3a5c] hover:bg-[#1e3a5c] text-[#94a3b8] rounded text-xs transition-colors"
                    >
                      <Video className="w-3.5 h-3.5" />
                      Stream URL
                    </a>
                  </div>
                </div>
              )}

              {/* Controls */}
              {esp32Camera && (
                <div className="p-4 border-t border-[#1e3a5f]">
                  <div className="flex flex-wrap gap-3">
                    {!isStreaming ? (
                      <button
                        onClick={startEsp32Stream}
                        disabled={connectionStatus === "connecting"}
                        className="flex items-center gap-2 px-4 py-2 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 text-white rounded-lg font-medium transition-colors disabled:opacity-50"
                      >
                        {connectionStatus === "connecting" ? (
                          <RefreshCw className="w-4 h-4 animate-spin" />
                        ) : (
                          <Play className="w-4 h-4" />
                        )}
                        Start ESP32-CAM
                      </button>
                    ) : (
                      <>
                        <button
                          onClick={stopEsp32Stream}
                          className="flex items-center gap-2 px-4 py-2 bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/30 rounded-lg font-medium transition-colors"
                        >
                          <Square className="w-4 h-4" />
                          Stop
                        </button>
                        
                        <button
                          onClick={() => {
                            const frame = captureEsp32Frame();
                            if (frame) {
                              runDetectionOnImage(frame);
                            }
                          }}
                          disabled={isDetecting || !esp32HasFrame}
                          className="flex items-center gap-2 px-4 py-2 bg-green-500/20 hover:bg-green-500/30 text-green-400 border border-green-500/30 rounded-lg font-medium transition-colors disabled:opacity-50"
                        >
                          <Eye className="w-4 h-4" />
                          Detect Now
                        </button>

                        <label className="flex items-center gap-2 px-4 py-2 bg-[#1a3a5c] rounded-lg cursor-pointer hover:bg-[#1e3a5c] transition-colors">
                          <input
                            type="checkbox"
                            checked={autoDetect}
                            onChange={(e) => setAutoDetect(e.target.checked)}
                            className="w-4 h-4 accent-[#0ea5e9]"
                          />
                          <Zap className="w-4 h-4 text-yellow-400" />
                          <span className="text-[#f0f4f8] text-sm">Auto-Detect (3s)</span>
                        </label>

                        <label className="flex items-center gap-2 px-4 py-2 bg-[#1a3a5c] rounded-lg cursor-pointer hover:bg-[#1e3a5c] transition-colors">
                          <input
                            type="checkbox"
                            checked={autoSave}
                            onChange={(e) => setAutoSave(e.target.checked)}
                            className="w-4 h-4 accent-[#0ea5e9]"
                          />
                          <Save className="w-4 h-4 text-[#0ea5e9]" />
                          <span className="text-[#f0f4f8] text-sm">Auto-Save</span>
                        </label>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Upload Mode */}
          {cameraSource === "UPLOAD" && (
            <ImageUploadDetector
              junctionId={selectedJunction}
              onDetectionComplete={handleUploadResult}
            />
          )}

          {/* No Source Selected */}
          {cameraSource === "NONE" && (
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-12 text-center">
              <Camera className="w-20 h-20 text-[#1e3a5f] mx-auto mb-4" />
              <h3 className="text-[#f0f4f8] font-semibold text-lg mb-2">Select a Camera Source</h3>
              <p className="text-[#94a3b8]">
                Choose Laptop Webcam, ESP32-CAM, or Upload an image to start vehicle detection
              </p>
            </div>
          )}

          {/* Processed Image Preview */}
          {processedImage && (
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4">
              <h3 className="text-[#f0f4f8] font-semibold mb-3 flex items-center gap-2">
                <CheckCircle className="w-5 h-5 text-green-400" />
                Last Detection Result
              </h3>
              <img
                src={processedImage}
                alt="Processed detection"
                className="w-full rounded-lg border border-[#1e3a5f]"
              />
            </div>
          )}
        </div>

        {/* Detection Results Sidebar */}
        <div className="space-y-4">
          {/* Current Detection Card */}
          <div className="bg-gradient-to-br from-[#0ea5e9]/20 to-[#0f2847] border border-[#0ea5e9]/30 rounded-xl p-6">
            <h3 className="text-[#94a3b8] text-sm font-medium mb-1">Current Detection</h3>
            <div className="text-5xl font-bold text-[#0ea5e9] mb-2">
              {currentCounts.total}
            </div>
            <p className="text-[#94a3b8] text-sm">Total Vehicles</p>
            {lastDetectionTime && (
              <p className="text-[#64748b] text-xs mt-2">Last: {lastDetectionTime}</p>
            )}
          </div>

          {/* Vehicle Type Breakdown */}
          <VehicleTypeBreakdown counts={currentCounts} title="Vehicle Breakdown" />

          {/* Quick Stats */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4 text-center">
              <p className="text-[#94a3b8] text-xs mb-1">Detections</p>
              <p className="text-2xl font-bold text-[#f0f4f8]">{detectionHistory.length}</p>
            </div>
            <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4 text-center">
              <p className="text-[#94a3b8] text-xs mb-1">Direction</p>
              <p className="text-lg font-bold text-[#0ea5e9]">{selectedDirection}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Detection History Chart */}
      {chartData.length > 1 && (
        <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
          <h2 className="text-lg font-bold text-[#f0f4f8] mb-4">Detection Trend</h2>
          <TrafficChart
            data={chartData}
            type="line"
            title=""
            xKey="time"
            yKeys={[{ key: "count", color: "#0ea5e9", name: "Vehicles" }]}
            height={200}
          />
        </div>
      )}

      {/* Recent Detections */}
      {detectionHistory.length > 0 && (
        <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
          <h2 className="text-lg font-bold text-[#f0f4f8] mb-4">Recent Detections</h2>
          <div className="overflow-x-auto pb-2">
            <div className="flex gap-3">
              {detectionHistory.slice(0, 15).map((entry, idx) => (
                <div
                  key={idx}
                  className={`flex-shrink-0 rounded-xl p-4 text-center min-w-[100px] ${
                    idx === 0 
                      ? "bg-[#0ea5e9]/20 border border-[#0ea5e9]/30" 
                      : "bg-[#1a3a5c]"
                  }`}
                >
                  <p className={`text-2xl font-bold ${idx === 0 ? "text-[#0ea5e9]" : "text-[#f0f4f8]"}`}>
                    {entry.total}
                  </p>
                  <p className="text-[#94a3b8] text-xs mt-1">{entry.timestamp}</p>
                  <div className="flex justify-center gap-1 mt-2 text-xs">
                    {entry.car > 0 && <span className="text-green-400">🚗{entry.car}</span>}
                    {entry.motorcycle > 0 && <span className="text-yellow-400">🏍️{entry.motorcycle}</span>}
                    {entry.bus > 0 && <span className="text-orange-400">🚌{entry.bus}</span>}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
