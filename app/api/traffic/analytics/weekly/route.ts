import { NextResponse } from 'next/server';
import { getVehicleCountModel } from '@/models/VehicleCount';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const junctionId = searchParams.get('junctionId');
    const weeksBack = parseInt(searchParams.get('weeks') || '4');

    const VehicleCount = await getVehicleCountModel();
    const startDate = new Date(Date.now() - weeksBack * 7 * 24 * 60 * 60 * 1000);

    const query: any = { timestamp: { $gte: startDate } };
    if (junctionId) query.junctionId = junctionId;

    // Weekly patterns by day of week and hour
    const weeklyPattern = await VehicleCount.aggregate([
      { $match: query },
      {
        $group: {
          _id: { dayOfWeek: '$dayOfWeek', hour: '$hour', direction: '$direction' },
          avgCount: { $avg: '$count' },
          totalCount: { $sum: '$count' },
          records: { $sum: 1 }
        }
      },
      { $sort: { '_id.hour': 1 } }
    ]);

    // Day of week summary
    const dailySummary = await VehicleCount.aggregate([
      { $match: query },
      {
        $group: {
          _id: '$dayOfWeek',
          avgCount: { $avg: '$count' },
          totalVehicles: { $sum: '$count' },
          peakCount: { $max: '$count' },
          records: { $sum: 1 }
        }
      }
    ]);

    // Peak hours per day
    const peakHours = await VehicleCount.aggregate([
      { $match: query },
      {
        $group: {
          _id: { dayOfWeek: '$dayOfWeek', hour: '$hour' },
          avgCount: { $avg: '$count' }
        }
      },
      { $sort: { avgCount: -1 } },
      {
        $group: {
          _id: '$_id.dayOfWeek',
          peakHour: { $first: '$_id.hour' },
          peakAvgCount: { $first: '$avgCount' }
        }
      }
    ]);

    return NextResponse.json({
      success: true,
      data: {
        weeksAnalyzed: weeksBack,
        weeklyPattern,
        dailySummary,
        peakHours,
        junctionId: junctionId || 'all'
      }
    });
  } catch (error) {
    console.error('GET weekly analytics error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch weekly analytics',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
