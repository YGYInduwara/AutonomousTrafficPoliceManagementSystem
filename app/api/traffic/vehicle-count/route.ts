import { NextResponse } from 'next/server';
import { getVehicleCountModel } from '@/models/VehicleCount';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const junctionId = searchParams.get('junctionId');
    const direction = searchParams.get('direction');
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const limit = parseInt(searchParams.get('limit') || '100');

    const VehicleCount = await getVehicleCountModel();
    let query: any = {};

    if (junctionId) query.junctionId = junctionId;
    if (direction) query.direction = direction;
    if (from || to) {
      query.timestamp = {};
      if (from) query.timestamp.$gte = new Date(from);
      if (to) query.timestamp.$lte = new Date(to);
    }

    const counts = await VehicleCount.find(query)
      .sort({ timestamp: -1 })
      .limit(Math.min(limit, 1000));

    return NextResponse.json({
      success: true,
      data: counts
    });

  } catch (error) {
    console.error('GET vehicle counts error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch vehicle counts',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { junctionId, direction, count, vehicleTypes, source, cameraId } = body;

    if (!junctionId || !direction || count === undefined) {
      return NextResponse.json({
        success: false,
        error: 'Missing required fields: junctionId, direction, count'
      }, { status: 400 });
    }

    const timestamp = new Date();
    const intervalStart = new Date(timestamp);
    intervalStart.setMinutes(Math.floor(intervalStart.getMinutes() / 30) * 30, 0, 0);
    const intervalEnd = new Date(intervalStart);
    intervalEnd.setMinutes(intervalEnd.getMinutes() + 30);

    const VehicleCount = await getVehicleCountModel();
    const countDoc = await VehicleCount.create({
      junctionId,
      direction,
      cameraId,
      count,
      vehicleTypes: vehicleTypes || {},
      timestamp,
      intervalStart,
      intervalEnd,
      dayOfWeek: timestamp.toLocaleDateString('en-US', { weekday: 'long' }),
      hour: timestamp.getHours(),
      minute: timestamp.getMinutes(),
      date: timestamp.toISOString().split('T')[0],
      week: Math.ceil((timestamp.getTime() - new Date(timestamp.getFullYear(), 0, 1).getTime()) / (1000 * 60 * 60 * 24 * 7)),
      month: timestamp.getMonth() + 1,
      year: timestamp.getFullYear(),
      source: source || 'CAMERA'
    });

    return NextResponse.json({
      success: true,
      data: countDoc
    }, { status: 201 });

  } catch (error) {
    console.error('POST vehicle count error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to save vehicle count',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
