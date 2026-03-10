import { NextResponse } from 'next/server';
import { getJunctionModel } from '@/models/Junction';

// Proxy ESP32-CAM capture - fetches a frame server-side to avoid CORS
export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const ip = searchParams.get('ip');
    const junctionId = searchParams.get('junctionId');
    const cameraId = searchParams.get('cameraId');

    let cameraIp = ip;

    // If junctionId + cameraId provided, look up IP from database
    if (!cameraIp && junctionId && cameraId) {
      const Junction = await getJunctionModel();
      const junction = await Junction.findOne({ junctionId });
      if (junction) {
        const camera = junction.cameras.find((c: any) => c.cameraId === cameraId);
        if (camera) {
          cameraIp = camera.ip;
        }
      }
    }

    if (!cameraIp) {
      return NextResponse.json(
        { success: false, error: 'Camera IP not found. Provide ip, or junctionId + cameraId.' },
        { status: 400 }
      );
    }

    // Fetch raw RGB565 frame from ESP32-CAM /stream endpoint
    const streamUrl = `http://${cameraIp}/stream`;
    const res = await fetch(streamUrl, {
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      return NextResponse.json(
        { success: false, error: `ESP32-CAM returned ${res.status}` },
        { status: 502 }
      );
    }

    const buffer = await res.arrayBuffer();

    // Return raw RGB565 binary data
    return new NextResponse(Buffer.from(buffer), {
      status: 200,
      headers: {
        'Content-Type': 'application/octet-stream',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
        'X-Frame-Width': '160',
        'X-Frame-Height': '120',
      },
    });
  } catch (error: any) {
    console.error('ESP32-CAM capture proxy error:', error?.message);
    return NextResponse.json(
      { success: false, error: 'Failed to reach ESP32-CAM: ' + (error?.message || 'timeout') },
      { status: 502 }
    );
  }
}
