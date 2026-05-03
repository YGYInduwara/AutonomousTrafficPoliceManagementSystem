import { NextResponse } from 'next/server';
import { getVehicleCountModel } from '@/models/VehicleCount';
import { getJunctionModel } from '@/models/Junction';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const period = searchParams.get('period') || 'today'; // today, week, month

    // Get junction to verify it exists
    const Junction = await getJunctionModel();
    const junction = await Junction.findOne({ junctionId: id });

    if (!junction) {
      return NextResponse.json({
        success: false,
        error: 'Junction not found'
      }, { status: 404 });
    }

    const VehicleCount = await getVehicleCountModel();

    // Calculate date range based on period
    const now = new Date();
    let startDate: Date;
    
    switch (period) {
      case 'week':
        startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
        break;
      case 'month':
        startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
        break;
      case 'today':
      default:
        startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
        break;
    }

    // Get vehicle counts for the junction
    const counts = await VehicleCount.find({
      junctionId: id,
      timestamp: { $gte: startDate }
    }).sort({ timestamp: -1 });

    // Aggregate statistics
    const totalVehicles = counts.reduce((sum, c) => sum + c.count, 0);
    
    // Count by direction
    const directionStats: Record<string, number> = {};
    counts.forEach(c => {
      directionStats[c.direction] = (directionStats[c.direction] || 0) + c.count;
    });

    // Count by vehicle type
    const vehicleTypeStats: Record<string, number> = {};
    counts.forEach(c => {
      if (c.vehicleTypes) {
        const types = c.vehicleTypes instanceof Map
          ? Object.fromEntries(c.vehicleTypes)
          : (c.vehicleTypes as unknown as Record<string, number>);
        Object.entries(types).forEach(([type, count]) => {
          vehicleTypeStats[type] = (vehicleTypeStats[type] || 0) + (count as number);
        });
      }
    });

    // Hourly distribution
    const hourlyStats: Record<number, number> = {};
    counts.forEach(c => {
      hourlyStats[c.hour] = (hourlyStats[c.hour] || 0) + c.count;
    });

    // Find peak hour
    let peakHour = 0;
    let peakCount = 0;
    Object.entries(hourlyStats).forEach(([hour, count]) => {
      if (count > peakCount) {
        peakCount = count;
        peakHour = parseInt(hour);
      }
    });

    // Calculate average per interval
    const avgVehiclesPerInterval = counts.length > 0 ? Math.round(totalVehicles / counts.length) : 0;

    // Recent counts (last 10)
    const recentCounts = counts.slice(0, 10).map(c => ({
      direction: c.direction,
      count: c.count,
      timestamp: c.timestamp,
      vehicleTypes: c.vehicleTypes
        ? (c.vehicleTypes instanceof Map ? Object.fromEntries(c.vehicleTypes) : c.vehicleTypes)
        : {}
    }));

    return NextResponse.json({
      success: true,
      data: {
        junctionId: id,
        junctionName: junction.name,
        period,
        startDate,
        endDate: now,
        summary: {
          totalVehicles,
          totalRecords: counts.length,
          avgVehiclesPerInterval,
          peakHour,
          peakHourCount: peakCount
        },
        byDirection: directionStats,
        byVehicleType: vehicleTypeStats,
        hourlyDistribution: hourlyStats,
        recentCounts,
        trafficLights: junction.trafficLights,
        currentPhaseIndex: junction.currentPhaseIndex,
        mode: junction.mode,
        status: junction.status
      }
    });

  } catch (error: any) {
    console.error('GET junction stats error:', error);
    return NextResponse.json({
      success: false,
      error: error.message || 'Failed to fetch junction statistics'
    }, { status: 500 });
  }
}
