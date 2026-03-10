import { NextRequest, NextResponse } from 'next/server';
import { getJunctionModel } from '@/models/Junction';
import { getVehicleCountModel } from '@/models/VehicleCount';

const PYTHON_SERVER = process.env.PYTHON_SERVER_URL || 'http://localhost:5000';

const PCU_WEIGHTS: Record<string, number> = {
  car: 1.0, bus: 2.5, truck: 3.0, motorcycle: 0.5,
  bicycle: 0.3, van: 1.5, threeWheeler: 0.8, other: 1.0,
};

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      initialCounts = {},
      steps = 12,
      stepInterval = 5,
    } = body;

    const Junction = await getJunctionModel();
    const VehicleCount = await getVehicleCountModel();

    // Fetch all junctions
    const junctions = await Junction.find({}).lean();

    // Build initial counts: use provided counts, fill missing from DB
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const recentCounts = await VehicleCount.find({
      timestamp: { $gte: twoHoursAgo },
    }).sort({ timestamp: -1 }).limit(500).lean();

    const dbCounts: Record<string, Record<string, number>> = {};
    const seen = new Set<string>();
    for (const vc of recentCounts) {
      const key = `${vc.junctionId}-${vc.direction}`;
      if (seen.has(key)) continue;
      seen.add(key);
      if (!dbCounts[vc.junctionId]) dbCounts[vc.junctionId] = {};
      const vtypes = vc.vehicleTypes instanceof Map
        ? Object.fromEntries(vc.vehicleTypes)
        : (vc.vehicleTypes || {});
      let pcu = 0;
      for (const [vtype, cnt] of Object.entries(vtypes)) {
        pcu += (cnt as number) * (PCU_WEIGHTS[vtype] || 1.0);
      }
      dbCounts[vc.junctionId][vc.direction] = pcu || vc.count || 0;
    }

    // Merge: user-provided counts override DB counts
    const mergedCounts: Record<string, Record<string, number>> = {};
    for (const j of junctions) {
      const jid = j.junctionId || (j._id as any)?.toString();
      mergedCounts[jid] = {
        ...(dbCounts[jid] || {}),
        ...(initialCounts[jid] || {}),
      };
    }

    // Fetch historical counts (30 days) for demand prediction
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const historicalCounts = await VehicleCount.find({
      timestamp: { $gte: thirtyDaysAgo },
    }).sort({ timestamp: -1 }).limit(10000).lean();

    const historicalClean = historicalCounts.map((vc: any) => ({
      ...vc,
      vehicleTypes: vc.vehicleTypes instanceof Map
        ? Object.fromEntries(vc.vehicleTypes)
        : (vc.vehicleTypes || {}),
    }));

    // Call Python simulation engine
    const pyRes = await fetch(`${PYTHON_SERVER}/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        junctions: junctions.map((j: any) => ({
          ...j,
          junctionId: j.junctionId || (j._id as any)?.toString(),
        })),
        initialCounts: mergedCounts,
        historicalCounts: historicalClean,
        steps,
        stepInterval,
      }),
      signal: AbortSignal.timeout(60000),
    });

    if (!pyRes.ok) {
      const errText = await pyRes.text();
      console.error(`Simulation engine error (${pyRes.status}):`, errText);
      return NextResponse.json(
        { success: false, error: 'Simulation engine error', details: errText },
        { status: 502 }
      );
    }

    const result = await pyRes.json();
    return NextResponse.json(result);

  } catch (error) {
    console.error('Simulation API error:', error);
    return NextResponse.json(
      { success: false, error: 'Simulation failed', message: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
