import { NextResponse } from 'next/server';
import { getVehicleCountModel } from '@/models/VehicleCount';
import { getJunctionModel } from '@/models/Junction';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const junctionId = searchParams.get('junctionId');
    const type = searchParams.get('type') || 'summary'; // summary, hourly, daily, weekly
    const days = parseInt(searchParams.get('days') || '7');

    const VehicleCount = await getVehicleCountModel();

    let matchStage = {};
    if (junctionId) {
      matchStage = { junctionId };
    }

    // Add date filter for last N days
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - days);
    matchStage = { ...matchStage, timestamp: { $gte: startDate } };

    const pipeline = [
      { $match: matchStage },
      {
        $group: {
          _id: type === 'summary' ? null :
               type === 'hourly' ? { hour: '$hour', direction: '$direction' } :
               type === 'daily' ? { date: { $dateToString: { format: '%Y-%m-%d', date: '$timestamp' } }, direction: '$direction' } :
               { week: { $isoWeek: '$timestamp' }, direction: '$direction' },
          totalCount: { $sum: '$count' },
          avgCount: { $avg: '$count' },
          maxCount: { $max: '$count' },
          minCount: { $min: '$count' },
          count: { $sum: 1 },
          vehicleTypes: {
            $push: {
              car: '$vehicleTypes.car',
              bus: '$vehicleTypes.bus',
              truck: '$vehicleTypes.truck',
              motorcycle: '$vehicleTypes.motorcycle',
              bicycle: '$vehicleTypes.bicycle',
              van: '$vehicleTypes.van',
              threeWheeler: '$vehicleTypes.threeWheeler',
              other: '$vehicleTypes.other'
            }
          }
        }
      },
      {
        $project: {
          _id: 0,
          group: '$_id',
          totalCount: 1,
          avgCount: { $round: ['$avgCount', 1] },
          maxCount: 1,
          minCount: 1,
          recordCount: '$count',
          avgVehicleTypes: {
            $let: {
              vars: {
                total: { $size: '$vehicleTypes' }
              },
              in: {
                car: { $round: [{ $avg: '$vehicleTypes.car' }, 1] },
                bus: { $round: [{ $avg: '$vehicleTypes.bus' }, 1] },
                truck: { $round: [{ $avg: '$vehicleTypes.truck' }, 1] },
                motorcycle: { $round: [{ $avg: '$vehicleTypes.motorcycle' }, 1] },
                bicycle: { $round: [{ $avg: '$vehicleTypes.bicycle' }, 1] },
                van: { $round: [{ $avg: '$vehicleTypes.van' }, 1] },
                threeWheeler: { $round: [{ $avg: '$vehicleTypes.threeWheeler' }, 1] },
                other: { $round: [{ $avg: '$vehicleTypes.other' }, 1] }
              }
            }
          }
        }
      },
      { $sort: type === 'summary' ? {} : { 'group.hour': 1, 'group.date': 1, 'group.week': 1 } }
    ];

    const analytics = await VehicleCount.aggregate(pipeline as any[]);

    // Get junction status summary
    const Junction = await getJunctionModel();
    const junctionStats = await Junction.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    return NextResponse.json({
      success: true,
      data: {
        type,
        period: `${days} days`,
        junctionId: junctionId || 'all',
        analytics,
        junctionStats,
        generatedAt: new Date()
      }
    });

  } catch (error) {
    console.error('GET analytics error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch analytics',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
