import { NextResponse } from 'next/server';
import { getVehicleCountModel } from '@/models/VehicleCount';
import { getJunctionModel } from '@/models/Junction';
import { getAlertModel } from '@/models/Alert';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;

    const [Junction, VehicleCount, Alert] = await Promise.all([
      getJunctionModel(),
      getVehicleCountModel(),
      getAlertModel(),
    ]);

    const junction = await Junction.findOne({ junctionId: id });
    if (!junction) {
      return NextResponse.json({ success: false, error: 'Junction not found' }, { status: 404 });
    }

    // Get recent vehicle counts (last 15 minutes)
    const since = new Date(Date.now() - 15 * 60 * 1000);
    const recentCounts = await VehicleCount.find({
      junctionId: id,
      timestamp: { $gte: since },
    }).sort({ timestamp: -1 });

    // Total vehicles in window
    const totalVehicles = recentCounts.reduce((sum, c) => sum + c.count, 0);

    // Direction breakdown
    const directions: Record<string, number> = {};
    recentCounts.forEach((c) => {
      directions[c.direction] = (directions[c.direction] || 0) + c.count;
    });

    // Estimate traffic density (0-100) based on capacity
    const capacity = (junction as any).capacity || 200;
    const trafficDensity = Math.min(100, Math.round((totalVehicles / capacity) * 100));

    // Active alerts for this junction
    const activeAlerts = await Alert.countDocuments({
      junctionId: id,
      status: 'ACTIVE',
    });

    return NextResponse.json({
      success: true,
      junctionId: id,
      totalVehicles,
      trafficDensity,
      directions,
      alerts: activeAlerts,
      mode: junction.mode || 'AUTO',
      status: junction.status || 'ACTIVE',
      lastUpdate: recentCounts[0]?.timestamp || null,
    });
  } catch (error: any) {
    console.error('GET junction realtime error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch realtime data' },
      { status: 500 }
    );
  }
}
