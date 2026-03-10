"use client";

import { useRef, useState } from "react";
import { useVehicleDetection } from "../hooks/useVehicleDetection";
import { Upload, Trash2, Download } from "lucide-react";

interface ImageUploadDetectorProps {
  junctionId?: string;
  onDetectionComplete?: (result: any) => void;
  className?: string;
}

export function ImageUploadDetector({
  junctionId,
  onDetectionComplete,
  className = ""
}: ImageUploadDetectorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { detectFromFile, lastResult, detecting, error, detectionHistory } =
    useVehicleDetection();
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const handleFileSelect = async (file: File) => {
    if (!file.type.startsWith("image/")) {
      alert("Please select an image file");
      return;
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      setSelectedImage(e.target?.result as string);
      setSelectedFile(file);
    };
    reader.readAsDataURL(file);
  };

  const handleDetect = async () => {
    if (!selectedFile) return;
    const result = await detectFromFile(selectedFile);
    onDetectionComplete?.(result);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.currentTarget.classList.add("bg-[#1e3a5f]");
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.currentTarget.classList.remove("bg-[#1e3a5f]");
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.currentTarget.classList.remove("bg-[#1e3a5f]");
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFileSelect(files[0]);
    }
  };

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Upload Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className="border-2 border-dashed border-[#1e3a5f] rounded-xl p-8 text-center cursor-pointer hover:border-[#0ea5e9] transition-colors bg-[#0f2847]/50"
        onClick={() => fileInputRef.current?.click()}
      >
        <Upload className="w-12 h-12 text-[#0ea5e9] mx-auto mb-3" />
        <p className="text-[#f0f4f8] font-semibold mb-1">Drop image here or click to browse</p>
        <p className="text-[#94a3b8] text-sm">Supports JPEG, PNG, WebP</p>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={(e) => {
            if (e.target.files?.[0]) handleFileSelect(e.target.files[0]);
          }}
          className="hidden"
        />
      </div>

      {/* Selected Image Preview */}
      {selectedImage && (
        <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4">
          <img
            src={selectedImage}
            alt="Selected"
            className="w-full max-w-md mx-auto rounded-lg mb-4"
          />
          <button
            onClick={handleDetect}
            disabled={detecting}
            className="w-full px-4 py-2 bg-[#0ea5e9] hover:bg-[#0ea5e9]/80 disabled:opacity-50 text-white rounded-lg font-semibold transition-colors"
          >
            {detecting ? "Detecting..." : "🔍 Detect Vehicles"}
          </button>
          <button
            onClick={() => {
              setSelectedImage(null);
              setSelectedFile(null);
            }}
            className="w-full mt-2 px-4 py-2 bg-red-600/20 hover:bg-red-600/30 text-red-400 rounded-lg font-semibold transition-colors flex items-center justify-center gap-2"
          >
            <Trash2 className="w-4 h-4" />
            Clear
          </button>
        </div>
      )}

      {/* Error Display */}
      {error && (
        <div className="bg-red-900/30 border border-red-600 rounded-xl p-4 text-red-400 text-sm">
          {error}
        </div>
      )}

      {/* Detection Results */}
      {lastResult && lastResult.success && (
        <div className="space-y-4">
          {/* Vehicle Count Summary */}
          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
            <h3 className="text-[#f0f4f8] font-bold mb-4">Detection Results</h3>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="text-center">
                <p className="text-3xl font-bold text-[#0ea5e9]">{lastResult.counts?.total || 0}</p>
                <p className="text-[#94a3b8] text-sm">Total</p>
              </div>
              {[
                { key: "car", icon: "🚗" },
                { key: "bus", icon: "🚌" },
                { key: "truck", icon: "🚛" },
                { key: "motorcycle", icon: "🏍️" },
                { key: "bicycle", icon: "🚲" },
                { key: "van", icon: "🚐" },
                { key: "threeWheeler", icon: "🛺" },
                { key: "other", icon: "🚙" },
              ].map((item) => (
                <div key={item.key} className="text-center">
                  <p className="text-2xl">{item.icon}</p>
                  <p className="text-[#f0f4f8] font-semibold">
                    {lastResult.counts?.[item.key as keyof typeof lastResult.counts] || 0}
                  </p>
                  <p className="text-[#94a3b8] text-xs capitalize">{item.key}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Detection List */}
          <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-6">
            <h3 className="text-[#f0f4f8] font-bold mb-4">Detections ({lastResult.detections?.length || 0})</h3>
            <div className="space-y-2 max-h-48 overflow-y-auto">
              {lastResult.detections?.slice(0, 10).map((det, idx) => (
                <div key={idx} className="flex justify-between items-center bg-[#1a3a5c] p-2 rounded">
                  <span className="text-[#94a3b8] text-sm capitalize">{det.class}</span>
                  <span className="text-[#0ea5e9] font-semibold">
                    {(det.confidence * 100).toFixed(0)}%
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Download Button */}
          <button className="w-full px-4 py-2 bg-[#1a3a5c] hover:bg-[#1e3a5c] text-[#0ea5e9] rounded-lg font-semibold transition-colors flex items-center justify-center gap-2">
            <Download className="w-4 h-4" />
            Download Annotated Image
          </button>
        </div>
      )}

      {/* Detection History */}
      {detectionHistory.length > 0 && (
        <div className="bg-[#0f2847] border border-[#1e3a5f] rounded-xl p-4">
          <h3 className="text-[#f0f4f8] font-bold mb-3 text-sm">Recent Detections</h3>
          <div className="flex gap-2 overflow-x-auto pb-2">
            {detectionHistory.slice(0, 10).map((result, idx) => (
              <div
                key={idx}
                className="flex-shrink-0 bg-[#1a3a5c] rounded-lg p-2 cursor-pointer hover:bg-[#1e3a5c] transition-colors text-center"
              >
                <p className="text-[#f0f4f8] font-semibold">{result.counts?.total || 0}</p>
                <p className="text-[#94a3b8] text-xs">
                  {new Date(result.timestamp).toLocaleTimeString()}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
