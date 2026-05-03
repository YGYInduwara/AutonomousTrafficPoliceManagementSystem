import { NextResponse } from 'next/server';
import { getJunctionModel } from '@/models/Junction';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const junctionId = searchParams.get('junctionId');
    const cameraId = searchParams.get('cameraId');
    const source = searchParams.get('source');

    // If no params provided, return local webcam fallback info
    // This allows ESP32 code to call it without params for status check
    if (!junctionId || !cameraId) {
      // Return info about available camera modes
      return NextResponse.json({
        success: true,
        data: {
          mode: 'local',
          message: 'Use browser webcam for local streaming',
          availableSources: ['LAPTOP', 'ESP32-CAM', 'UPLOAD'],
          streamUrl: null,
          hint: 'For junction cameras, provide junctionId and cameraId parameters'
        }
      });
    }

    const Junction = await getJunctionModel();
    const junction = await Junction.findOne({ junctionId });

    if (!junction) {
      return NextResponse.json({
        success: false,
        error: 'Junction not found'
      }, { status: 404 });
    }

    const camera = junction.cameras.find((cam: any) => cam.cameraId === cameraId);

    if (!camera) {
      return NextResponse.json({
        success: false,
        error: 'Camera not found'
      }, { status: 404 });
    }

    if (!camera.isActive) {
      return NextResponse.json({
        success: false,
        error: 'Camera is not active'
      }, { status: 400 });
    }

    // In a real implementation, you would proxy the camera stream
    // For now, return stream info
    return NextResponse.json({
      success: true,
      data: {
        junctionId,
        cameraId,
        direction: camera.direction,
        type: camera.type,
        streamUrl: camera.streamUrl,
        isActive: camera.isActive,
        // In production, you might return a proxied stream URL or handle the stream directly
        proxyUrl: `/api/traffic/camera/stream/proxy?junctionId=${junctionId}&cameraId=${cameraId}`
      }
    });

  } catch (error) {
    console.error('GET camera stream error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to get camera stream',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

// Optional: Add a proxy endpoint for actual stream proxying
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { junctionId, cameraId, action } = body;

    if (!junctionId || !cameraId || !action) {
      return NextResponse.json({
        success: false,
        error: 'junctionId, cameraId, and action are required'
      }, { status: 400 });
    }

    const Junction = await getJunctionModel();
    const junction = await Junction.findOne({ junctionId });

    if (!junction) {
      return NextResponse.json({
        success: false,
        error: 'Junction not found'
      }, { status: 404 });
    }

    const camera = junction.cameras.find((cam: any) => cam.cameraId === cameraId);

    if (!camera) {
      return NextResponse.json({
        success: false,
        error: 'Camera not found'
      }, { status: 404 });
    }

    if (action === 'start') {
      // In real implementation, start camera stream
      await Junction.updateOne(
        { 'cameras.cameraId': cameraId },
        { $set: { 'cameras.$.isActive': true } }
      );

      return NextResponse.json({
        success: true,
        data: {
          junctionId,
          cameraId,
          action: 'started',
          isActive: true
        }
      });

    } else if (action === 'stop') {
      // In real implementation, stop camera stream
      await Junction.updateOne(
        { 'cameras.cameraId': cameraId },
        { $set: { 'cameras.$.isActive': false } }
      );

      return NextResponse.json({
        success: true,
        data: {
          junctionId,
          cameraId,
          action: 'stopped',
          isActive: false
        }
      });

    } else {
      return NextResponse.json({
        success: false,
        error: 'Invalid action. Use "start" or "stop"'
      }, { status: 400 });
    }

  } catch (error) {
    console.error('POST camera stream error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to control camera stream',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
