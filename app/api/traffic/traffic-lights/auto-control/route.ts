import { NextResponse } from 'next/server';
import { getJunctionModel } from '@/models/Junction';
import { getVehicleCountModel } from '@/models/VehicleCount';
import { calculatePhaseDurations } from '@/lib/traffic/phaseCalculator';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { junctionId } = body;

    if (!junctionId) {
      return NextResponse.json({
        success: false,
        error: 'junctionId is required'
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

    // Get real recent vehicle counts (last 30 minutes)
    const VehicleCount = await getVehicleCountModel();
    const thirtyMinAgo = new Date(Date.now() - 30 * 60 * 1000);
    const recentCounts = await VehicleCount.find({
      junctionId,
      timestamp: { $gte: thirtyMinAgo }
    });

    const currentCounts = { NORTH: 0, SOUTH: 0, EAST: 0, WEST: 0 };
    const directionCountMap: Record<string, number[]> = {};
    recentCounts.forEach((c: any) => {
      if (!directionCountMap[c.direction]) directionCountMap[c.direction] = [];
      directionCountMap[c.direction].push(c.count);
    });
    (Object.keys(currentCounts) as Array<'NORTH'|'SOUTH'|'EAST'|'WEST'>).forEach(dir => {
      const vals = directionCountMap[dir] || [];
      currentCounts[dir] = vals.length > 0 ? Math.round(vals.reduce((a: number, b: number) => a + b, 0) / vals.length) : 0;
    });

    // Get neighbor incoming data from connected junctions
    const neighborIncoming = { NORTH: 0, SOUTH: 0, EAST: 0, WEST: 0 };
    for (const conn of junction.connectedJunctions || []) {
      const neighborCounts = await VehicleCount.find({
        junctionId: conn.junctionId,
        timestamp: { $gte: thirtyMinAgo }
      });
      const avgCount = neighborCounts.length > 0
        ? Math.round(neighborCounts.reduce((s: number, c: any) => s + c.count, 0) / neighborCounts.length)
        : 0;
      if (conn.direction in neighborIncoming) {
        neighborIncoming[conn.direction as keyof typeof neighborIncoming] = avgCount;
      }
    }

    // Get historical average (same hour, same day of week, last 4 weeks)
    const now = new Date();
    const dayOfWeek = now.toLocaleDateString('en-US', { weekday: 'long' });
    const hour = now.getHours();
    const historicalCounts = await VehicleCount.find({
      junctionId,
      dayOfWeek,
      hour
    }).limit(200);

    const historicalAverage = { NORTH: 0, SOUTH: 0, EAST: 0, WEST: 0 };
    const histMap: Record<string, number[]> = {};
    historicalCounts.forEach((c: any) => {
      if (!histMap[c.direction]) histMap[c.direction] = [];
      histMap[c.direction].push(c.count);
    });
    (Object.keys(historicalAverage) as Array<'NORTH'|'SOUTH'|'EAST'|'WEST'>).forEach(dir => {
      const vals = histMap[dir] || [];
      historicalAverage[dir] = vals.length > 0 ? Math.round(vals.reduce((a: number, b: number) => a + b, 0) / vals.length) : 15;
    });

    // Calculate new phase durations
    const result = await calculatePhaseDurations({
      junctionId,
      currentCounts,
      neighborIncoming,
      predictions: currentCounts,
      historicalAverage
    });

    // Update junction's phase sequence with new durations
    const updatedPhaseSequence = junction.phaseSequence.map((phase, index) => ({
      ...phase,
      duration: result.phases[index]?.duration || phase.duration
    }));

    await Junction.findOneAndUpdate(
      { junctionId },
      { phaseSequence: updatedPhaseSequence, updatedAt: new Date() }
    );

    return NextResponse.json({
      success: true,
      data: result
    });

  } catch (error) {
    console.error('POST auto-control error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to run auto-control',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
