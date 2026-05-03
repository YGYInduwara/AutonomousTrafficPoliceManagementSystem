import { NextResponse } from 'next/server';
import { getJunctionModel } from '@/models/Junction';
import { getTrafficSettingModel } from '@/models/TrafficSetting';
import { Direction } from '@/lib/traffic-types';
import { calculateAdaptiveTiming } from '@/lib/traffic/trafficSignalModel';
import {
  buildDefaultModuleAssignments,
  EspDemoConfig,
  EspModuleAssignment,
  estimateTravelTimeSeconds,
  findDistanceBetweenJunctions,
  getModuleStates,
} from '@/lib/traffic/esp32Demo';

const ESP32_DEMO_SETTING_KEY = 'esp32DemoConfig';
const DIRECTIONS: Direction[] = ['NORTH', 'SOUTH', 'EAST', 'WEST'];

function normalizeCounts(rawCounts: any): Record<Direction, number> {
  return {
    NORTH: Math.max(0, Number(rawCounts?.NORTH) || 0),
    SOUTH: Math.max(0, Number(rawCounts?.SOUTH) || 0),
    EAST: Math.max(0, Number(rawCounts?.EAST) || 0),
    WEST: Math.max(0, Number(rawCounts?.WEST) || 0),
  };
}

function getOppositeDirection(direction: Direction): Direction {
  switch (direction) {
    case 'NORTH':
      return 'SOUTH';
    case 'SOUTH':
      return 'NORTH';
    case 'EAST':
      return 'WEST';
    default:
      return 'EAST';
  }
}

function deriveNeighborIncoming(currentJunction: any, partnerJunctionId: string, partnerCounts: Record<Direction, number>) {
  const currentIncoming = normalizeCounts({});
  const connection = (currentJunction.connectedJunctions || []).find(
    (item: any) => item.junctionId === partnerJunctionId
  );

  if (!connection?.direction) {
    return currentIncoming;
  }

  const arrivalDirection = connection.direction as Direction;
  const partnerOutbound = partnerCounts[getOppositeDirection(arrivalDirection)] || 0;
  currentIncoming[arrivalDirection] = Math.round(partnerOutbound * 0.6);
  return currentIncoming;
}

function pickPhaseIndex(phaseSequence: any[], preferredDirections: Direction[]): number {
  let bestIndex = 0;
  let bestScore = Number.NEGATIVE_INFINITY;

  phaseSequence.forEach((phase, index) => {
    const phaseDirections = new Set((phase.greenDirections || []).map((item: any) => item.direction));
    const score = preferredDirections.reduce((total, direction) => total + (phaseDirections.has(direction) ? 2 : -0.5), 0);

    if (score > bestScore) {
      bestScore = score;
      bestIndex = index;
    }
  });

  return bestIndex;
}

function buildTrafficLightsForPhase(junction: any, phaseIndex: number, remainingTime: number) {
  const currentPhase = junction.phaseSequence?.[phaseIndex];
  const greenDirections = new Set((currentPhase?.greenDirections || []).map((item: any) => item.direction));

  return (junction.trafficLights || []).map((light: any) => {
    const phaseConfig = (currentPhase?.greenDirections || []).find((item: any) => item.direction === light.direction);
    const isGreen = greenDirections.has(light.direction);

    return {
      ...light,
      currentPhase: isGreen ? 'GREEN' : 'RED',
      allowedMovements: isGreen ? (phaseConfig?.allowedMovements || []) : [],
      remainingTime: isGreen ? remainingTime : 0,
    };
  });
}

