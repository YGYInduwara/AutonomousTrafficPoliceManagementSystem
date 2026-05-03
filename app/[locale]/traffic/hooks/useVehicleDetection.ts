'use client';
import { useState, useCallback, useRef } from 'react';

interface Detection {
  class: string;
  confidence: number;
  bbox: [number, number, number, number]; // x1, y1, x2, y2
  center: [number, number];
}

interface VehicleCounts {
  total: number;
  car: number;
  bus: number;
  truck: number;
  motorcycle: number;
  bicycle: number;
  van: number;
  threeWheeler: number;
  other: number;
}

interface DetectionResult {
  success: boolean;
  detections: Detection[];
  counts: VehicleCounts;
  processedImage?: string;
  timestamp: string;
  error?: string;
}

export function useVehicleDetection() {
  const [detecting, setDetecting] = useState(false);
  const [lastResult, setLastResult] = useState<DetectionResult | null>(null);
  const [detectionHistory, setDetectionHistory] = useState<DetectionResult[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [serverStatus, setServerStatus] = useState<'online' | 'offline' | 'unknown'>('unknown');
  const detectionCountRef = useRef(0);

  const detectFromImage = useCallback(async (imageBase64: string): Promise<DetectionResult | null> => {
    setDetecting(true);
    setError(null);

    try {
      // Remove data URL prefix if present
      const base64Data = imageBase64.includes(',') 
        ? imageBase64.split(',')[1] 
        : imageBase64;

      const response = await fetch('/api/traffic/camera/detect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: base64Data }),
        signal: AbortSignal.timeout(15000) // 15 second timeout
      });

      const data = await response.json();

      if (data.success) {
        setServerStatus('online');
        const result: DetectionResult = {
          success: true,
          detections: data.detections || [],
          counts: data.counts || {},
          timestamp: new Date().toISOString(),
        };
        
        setLastResult(result);
        setDetectionHistory(prev => [result, ...prev].slice(0, 50));
        detectionCountRef.current++;
        
        return result;
      } else {
        const errorMsg = data.error || 'Detection failed';
        setError(errorMsg);
        setServerStatus('offline');
        return null;
      }
    } catch (err: any) {
      const errorMsg = err.message || 'Detection request failed';
      setError(errorMsg);
      setServerStatus('offline');
      return null;
    } finally {
      setDetecting(false);
    }
  }, []);

  const detectFromFile = useCallback(async (file: File): Promise<DetectionResult | null> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        const base64 = e.target?.result as string;
        const result = await detectFromImage(base64);
        resolve(result);
      };
      reader.onerror = () => {
        setError('Failed to read file');
        resolve(null);
      };
      reader.readAsDataURL(file);
    });
  }, [detectFromImage]);

  const saveCountToDatabase = useCallback(async (
    junctionId: string,
    direction: string,
    counts: VehicleCounts,
    source: 'CAMERA' | 'MANUAL' | 'SIMULATION' = 'CAMERA'
  ) => {
    try {
      const response = await fetch('/api/traffic/vehicle-count', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          junctionId,
          direction,
          carCount: counts.car,
          busCount: counts.bus,
          truckCount: counts.truck,
          motorcycleCount: counts.motorcycle,
          bicycleCount: counts.bicycle,
          vanCount: counts.van,
          threeWheelerCount: counts.threeWheeler,
          otherCount: counts.other,
          source,
          timestamp: new Date().toISOString(),
        })
      });
      
      const data = await response.json();
      return data.success;
    } catch (err) {
      setError('Failed to save count to database');
      return false;
    }
  }, []);

  const drawDetections = useCallback((
    canvas: HTMLCanvasElement,
    detections: Detection[],
    sourceWidth: number,
    sourceHeight: number
  ) => {
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const scaleX = canvas.width / sourceWidth;
    const scaleY = canvas.height / sourceHeight;

    const vehicleColors: Record<string, string> = {
      car: '#22c55e',
      bus: '#3b82f6',
      truck: '#f97316',
      motorcycle: '#eab308',
      bicycle: '#06b6d4',
      van: '#a855f7',
      threeWheeler: '#ec4899',
      other: '#6b7280',
      motor: '#eab308'
    };

    detections.forEach(det => {
      const [x1, y1, x2, y2] = det.bbox;
      const sx1 = x1 * scaleX;
      const sy1 = y1 * scaleY;
      const sx2 = x2 * scaleX;
      const sy2 = y2 * scaleY;

      const color = vehicleColors[det.class] || '#6b7280';
      
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      ctx.strokeRect(sx1, sy1, sx2 - sx1, sy2 - sy1);

      const label = `${det.class} ${(det.confidence * 100).toFixed(0)}%`;
      ctx.fillStyle = color;
      ctx.fillRect(sx1, sy1 - 24, ctx.measureText(label).width + 8, 24);
      ctx.fillStyle = '#000';
      ctx.font = '12px monospace';
      ctx.fillText(label, sx1 + 4, sy1 - 4);
    });
  }, []);

  const clearHistory = useCallback(() => {
    setDetectionHistory([]);
    setLastResult(null);
    setError(null);
    detectionCountRef.current = 0;
  }, []);

  const checkServerStatus = useCallback(async () => {
    try {
      const response = await fetch('/api/traffic/camera/detect', {
        method: 'OPTIONS',
        signal: AbortSignal.timeout(3000)
      });
      setServerStatus(response.ok ? 'online' : 'offline');
    } catch {
      setServerStatus('offline');
    }
  }, []);

  return {
    detecting,
    lastResult,
    detectionHistory,
    error,
    serverStatus,
    totalDetections: detectionCountRef.current,
    detectFromImage,
    detectFromFile,
    saveCountToDatabase,
    drawDetections,
    clearHistory,
    checkServerStatus
  };
}
