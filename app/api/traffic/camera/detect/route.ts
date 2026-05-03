import { NextResponse } from 'next/server';
import { getVehicleCountModel } from '@/models/VehicleCount';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { junctionId, cameraId, direction, imageData, image, healthCheck } = body;

    // Health check mode - check if Python YOLO server is reachable
    if (healthCheck) {
      try {
        const healthRes = await fetch('http://localhost:5000/health', {
          signal: AbortSignal.timeout(3000)
        });
        if (healthRes.ok) {
          return NextResponse.json({ success: true, serverStatus: 'online' });
        }
      } catch {}
      return NextResponse.json({ success: true, serverStatus: 'offline' });
    }
    
    // Support simple detection mode (no junctionId required for basic detection)
    const actualImageData = image || imageData;
    const isSimpleDetection = !junctionId && !!actualImageData;

    let detectedVehicles = {
      car: 0, bus: 0, truck: 0, motorcycle: 0,
      bicycle: 0, van: 0, threeWheeler: 0, other: 0
    };
    let processedImage: string | null = null;
    let detections: any[] = [];

    // Try Python YOLO detection server first
    if (actualImageData) {
      try {
        const pythonRes = await fetch('http://localhost:5000/detect', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: actualImageData }),
          signal: AbortSignal.timeout(10000)
        });
        if (pythonRes.ok) {
          const result = await pythonRes.json();
          if (result.success) {
            detectedVehicles = {
              car: result.counts?.car || 0,
              bus: result.counts?.bus || 0,
              truck: result.counts?.truck || 0,
              motorcycle: result.counts?.motorcycle || 0,
              bicycle: result.counts?.bicycle || 0,
              van: result.counts?.van || 0,
              threeWheeler: result.counts?.threeWheeler || 0,
              other: result.counts?.other || 0
            };
            processedImage = result.processedImage || null;
            detections = result.detections || [];
          }
        }
      } catch {
        // Python server not running
        if (!isSimpleDetection && junctionId && direction) {
          // Use estimation from historical data only if we have junction context
          const VehicleCount = await getVehicleCountModel();
          const now = new Date();
          const recentCounts = await VehicleCount.find({
            junctionId,
            direction: direction.toUpperCase(),
            dayOfWeek: now.toLocaleDateString('en-US', { weekday: 'long' }),
            hour: now.getHours()
          }).sort({ timestamp: -1 }).limit(10);

          if (recentCounts.length > 0) {
            const avgCount = Math.round(recentCounts.reduce((s: number, c: any) => s + c.count, 0) / recentCounts.length);
            detectedVehicles = {
              car: Math.round(avgCount * 0.45),
              motorcycle: Math.round(avgCount * 0.20),
              bus: Math.round(avgCount * 0.10),
              threeWheeler: Math.round(avgCount * 0.10),
              van: Math.round(avgCount * 0.08),
              truck: Math.round(avgCount * 0.04),
              bicycle: Math.round(avgCount * 0.03),
              other: 0
            };
          }
        }
      }
    }

    // For simple detection mode, return immediately without saving to DB
    if (isSimpleDetection) {
      const totalCount = Object.values(detectedVehicles).reduce((sum, count) => sum + count, 0);
      return NextResponse.json({
        success: true,
        counts: { ...detectedVehicles, total: totalCount },
        detections,
        processedImage,
        timestamp: new Date().toISOString(),
        source: processedImage ? 'YOLO_SERVER' : 'NO_DETECTION'
      });
    }

    // Full detection mode requires junctionId, cameraId, direction
    if (!junctionId || !cameraId || !direction) {
      return NextResponse.json({
        success: false,
        error: 'junctionId, cameraId, and direction are required for database storage'
      }, { status: 400 });
    }

    const totalCount = Object.values(detectedVehicles).reduce((sum, count) => sum + count, 0);

    // Save to database
    const VehicleCount = await getVehicleCountModel();
    const now = new Date();
    const intervalStart = new Date(now);
    intervalStart.setSeconds(0, 0);
    intervalStart.setMinutes(now.getMinutes() < 30 ? 0 : 30);
    const intervalEnd = new Date(intervalStart);
    intervalEnd.setMinutes(intervalEnd.getMinutes() + 30);

    const vehicleCount = new VehicleCount({
      junctionId,
      direction: direction.toUpperCase(),
      cameraId,
      count: totalCount,
      vehicleTypes: detectedVehicles,
      timestamp: now,
      intervalStart,
      intervalEnd,
      dayOfWeek: now.toLocaleDateString('en-US', { weekday: 'long' }),
      hour: now.getHours(),
      minute: now.getMinutes() < 30 ? 0 : 30,
      date: now.toISOString().split('T')[0],
      week: Math.ceil(((now.getTime() - new Date(now.getFullYear(), 0, 1).getTime()) / 86400000 + 1) / 7),
      month: now.getMonth() + 1,
      year: now.getFullYear(),
      source: 'CAMERA'
    });

    await vehicleCount.save();

    return NextResponse.json({
      success: true,
      data: {
        junctionId,
        cameraId,
        direction,
        totalCount,
        vehicleTypes: detectedVehicles,
        detections,
        processedImage,
        timestamp: vehicleCount.timestamp,
        source: imageData ? (processedImage ? 'YOLO_SERVER' : 'HISTORICAL_ESTIMATE') : 'NO_IMAGE'
      }
    });

  } catch (error) {
    console.error('POST camera detect error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to process camera detection',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
