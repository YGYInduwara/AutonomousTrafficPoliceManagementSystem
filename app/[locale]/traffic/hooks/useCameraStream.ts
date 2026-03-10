'use client';
import { useState, useEffect, useRef, useCallback } from 'react';

export type CameraSource = 'ESP32-CAM' | 'LAPTOP' | 'NONE';

export function useCameraStream(source: CameraSource = 'NONE') {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const animationRef = useRef<number | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fps, setFps] = useState(0);
  const [frameCount, setFrameCount] = useState(0);
  const [lastFrameTime, setLastFrameTime] = useState(Date.now());
  const [connectionStatus, setConnectionStatus] = useState<'connected' | 'disconnected' | 'connecting'>('disconnected');

  // ESP32-CAM: Fetch raw RGB565 frame and render to canvas
  const fetchESP32Frame = useCallback(async () => {
    if (!canvasRef.current) return;
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;

    try {
      setConnectionStatus('connecting');
      const response = await fetch('/api/traffic/camera/stream', {
        signal: AbortSignal.timeout(5000)
      });
      
      if (!response.ok) {
        throw new Error(`Camera returned status ${response.status}`);
      }

      const buffer = await response.arrayBuffer();
      const data = new Uint16Array(buffer);
      
      // ESP32-CAM resolution: 160x120
      const width = 160;
      const height = 120;
      
      if (data.length !== width * height) {
        throw new Error(`Invalid frame size: expected ${width * height}, got ${data.length}`);
      }

      const imageData = ctx.createImageData(width, height);
      
      for (let i = 0; i < data.length; i++) {
        // Byte swap (ESP32 sends little-endian)
        const rgb565 = ((data[i] & 0xFF) << 8) | ((data[i] >> 8) & 0xFF);
        
        // Convert RGB565 to RGBA
        const r = (rgb565 >> 11) & 0x1F; // 5 bits
        const g = (rgb565 >> 5) & 0x3F;  // 6 bits
        const b = rgb565 & 0x1F;         // 5 bits
        
        const idx = i * 4;
        imageData.data[idx] = (r << 3) | (r >> 2);     // Red
        imageData.data[idx + 1] = (g << 2) | (g >> 4); // Green
        imageData.data[idx + 2] = (b << 3) | (b >> 2); // Blue
        imageData.data[idx + 3] = 255;                  // Alpha
      }

      ctx.putImageData(imageData, 0, 0);
      setConnectionStatus('connected');
      setError(null);
      
      // Calculate FPS
      const now = Date.now();
      const elapsed = now - lastFrameTime;
      if (elapsed > 0) {
        setFps(Math.round(1000 / elapsed));
      }
      setLastFrameTime(now);
      setFrameCount(prev => prev + 1);
      
    } catch (err: any) {
      setConnectionStatus('disconnected');
      setError(err.message || 'Failed to fetch ESP32-CAM frame');
    }
  }, [lastFrameTime]);

  // Start ESP32-CAM streaming loop
  const startESP32Stream = useCallback(() => {
    setIsStreaming(true);
    const loop = async () => {
      if (!isStreaming) return;
      await fetchESP32Frame();
      animationRef.current = requestAnimationFrame(() => {
        setTimeout(loop, 100); // ~10 FPS max for ESP32
      });
    };
    loop();
  }, [fetchESP32Frame, isStreaming]);

  // Start laptop webcam
  const startWebcam = useCallback(async () => {
    try {
      setConnectionStatus('connecting');
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { width: 640, height: 480, facingMode: 'environment' }
      });
      
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        setIsStreaming(true);
        setConnectionStatus('connected');
        setError(null);
      }
    } catch (err: any) {
      setConnectionStatus('disconnected');
      setError('Failed to access webcam: ' + (err.message || 'Permission denied'));
    }
  }, []);

  // Stop all streams
  const stopStream = useCallback(() => {
    setIsStreaming(false);
    
    if (animationRef.current) {
      cancelAnimationFrame(animationRef.current);
      animationRef.current = null;
    }
    
    if (videoRef.current?.srcObject) {
      const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
      tracks.forEach(track => track.stop());
      videoRef.current.srcObject = null;
    }
    
    setConnectionStatus('disconnected');
  }, []);

  // Capture current frame as base64 JPEG
  const captureFrame = useCallback((): string | null => {
    let captureCanvas: HTMLCanvasElement | null = null;
    
    if (source === 'ESP32-CAM' && canvasRef.current) {
      captureCanvas = document.createElement('canvas');
      captureCanvas.width = 160;
      captureCanvas.height = 120;
      const ctx = captureCanvas.getContext('2d');
      if (ctx && canvasRef.current) {
        ctx.drawImage(canvasRef.current, 0, 0);
      }
    } else if (source === 'LAPTOP' && videoRef.current) {
      captureCanvas = document.createElement('canvas');
      captureCanvas.width = videoRef.current.videoWidth || 640;
      captureCanvas.height = videoRef.current.videoHeight || 480;
      const ctx = captureCanvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0);
      }
    }
    
    if (!captureCanvas) return null;
    return captureCanvas.toDataURL('image/jpeg', 0.8);
  }, [source]);

  // Auto-start based on source
  useEffect(() => {
    if (source === 'ESP32-CAM') {
      startESP32Stream();
    } else if (source === 'LAPTOP') {
      startWebcam();
    }
    
    return () => {
      stopStream();
    };
  }, [source, startESP32Stream, startWebcam, stopStream]);

  return {
    canvasRef,
    videoRef,
    isStreaming,
    error,
    fps,
    frameCount,
    connectionStatus,
    startESP32Stream,
    startWebcam,
    stopStream,
    captureFrame
  };
}
