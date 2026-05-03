import { NextResponse } from 'next/server';
import { getJunctionModel } from '@/models/Junction';
import { getTrafficSettingModel } from '@/models/TrafficSetting';
import { ESP_MODULE_IDS, EspDemoConfig, getModuleStates } from '@/lib/traffic/esp32Demo';

const ESP32_DEMO_SETTING_KEY = 'esp32DemoConfig';
const T_JUNCTION_DEMO_KEY = 'tJunctionDemoConfig';

function getAllRedState() {
  return ESP_MODULE_IDS.reduce((acc, moduleId) => {
    acc[moduleId] = 'red';
    return acc;
  }, {} as Record<(typeof ESP_MODULE_IDS)[number], 'red'>);
}

export async function GET() {
  try {
    const TrafficSetting = await getTrafficSettingModel();

    // Check if T-junction demo was pushed more recently than the ESP demo
    const [espRecord, tJunctionRecord] = await Promise.all([
      TrafficSetting.findOne({ settingKey: ESP32_DEMO_SETTING_KEY }).lean(),
      TrafficSetting.findOne({ settingKey: T_JUNCTION_DEMO_KEY }).lean(),
    ]);

    const espUpdated = espRecord?.settingValue?.updatedAt ? new Date(espRecord.settingValue.updatedAt).getTime() : 0;
    const tJunctionUpdated = tJunctionRecord?.settingValue?.updatedAt ? new Date(tJunctionRecord.settingValue.updatedAt).getTime() : 0;

    // If T-junction demo was pushed more recently, serve its states directly
    if (tJunctionRecord?.settingValue && tJunctionUpdated >= espUpdated) {
      const tConfig = tJunctionRecord.settingValue as Record<string, unknown>;
      const states = tConfig.currentLightStates as Record<string, string> | undefined;
      if (states) {
        return NextResponse.json({
          ...states,
          configured: true,
          source: 't-junction-demo',
          updatedAt: tConfig.updatedAt,
          travelTimeSec: tConfig.travelTimeSec,
          cycleTimeA: tConfig.cycleTimeA,
          cycleTimeB: tConfig.cycleTimeB,
          greenWaveOffsetSeconds: tConfig.greenWaveOffsetSeconds,
        });
      }
    }

    const configRecord = espRecord;

    if (!configRecord?.settingValue) {
      return NextResponse.json({
        ...getAllRedState(),
        configured: false,
        message: 'ESP32 demo is not configured yet',
      });
    }

    const config = configRecord.settingValue as EspDemoConfig;
    const Junction = await getJunctionModel();
    const junctions = await Junction.find({ junctionId: { $in: [config.primaryJunctionId, config.secondaryJunctionId] } }).lean();
    const moduleStates = getModuleStates(config, junctions as any[]);

    return NextResponse.json({
      ...moduleStates,
      configured: true,
      primaryJunctionId: config.primaryJunctionId,
      secondaryJunctionId: config.secondaryJunctionId,
      updatedAt: config.updatedAt,
      modules: config.moduleAssignments,
    });
  } catch (error) {
    console.error('GET traffic-status error:', error);
    return NextResponse.json({
      ...getAllRedState(),
      configured: false,
      error: 'Failed to load traffic status',
      message: error instanceof Error ? error.message : 'Unknown error',
    }, { status: 500 });
  }
}