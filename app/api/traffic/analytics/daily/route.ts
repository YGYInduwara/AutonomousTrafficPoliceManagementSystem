import { NextResponse } from 'next/server';
import { getVehicleCountModel } from '@/models/VehicleCount';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const junctionId = searchParams.get('junctionId');
    const date = searchParams.get('date') || new Date().toISOString().split('T')[0];

    const VehicleCount = await getVehicleCountModel();

    const query: any = { date };
    if (junctionId) query.junctionId = junctionId;

    // Aggregate hourly data for the day
    const hourlyData = await VehicleCount.aggregate([
      { $match: query },
      {
        $group: {
          _id: { hour: '$hour', direction: '$direction', junctionId: '$junctionId' },
          avgCount: { $avg: '$count' },
          totalCount: { $sum: '$count' },
          maxCount: { $max: '$count' },
          minCount: { $min: '$count' },
          records: { $sum: 1 }
        }
      },
      { $sort: { '_id.hour': 1 } }
    ]);

    // Summary stats
    const summary = await VehicleCount.aggregate([
      { $match: query },
      {
        $group: {
          _id: '$junctionId',
          totalVehicles: { $sum: '$count' },
          avgPerInterval: { $avg: '$count' },
          peakCount: { $max: '$count' },
          records: { $sum: 1 }
        }
      }
    ]);

    return NextResponse.json({
      success: true,
      data: {
        date,
        hourlyBreakdown: hourlyData,
        summary,
        junctionId: junctionId || 'all'
      }
    });
  } catch (error) {
    console.error('GET daily analytics error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch daily analytics',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