function sanitizeAssignments(assignments: any[], primaryJunction: any, secondaryJunction: any): EspModuleAssignment[] {
  const defaultAssignments = buildDefaultModuleAssignments(primaryJunction, secondaryJunction);

  if (!Array.isArray(assignments) || assignments.length !== defaultAssignments.length) {
    return defaultAssignments;
  }

  return defaultAssignments.map((fallbackAssignment) => {
    const providedAssignment = assignments.find((item) => item?.moduleId === fallbackAssignment.moduleId);
    const sourceJunction = fallbackAssignment.moduleId === 'm1' || fallbackAssignment.moduleId === 'm2' || fallbackAssignment.moduleId === 'm3'
      ? primaryJunction
      : secondaryJunction;
    const allowedDirections = new Set((sourceJunction.trafficLights || []).map((light: any) => light.direction));
    const requestedDirection = providedAssignment?.direction as Direction | undefined;
    const direction = requestedDirection && allowedDirections.has(requestedDirection)
      ? requestedDirection
      : fallbackAssignment.direction;

    return {
      ...fallbackAssignment,
      direction,
      label: `${sourceJunction.name} ${direction}`,
    };
  });
}

async function fetchCurrentDemo() {
  const TrafficSetting = await getTrafficSettingModel();
  const configRecord = await TrafficSetting.findOne({ settingKey: ESP32_DEMO_SETTING_KEY }).lean();

  if (!configRecord?.settingValue) {
    return null;
  }

  const config = configRecord.settingValue as EspDemoConfig;
  const Junction = await getJunctionModel();
  const junctions = await Junction.find({ junctionId: { $in: [config.primaryJunctionId, config.secondaryJunctionId] } }).lean();

  return {
    config,
    moduleStates: getModuleStates(config, junctions as any[]),
    junctions,
  };
}

