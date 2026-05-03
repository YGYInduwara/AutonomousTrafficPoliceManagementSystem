import { NextResponse } from "next/server";
import { getJunctionModel } from "@/models/Junction";
import { getVehicleCountModel } from "@/models/VehicleCount";

const PYTHON_SERVER = "http://localhost:5000";

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const forecastHours = Math.min(72, Math.max(1, body.forecastHours || 24));
    const selectedJunction = body.selectedJunction || null;
    const daysBack = Math.min(90, Math.max(7, body.daysBack || 30));

    // 1. Fetch all junctions
    const Junction = await getJunctionModel();
    const junctions = await Junction.find({}).lean();
    if (!junctions.length) {
      return NextResponse.json(
        { success: false, error: "No junctions found" },
        { status: 404 }
      );
    }

    // 2. Fetch recent vehicle counts (last 2 hours for current state)
    const VehicleCount = await getVehicleCountModel();
    const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    const recentCountsRaw = await VehicleCount.find({
      timestamp: { $gte: twoHoursAgo },
    })
      .sort({ timestamp: -1 })
      .limit(5000)
      .lean();

    // Build current counts: latest per junction+direction
    const currentCounts: Record<string, Record<string, number>> = {};
    const seen = new Set<string>();
    for (const vc of recentCountsRaw) {
      const key = `${vc.junctionId}-${vc.direction}`;
      if (seen.has(key)) continue;
      seen.add(key);

      if (!currentCounts[vc.junctionId]) currentCounts[vc.junctionId] = {};
      const vt = vc.vehicleTypes;
      let pcu = 0;
      if (vt && typeof vt === "object") {
        const vtObj = vt instanceof Map ? Object.fromEntries(vt) : vt;
        const pcuMap: Record<string, number> = {
          car: 1.0, bus: 2.5, truck: 3.0, motorcycle: 0.5,
          bicycle: 0.3, van: 1.5, threeWheeler: 0.8, other: 1.0,
        };
        for (const [k, v] of Object.entries(vtObj)) {
          pcu += (Number(v) || 0) * (pcuMap[k] || 1.0);
        }
      } else {
        pcu = vc.count || 0;
      }
      currentCounts[vc.junctionId][vc.direction] = pcu;
    }

    // 3. Fetch historical counts (last N days)
    const startDate = new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000);
    const historicalRaw = await VehicleCount.find({
      timestamp: { $gte: startDate },
    })
      .sort({ timestamp: -1 })
      .limit(30000)
      .lean();

    const historicalCounts = historicalRaw.map((vc: any) => {
      const vt = vc.vehicleTypes;
      let vtObj: Record<string, number> = {};
      if (vt && typeof vt === "object") {
        vtObj = vt instanceof Map ? Object.fromEntries(vt) : { ...vt };
      }
      return {
        junctionId: vc.junctionId,
        direction: vc.direction,
        count: vc.count,
        vehicleTypes: vtObj,
        dayOfWeek: vc.dayOfWeek,
        hour: vc.hour,
        minute: vc.minute,
        date: vc.date,
        timestamp: vc.timestamp,
      };
    });

    // Convert junction docs (Map fields)
    const junctionDocs = junctions.map((j: any) => ({
      junctionId: j.junctionId,
      name: j.name,
      location: j.location,
      connectedJunctions: j.connectedJunctions || [],
      cameras: j.cameras || [],
      trafficLights: j.trafficLights || [],
      phaseSequence: j.phaseSequence || [],
      mode: j.mode,
      status: j.status,
    }));

    // 4. Call Python predictions engine
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 90000);

    const pyRes = await fetch(`${PYTHON_SERVER}/predictions-engine`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        junctions: junctionDocs,
        currentCounts,
        historicalCounts,
        forecastHours,
        selectedJunction,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!pyRes.ok) {
      const errText = await pyRes.text();
      return NextResponse.json(
        { success: false, error: `Prediction engine error: ${errText}` },
        { status: 502 }
      );
    }

    const result = await pyRes.json();
    return NextResponse.json(result);
  } catch (error) {
    console.error("Predictions engine error:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Internal server error",
      },
      { status: 500 }
    );
  }
}
