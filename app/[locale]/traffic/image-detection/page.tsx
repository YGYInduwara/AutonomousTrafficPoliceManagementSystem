"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { Upload, ImagePlus, BarChart3, Car, Trash2, Download } from "lucide-react";

interface DetectionResult {
  totalCount: number;
  vehicleTypes: Record<string, number>;
  detections: { class: string; confidence: number; bbox: number[] }[];
  processedImage?: string | null;
  source: string;
}

export default function ImageDetectionPage() {
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [fileName, setFileName] = useState("");
  const [isDetecting, setIsDetecting] = useState(false);
  const [result, setResult] = useState<DetectionResult | null>(null);
  const [junctionId, setJunctionId] = useState("J001");
  const [direction, setDirection] = useState("SOUTH");
  const [junctions, setJunctions] = useState<any[]>([]);
  const [history, setHistory] = useState<DetectionResult[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);

  // Fetch junctions on mount
  useEffect(() => {
    let cancelled = false;

    fetch("/api/traffic/junctions")
      .then((r) => r.json())
      .then((d) => {
        if (cancelled || !d.success) return;
        const nextJunctions = d.data || [];
        setJunctions(nextJunctions);
        if (nextJunctions.length > 0) {
          setJunctionId((current) => current || nextJunctions[0].junctionId);
        }
      })
      .catch((error) => {
        console.error("Failed to fetch junctions:", error);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleFile = useCallback((file: File) => {
    if (!file.type.startsWith("image/")) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      setSelectedImage(e.target?.result as string);
      setResult(null);
    };
    reader.readAsDataURL(file);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragActive(false);
    if (e.dataTransfer.files?.[0]) handleFile(e.dataTransfer.files[0]);
  }, [handleFile]);

  const handleDetect = async () => {
    if (!selectedImage) return;
    setIsDetecting(true);
    try {
      const res = await fetch("/api/traffic/camera/detect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          junctionId,
          cameraId: "UPLOAD",
          direction,
          imageData: selectedImage
        })
      });
      const data = await res.json();
      if (data.success) {
        const detection: DetectionResult = {
          totalCount: data.data.totalCount,
          vehicleTypes: data.data.vehicleTypes,
          detections: data.data.detections || [],
          processedImage: data.data.processedImage,
          source: data.data.source || "CAMERA"
        };
        setResult(detection);
        setHistory(prev => [detection, ...prev].slice(0, 10));
      }
    } catch (err) {
      console.error("Detection failed:", err);
    } finally {
      setIsDetecting(false);
    }
  };

  const vehicleLabels: Record<string, string> = {
    car: "🚗 Car",
    bus: "🚌 Bus",
    truck: "🚛 Truck",
    motorcycle: "🏍️ Motorcycle",
    bicycle: "🚲 Bicycle",
    van: "🚐 Van",
    threeWheeler: "🛺 Three-Wheeler",
    other: "🚙 Other"
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-[#f0f4f8]">Image Detection</h1>
        <p className="text-[#94a3b8] mt-2">Upload images to detect and count vehicles using AI</p>
      </div>

      {/* Junction & Direction Selection */}
      <div className="flex flex-wrap gap-4">
        <div>
          <label className="block text-sm text-[#94a3b8] mb-1">Junction</label>
          <select
            value={junctionId}
            onChange={(e) => setJunctionId(e.target.value)}
            disabled={junctions.length === 0}
            className="bg-[#0f2847] border border-[#1e3a5f] text-[#f0f4f8] rounded-lg px-3 py-2 text-sm"
          >
            {junctions.map((j: any) => (
              <option key={j.junctionId} value={j.junctionId}>{j.name} ({j.junctionId})</option>
            ))}
            {junctions.length === 0 && <option value="">No junctions available</option>}
          </select>
          {junctions.length === 0 && (
            <p className="text-xs text-amber-300 mt-2">Create a junction first before saving image detections.</p>
          )}
        </div>
        <div>
          <label className="block text-sm text-[#94a3b8] mb-1">Direction</label>
          <select
            value={direction}
            onChange={(e) => setDirection(e.target.value)}
            className="bg-[#0f2847] border border-[#1e3a5f] text-[#f0f4f8] rounded-lg px-3 py-2 text-sm"
          >
            {["NORTH", "SOUTH", "EAST", "WEST"].map(d => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upload Zone */}
        <div className="space-y-4">
          <div
            className={`bg-[#0f2847] border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
              dragActive ? "border-[#0ea5e9] bg-[#0ea5e9]/5" : "border-[#1e3a5f] hover:border-[#0ea5e9]/50"
            }`}
            onDragOver={(e) => { e.preventDefault(); setDragActive(true); }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current?.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => { if (e.target.files?.[0]) handleFile(e.target.files[0]); }}
            />
            {selectedImage ? (
              <div>
                <img src={selectedImage} alt="Selected" className="max-h-64 mx-auto rounded-lg mb-4" />
                <p className="text-[#94a3b8] text-sm">{fileName}</p>
              </div>
            ) : (
              <div className="text-[#94a3b8] py-8">
                <ImagePlus className="w-16 h-16 mx-auto mb-4 opacity-50" />
                <p className="text-lg mb-2">Drag & drop images or click to upload</p>
                <p className="text-sm">Supports JPEG, PNG, WebP</p>
              </div>
            )}
          </div>

          <div className="flex gap-3">
            <button
              onClick={handleDetect}
              disabled={!selectedImage || isDetecting || junctions.length === 0}
              className="flex-1 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 disabled:opacity-50 text-white font-medium py-3 rounded-lg flex items-center justify-center gap-2 transition-colors"
            >
              {isDetecting ? (
                <><div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" /> Detecting...</>
              ) : (
                <><Upload className="w-5 h-5" /> Detect Vehicles</>
              )}
            </button>
            {selectedImage && (
              <button
                onClick={() => { setSelectedImage(null); setResult(null); setFileName(""); }}
                className="px-4 bg-[#1e3a5f] hover:bg-[#ef4444]/20 text-[#94a3b8] hover:text-[#ef4444] rounded-lg transition-colors"
              >
                <Trash2 className="w-5 h-5" />
              </button>
            )}
          </div>
        </div>

        {/* Results */}
        <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
          <h3 className="text-[#f0f4f8] font-bold mb-4 flex items-center gap-2">
            <BarChart3 className="w-5 h-5 text-[#0ea5e9]" /> Detection Results
          </h3>

          {result ? (
            <div className="space-y-4">
              {/* Total Count */}
              <div className="bg-[#0ea5e9]/10 border border-[#0ea5e9]/30 rounded-lg p-4 text-center">
                <div className="text-4xl font-bold text-[#0ea5e9]">{result.totalCount}</div>
                <div className="text-sm text-[#94a3b8]">Total Vehicles Detected</div>
                <div className="text-xs text-[#64748b] mt-1">Source: {result.source}</div>
              </div>

              {/* Vehicle Type Breakdown */}
              <div className="space-y-2">
                {Object.entries(result.vehicleTypes)
                  .filter(([, count]) => count > 0)
                  .sort(([, a], [, b]) => b - a)
                  .map(([type, count]) => {
                    const maxCount = Math.max(...Object.values(result.vehicleTypes));
                    const pct = maxCount > 0 ? (count / maxCount) * 100 : 0;
                    return (
                      <div key={type} className="flex items-center gap-3">
                        <span className="w-36 text-sm text-[#94a3b8]">{vehicleLabels[type] || type}</span>
                        <div className="flex-1 bg-[#1e3a5f] rounded-full h-4 overflow-hidden">
                          <div
                            className="bg-[#0ea5e9] h-full rounded-full transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <span className="w-8 text-right text-sm font-bold text-[#f0f4f8]">{count}</span>
                      </div>
                    );
                  })}
              </div>

              {/* Processed Image */}
              {result.processedImage && (
                <div>
                  <h4 className="text-sm text-[#94a3b8] mb-2">Processed Image (with detections)</h4>
                  <img src={result.processedImage} alt="Processed" className="w-full rounded-lg" />
                </div>
              )}
            </div>
          ) : (
            <div className="text-[#94a3b8] text-sm text-center py-12">
              <Car className="w-16 h-16 mx-auto mb-4 opacity-30" />
              Upload an image and click &quot;Detect Vehicles&quot; to see results
            </div>
          )}
        </div>
      </div>

      {/* Detection History */}
      {history.length > 0 && (
        <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
          <h3 className="text-[#f0f4f8] font-bold mb-4">Detection History</h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
            {history.map((h, i) => (
              <div key={i} className="bg-[#0a1628] rounded-lg p-3 text-center">
                <div className="text-2xl font-bold text-[#0ea5e9]">{h.totalCount}</div>
                <div className="text-xs text-[#64748b]">vehicles</div>
                <div className="text-xs text-[#94a3b8] mt-1">
                  {Object.entries(h.vehicleTypes)
                    .filter(([,c]) => c > 0)
                    .map(([t, c]) => `${t}: ${c}`)
                    .slice(0, 3)
                    .join(", ")}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