export async function GET() {
  try {
    const demo = await fetchCurrentDemo();

    return NextResponse.json({
      success: true,
      data: demo,
    });
  } catch (error) {
    console.error('GET ESP demo error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to load ESP demo',
      message: error instanceof Error ? error.message : 'Unknown error',
    }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const primaryJunctionId = body?.primaryJunctionId;
    const secondaryJunctionId = body?.secondaryJunctionId;
    const avgSpeedKmh = Math.max(5, Number(body?.avgSpeedKmh) || 40);

    if (!primaryJunctionId || !secondaryJunctionId || primaryJunctionId === secondaryJunctionId) {
      return NextResponse.json({
        success: false,
        error: 'Select two different junctions for the ESP32 demo',
      }, { status: 400 });
    }

    const Junction = await getJunctionModel();
    const junctions = await Junction.find({ junctionId: { $in: [primaryJunctionId, secondaryJunctionId] } }).lean();

    if (junctions.length !== 2) {
      return NextResponse.json({
        success: false,
        error: 'Both selected junctions must exist',
      }, { status: 404 });
    }

    const primaryJunction = junctions.find((item: any) => item.junctionId === primaryJunctionId);
    const secondaryJunction = junctions.find((item: any) => item.junctionId === secondaryJunctionId);

    if (!primaryJunction || !secondaryJunction) {
      return NextResponse.json({
        success: false,
        error: 'Failed to load selected junction pair',
      }, { status: 404 });
    }

    const countsByJunction = body?.countsByJunction || {};
    const primaryCounts = normalizeCounts(countsByJunction[primaryJunctionId]);
    const secondaryCounts = normalizeCounts(countsByJunction[secondaryJunctionId]);
    const primaryNeighborIncoming = deriveNeighborIncoming(primaryJunction, secondaryJunctionId, secondaryCounts);
    const secondaryNeighborIncoming = deriveNeighborIncoming(secondaryJunction, primaryJunctionId, primaryCounts);

    const primaryTiming = calculateAdaptiveTiming(primaryCounts, primaryCounts, primaryNeighborIncoming);
    const secondaryTiming = calculateAdaptiveTiming(secondaryCounts, secondaryCounts, secondaryNeighborIncoming);

    const primaryPhase = primaryTiming.phases[0].greenTime >= primaryTiming.phases[1].greenTime ? primaryTiming.phases[0] : primaryTiming.phases[1];
    const secondaryPhase = secondaryTiming.phases[0].greenTime >= secondaryTiming.phases[1].greenTime ? secondaryTiming.phases[0] : secondaryTiming.phases[1];
    const primaryPhaseIndex = pickPhaseIndex(primaryJunction.phaseSequence || [], primaryPhase.directions as Direction[]);
    const secondaryPhaseIndex = pickPhaseIndex(secondaryJunction.phaseSequence || [], secondaryPhase.directions as Direction[]);
    const primaryTrafficLights = buildTrafficLightsForPhase(primaryJunction, primaryPhaseIndex, primaryPhase.greenTime);
    const secondaryTrafficLights = buildTrafficLightsForPhase(secondaryJunction, secondaryPhaseIndex, secondaryPhase.greenTime);

    await Promise.all([
      Junction.findOneAndUpdate(
        { junctionId: primaryJunctionId },
        {
          currentPhaseIndex: primaryPhaseIndex,
          trafficLights: primaryTrafficLights,
          mode: 'SIMULATION',
          updatedAt: new Date(),
        }
      ),
      Junction.findOneAndUpdate(
        { junctionId: secondaryJunctionId },
        {
          currentPhaseIndex: secondaryPhaseIndex,
          trafficLights: secondaryTrafficLights,
          mode: 'SIMULATION',
          updatedAt: new Date(),
        }
      ),
    ]);

    const pairMetrics = findDistanceBetweenJunctions(primaryJunction as any, secondaryJunction as any);
    const travelTimeSeconds = estimateTravelTimeSeconds(pairMetrics.distanceKm, avgSpeedKmh);
    const moduleAssignments = sanitizeAssignments(body?.moduleAssignments, primaryJunction, secondaryJunction);
    const config: EspDemoConfig = {
      primaryJunctionId,
      secondaryJunctionId,
      avgSpeedKmh,
      distanceKm: pairMetrics.distanceKm,
      travelTimeSeconds,
      moduleAssignments,
      updatedAt: new Date().toISOString(),
    };

    const TrafficSetting = await getTrafficSettingModel();
    await TrafficSetting.findOneAndUpdate(
      { settingKey: ESP32_DEMO_SETTING_KEY },
      {
        settingKey: ESP32_DEMO_SETTING_KEY,
        settingValue: config,
        description: 'ESP32 two-junction demo mapping and travel configuration',
        category: 'GENERAL',
        updatedAt: new Date(),
      },
      {
        upsert: true,
        new: true,
      }
    );

    const refreshedJunctions = await Junction.find({ junctionId: { $in: [primaryJunctionId, secondaryJunctionId] } }).lean();
    const moduleStates = getModuleStates(config, refreshedJunctions as any[]);

    return NextResponse.json({
      success: true,
      data: {
        config,
        moduleStates,
        hardware: {
          endpoint: '/api/traffic-status',
          pollIntervalMs: 2000,
          responseShape: {
            m1: moduleStates.m1,
            m2: moduleStates.m2,
            m3: moduleStates.m3,
            m4: moduleStates.m4,
            m5: moduleStates.m5,
            m6: moduleStates.m6,
          },
        },
        junctionPlans: [
          {
            junctionId: primaryJunctionId,
            name: primaryJunction.name,
            counts: primaryCounts,
            neighborIncoming: primaryNeighborIncoming,
            cycleTime: primaryTiming.cycleTime,
            recommendedPhaseName: primaryPhase.name,
            recommendedDirections: primaryPhase.directions,
            greenTime: primaryPhase.greenTime,
            yellowTime: primaryPhase.yellowTime,
            allRedTime: primaryPhase.allRedTime,
          },
          {
            junctionId: secondaryJunctionId,
            name: secondaryJunction.name,
            counts: secondaryCounts,
            neighborIncoming: secondaryNeighborIncoming,
            cycleTime: secondaryTiming.cycleTime,
            recommendedPhaseName: secondaryPhase.name,
            recommendedDirections: secondaryPhase.directions,
            greenTime: secondaryPhase.greenTime,
            yellowTime: secondaryPhase.yellowTime,
            allRedTime: secondaryPhase.allRedTime,
          },
        ],
        travel: {
          distanceKm: pairMetrics.distanceKm,
          travelTimeSeconds,
          hasDirectConnection: pairMetrics.hasDirectConnection,
        },
      },
    });
  } catch (error) {
    console.error('POST ESP demo error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to activate ESP demo',
      message: error instanceof Error ? error.message : 'Unknown error',
    }, { status: 500 });
  }
}
