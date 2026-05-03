"use client";

import { useState, useEffect } from "react";
import { ESP32CamViewer } from "./ESP32CamViewer";
import { WebcamViewer } from "./WebcamViewer";
import { ImageUploadDetector } from "./ImageUploadDetector";
import { LoadingSpinner } from "./LoadingSpinner";

type CameraSource = "ESP32" | "WEBCAM" | "UPLOAD" | "NONE";

interface CameraFeedProps {
  junctionId?: string;
  direction?: string;
  onCountUpdate?: (count: number, vehicleTypes: any) => void;
  className?: string;
}

export function CameraFeed({
  junctionId,
  direction,
  onCountUpdate,
  className = ""
}: CameraFeedProps) {
  const [source, setSource] = useState<CameraSource>("NONE");
  const [junctions, setJunctions] = useState<any[]>([]);
  const [selectedJunction, setSelectedJunction] = useState(junctionId || "");
  const [selectedDirection, setSelectedDirection] = useState(direction || "");
  const [autoSave, setAutoSave] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchJunctions = async () => {
      try {
        const res = await fetch("/api/traffic/junctions");
        if (res.ok) {
          const data = await res.json();
          setJunctions(data.data || []);
          if (!selectedJunction && data.data?.length > 0) {
            setSelectedJunction(data.data[0].junctionId);
          }
        }
      } catch (err) {
        console.error("Failed to fetch junctions:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchJunctions();
  }, [selectedJunction]);

  const handleDetectionResult = (result: any) => {
    // Propagate detection results to parent
    if (result && result.counts && onCountUpdate) {
      onCountUpdate(result.counts.total || 0, result.counts);
    }

    if (autoSave && selectedJunction && selectedDirection && result?.counts) {
      // Save to database - API expects count (total) and vehicleTypes (object)
      const total = result.counts.total || (
        (result.counts.car || 0) +
        (result.counts.bus || 0) +
        (result.counts.truck || 0) +
        (result.counts.motorcycle || 0) +
        (result.counts.bicycle || 0) +
        (result.counts.van || 0) +
        (result.counts.threeWheeler || 0) +
        (result.counts.other || 0)
      );
      
      fetch('/api/traffic/vehicle-count', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          junctionId: selectedJunction,
          direction: selectedDirection,
          count: total,
          vehicleTypes: {
            car: result.counts.car || 0,
            bus: result.counts.bus || 0,
            truck: result.counts.truck || 0,
            motorcycle: result.counts.motorcycle || 0,
            bicycle: result.counts.bicycle || 0,
            van: result.counts.van || 0,
            threeWheeler: result.counts.threeWheeler || 0,
            other: result.counts.other || 0,
          },
          source: 'CAMERA',
        })
      }).catch(err => console.error("Failed to save detection:", err));
    }
  };

  const directions = ["NORTH", "SOUTH", "EAST", "WEST"];

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Camera Source Selector */}
      <div className="flex gap-2">
        {[
          { key: "NONE", label: "Select Camera" },
          { key: "ESP32", label: "🎥 ESP32-CAM" },
          { key: "WEBCAM", label: "💻 Laptop Webcam" },
          { key: "UPLOAD", label: "📤 Upload Image" },
        ].map((option) => (
          <button
            key={option.key}
            onClick={() => setSource(option.key as CameraSource)}
            className={`px-4 py-2 rounded-lg font-semibold transition-colors ${
              source === option.key
                ? "bg-[#0ea5e9] text-white"
                : "bg-[#1a3a5c] text-[#94a3b8] hover:bg-[#1e3a5c]"
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      {/* Junction and Direction Selectors */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-[#94a3b8] text-sm mb-2">Junction</label>
          <select
            value={selectedJunction}
            onChange={(e) => setSelectedJunction(e.target.value)}
            className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
          >
            <option value="">Select Junction</option>
            {junctions.map((j) => (
              <option key={j.junctionId} value={j.junctionId}>
                {j.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[#94a3b8] text-sm mb-2">Direction</label>
          <select
            value={selectedDirection}
            onChange={(e) => setSelectedDirection(e.target.value)}
            className="w-full px-3 py-2 bg-[#1a3a5c] border border-[#1e3a5f] rounded-lg text-[#f0f4f8] focus:outline-none focus:border-[#0ea5e9]"
          >
            <option value="">Select Direction</option>
            {directions.map((dir) => (
              <option key={dir} value={dir}>
                {dir}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Auto-Save Toggle */}
      <label className="flex items-center gap-3 px-4 py-2 bg-[#0f2847] border border-[#1e3a5f] rounded-lg cursor-pointer hover:bg-[#1a3a5c] transition-colors">
        <input
          type="checkbox"
          checked={autoSave}
          onChange={(e) => setAutoSave(e.target.checked)}
          className="w-4 h-4"
        />
        <span className="text-[#94a3b8] text-sm">Auto-save detections to database</span>
      </label>

      {/* Camera Feed Renderer */}
      {loading ? (
        <LoadingSpinner />
      ) : source === "NONE" ? (
        <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-8 text-center">
          <p className="text-[#94a3b8]">Select a camera source to get started</p>
        </div>
      ) : source === "ESP32" ? (
        <ESP32CamViewer
          onDetectionResult={handleDetectionResult}
          autoDetect={autoSave}
        />
      ) : source === "WEBCAM" ? (
        <WebcamViewer
          onDetectionResult={handleDetectionResult}
          autoDetect={autoSave}
        />
      ) : (
        <ImageUploadDetector
          junctionId={selectedJunction}
          onDetectionComplete={handleDetectionResult}
        />
      )}
    </div>
  );
}
