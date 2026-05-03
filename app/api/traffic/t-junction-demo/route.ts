import { NextRequest, NextResponse } from 'next/server';
import { getTrafficSettingModel } from '@/models/TrafficSetting';

const T_JUNCTION_DEMO_KEY = 'tJunctionDemoConfig';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      countsA,
      countsB,
      effectiveCountsA,
      effectiveCountsB,
      roadsA,
      roadsB,
      connectorA,
      connectorB,
      distanceMeters,
      speedKmh,
      currentLightStates,
      travelTimeSec,
      cycleTimeA,
      cycleTimeB,
      greenWaveOffsetSeconds,
      colorReasonsA,
      colorReasonsB,
      moduleAssignments,
    } = body;

    // Validate required fields
    if (!countsA || !countsB || distanceMeters === undefined || !currentLightStates) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    const configValue = {
      countsA,
      countsB,
      effectiveCountsA,
      effectiveCountsB,
      roadsA,
      roadsB,
      connectorA,
      connectorB,
      distanceMeters,
      speedKmh,
      currentLightStates, // { m1: 'red'|'yellow'|'green', ..., m6: ... }
      travelTimeSec,
      cycleTimeA,
      cycleTimeB,
      greenWaveOffsetSeconds,
      colorReasonsA,
      colorReasonsB,
      moduleAssignments,
      updatedAt: new Date().toISOString(),
      source: 't-junction-demo',
    };

    const TrafficSetting = await getTrafficSettingModel();
    await TrafficSetting.findOneAndUpdate(
      { settingKey: T_JUNCTION_DEMO_KEY },
      { settingKey: T_JUNCTION_DEMO_KEY, settingValue: configValue },
      { upsert: true, new: true }
    );

    return NextResponse.json({
      success: true,
      message: 'T-junction demo state saved. ESP32 will read updated values on next poll.',
      travelTimeSec,
      cycleTimeA,
      cycleTimeB,
      greenWaveOffsetSeconds,
    });
  } catch (error) {
    console.error('POST t-junction-demo error:', error);
    return NextResponse.json(
      { error: 'Failed to save T-junction demo config', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

export async function GET() {
  try {
    const TrafficSetting = await getTrafficSettingModel();
    const record = await TrafficSetting.findOne({ settingKey: T_JUNCTION_DEMO_KEY }).lean();

    if (!record?.settingValue) {
      return NextResponse.json({ configured: false, message: 'No T-junction demo config saved yet.' });
    }

    const config = record.settingValue as Record<string, unknown>;
    return NextResponse.json({ configured: true, ...config });
  } catch (error) {
    console.error('GET t-junction-demo error:', error);
    return NextResponse.json({ error: 'Failed to read config' }, { status: 500 });
  }
}
