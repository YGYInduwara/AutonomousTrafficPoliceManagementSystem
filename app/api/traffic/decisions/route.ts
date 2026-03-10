import { NextRequest, NextResponse } from 'next/server';
import { getJunctionModel } from '@/models/Junction';
import { getVehicleCountModel } from '@/models/VehicleCount';

const PYTHON_SERVER = process.env.PYTHON_SERVER_URL || 'http://localhost:5000';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'full'; // full | congestion | od-matrix | forecast
    const forecastHours = parseInt(searchParams.get('forecastHours') || '24');

    const Junction = await getJunctionModel();
    const VehicleCount = await getVehicleCountModel();

    // Fetch all junctions
    const junctions = await Junction.find({}).lean();

    // Fetch recent vehicle counts (last 2 hours for current state)
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const recentCounts = await VehicleCount.find({
      timestamp: { $gte: twoHoursAgo },
    })
      .sort({ timestamp: -1 })
      .limit(500)
      .lean();

    // Build current counts per junction per direction (latest reading)
    const currentCounts: Record<string, Record<string, number>> = {};
    const seen = new Set<string>();
    for (const vc of recentCounts) {
      const key = `${vc.junctionId}-${vc.direction}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!currentCounts[vc.junctionId]) currentCounts[vc.junctionId] = {};

      // Convert vehicleTypes map to PCU
      const vtypes = vc.vehicleTypes instanceof Map
        ? Object.fromEntries(vc.vehicleTypes)
        : (vc.vehicleTypes || {});
      let pcu = 0;
      const PCU_WEIGHTS: Record<string, number> = {
        car: 1.0, bus: 2.5, truck: 3.0, motorcycle: 0.5,
        bicycle: 0.3, van: 1.5, threeWheeler: 0.8, other: 1.0,
      };
      for (const [vtype, cnt] of Object.entries(vtypes)) {
        pcu += (cnt as number) * (PCU_WEIGHTS[vtype] || 1.0);
      }
      currentCounts[vc.junctionId][vc.direction] = pcu || vc.count || 0;
    }

    // Fetch historical counts (last 30 days) for pattern analysis
    let historicalCounts: any[] = [];
    if (type === 'full' || type === 'forecast') {
      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
      historicalCounts = await VehicleCount.find({
        timestamp: { $gte: thirtyDaysAgo },
      })
        .sort({ timestamp: -1 })
        .limit(10000)
        .lean();

      // Convert Map objects
      historicalCounts = historicalCounts.map((vc: any) => ({
        ...vc,
        vehicleTypes: vc.vehicleTypes instanceof Map
          ? Object.fromEntries(vc.vehicleTypes)
          : (vc.vehicleTypes || {}),
      }));
    }

    // Choose endpoint based on type
    let endpoint = '/decisions';
    let body: any = {
      junctions: junctions.map((j: any) => ({
        ...j,
        junctionId: j.junctionId || j._id?.toString(),
      })),
      currentCounts,
    };

    switch (type) {
      case 'congestion':
        endpoint = '/congestion';
        break;
      case 'od-matrix':
        endpoint = '/od-matrix';
        break;
      case 'forecast':
        endpoint = '/demand-forecast';
        body.historicalCounts = historicalCounts;
        body.forecastHours = forecastHours;
        break;
      default: // 'full'
        endpoint = '/decisions';
        body.historicalCounts = historicalCounts;
        body.recentRecords = recentCounts.map((vc: any) => ({
          ...vc,
          vehicleTypes: vc.vehicleTypes instanceof Map
            ? Object.fromEntries(vc.vehicleTypes)
            : (vc.vehicleTypes || {}),
        }));
        break;
    }

    // Call Python decision engine
    const pyRes = await fetch(`${PYTHON_SERVER}${endpoint}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30000),
    });

    if (!pyRes.ok) {
      const errText = await pyRes.text();
      console.error(`Decision engine error (${pyRes.status}):`, errText);
      return NextResponse.json(
        { success: false, error: `Decision engine returned ${pyRes.status}` },
        { status: 502 }
      );
    }

    const result = await pyRes.json();

    return NextResponse.json({
      success: true,
      ...result,
      meta: {
        junctionCount: junctions.length,
        recentRecordCount: recentCounts.length,
        historicalRecordCount: historicalCounts.length,
        type,
      },
    });
  } catch (error: any) {
    console.error('Traffic decisions API error:', error?.message);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to generate decisions' },
      { status: 500 }
    );
  }
}
