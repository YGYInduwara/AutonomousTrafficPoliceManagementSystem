import { NextResponse } from 'next/server';
import { getVehicleCountModel } from '@/models/VehicleCount';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const junctionId = searchParams.get('junctionId');
    const date = searchParams.get('date');
    const direction = searchParams.get('direction');

    if (!junctionId || !date) {
      return NextResponse.json({
        success: false,
        error: 'junctionId and date are required'
      }, { status: 400 });
    }

    const VehicleCount = await getVehicleCountModel();
    let query: any = {
      junctionId,
      date
    };

    if (direction) query.direction = direction;

    const intervals = await VehicleCount.find(query)
      .sort({ intervalStart: 1 });

    return NextResponse.json({
      success: true,
      data: intervals
    });

  } catch (error) {
    console.error('GET vehicle count intervals error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch vehicle count intervals',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
