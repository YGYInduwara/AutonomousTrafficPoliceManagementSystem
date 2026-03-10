import { NextResponse } from 'next/server';
import { getVehicleCountModel } from '@/models/VehicleCount';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const junctionId = searchParams.get('junctionId');
    const period1Start = searchParams.get('period1Start');
    const period1End = searchParams.get('period1End');
    const period2Start = searchParams.get('period2Start');
    const period2End = searchParams.get('period2End');

    const VehicleCount = await getVehicleCountModel();

    // Default: compare this week vs last week
    const now = new Date();
    const thisWeekStart = period1Start ? new Date(period1Start) : new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const thisWeekEnd = period1End ? new Date(period1End) : now;
    const lastWeekStart = period2Start ? new Date(period2Start) : new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);
    const lastWeekEnd = period2End ? new Date(period2End) : new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const baseQuery: any = {};
    if (junctionId) baseQuery.junctionId = junctionId;

    const [period1Data, period2Data] = await Promise.all([
      VehicleCount.aggregate([
        { $match: { ...baseQuery, timestamp: { $gte: thisWeekStart, $lte: thisWeekEnd } } },
        {
          $group: {
            _id: { direction: '$direction', hour: '$hour' },
            avgCount: { $avg: '$count' },
            totalCount: { $sum: '$count' },
            records: { $sum: 1 }
          }
        },
        { $sort: { '_id.hour': 1 } }
      ]),
      VehicleCount.aggregate([
        { $match: { ...baseQuery, timestamp: { $gte: lastWeekStart, $lte: lastWeekEnd } } },
        {
          $group: {
            _id: { direction: '$direction', hour: '$hour' },
            avgCount: { $avg: '$count' },
            totalCount: { $sum: '$count' },
            records: { $sum: 1 }
          }
        },
        { $sort: { '_id.hour': 1 } }
      ])
    ]);

    // Calculate totals for comparison
    const period1Total = period1Data.reduce((s: number, d: any) => s + d.totalCount, 0);
    const period2Total = period2Data.reduce((s: number, d: any) => s + d.totalCount, 0);
    const changePercent = period2Total > 0
      ? Math.round(((period1Total - period2Total) / period2Total) * 100)
      : 0;

    return NextResponse.json({
      success: true,
      data: {
        period1: {
          start: thisWeekStart.toISOString(),
          end: thisWeekEnd.toISOString(),
          data: period1Data,
          totalVehicles: period1Total
        },
        period2: {
          start: lastWeekStart.toISOString(),
          end: lastWeekEnd.toISOString(),
          data: period2Data,
          totalVehicles: period2Total
        },
        comparison: {
          changePercent,
          trend: changePercent > 0 ? 'UP' : changePercent < 0 ? 'DOWN' : 'STABLE'
        },
        junctionId: junctionId || 'all'
      }
    });
  } catch (error) {
    console.error('GET comparison analytics error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch comparison analytics',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
