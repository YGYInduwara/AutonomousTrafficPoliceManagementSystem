import { NextResponse } from 'next/server';
import { getVehicleCountModel } from '@/models/VehicleCount';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const junctionId = searchParams.get('junctionId');
    const direction = searchParams.get('direction');
    const from = searchParams.get('from');
    const to = searchParams.get('to');
    const groupBy = searchParams.get('groupBy') || 'interval';

    const VehicleCount = await getVehicleCountModel();
    let match: any = {};

    if (junctionId) match.junctionId = junctionId;
    if (direction) match.direction = direction;
    if (from || to) {
      match.timestamp = {};
      if (from) match.timestamp.$gte = new Date(from);
      if (to) match.timestamp.$lte = new Date(to);
    }

    let group: any = {};
    let sort: any = {};

    switch (groupBy) {
      case 'hour':
        group = {
          _id: {
            date: '$date',
            hour: '$hour',
            direction: '$direction'
          },
          count: { $sum: '$count' },
          vehicleTypes: { $push: '$vehicleTypes' },
          timestamp: { $first: '$timestamp' }
        };
        sort = { '_id.date': 1, '_id.hour': 1 };
        break;

      case 'day':
        group = {
          _id: {
            date: '$date',
            direction: '$direction'
          },
          count: { $sum: '$count' },
          vehicleTypes: { $push: '$vehicleTypes' },
          timestamp: { $first: '$timestamp' }
        };
        sort = { '_id.date': 1 };
        break;

      case 'week':
        group = {
          _id: {
            year: '$year',
            week: '$week',
            direction: '$direction'
          },
          count: { $sum: '$count' },
          vehicleTypes: { $push: '$vehicleTypes' },
          timestamp: { $first: '$timestamp' }
        };
        sort = { '_id.year': 1, '_id.week': 1 };
        break;

      case 'month':
        group = {
          _id: {
            year: '$year',
            month: '$month',
            direction: '$direction'
          },
          count: { $sum: '$count' },
          vehicleTypes: { $push: '$vehicleTypes' },
          timestamp: { $first: '$timestamp' }
        };
        sort = { '_id.year': 1, '_id.month': 1 };
        break;

      default: // 'interval'
        group = {
          _id: {
            intervalStart: '$intervalStart',
            direction: '$direction'
          },
          count: { $sum: '$count' },
          vehicleTypes: { $push: '$vehicleTypes' },
          timestamp: { $first: '$timestamp' }
        };
        sort = { '_id.intervalStart': 1 };
    }

    const pipeline = [
      { $match: match },
      { $group: group },
      { $sort: sort }
    ];

    const results = await VehicleCount.aggregate(pipeline).option({ allowDiskUse: true });

    return NextResponse.json({
      success: true,
      data: results,
      groupBy
    });

  } catch (error) {
    console.error('GET vehicle count history error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch vehicle count history',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
