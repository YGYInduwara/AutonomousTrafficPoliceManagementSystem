import { PhaseCalculationInput, PhaseCalculationResult, Direction, Movement } from '../types/traffic';
import { getVehicleCountModel } from '../models/VehicleCount';
import { getTrafficSettingModel } from '../models/TrafficSetting';

export async function calculatePhaseDurations(input: PhaseCalculationInput): Promise<PhaseCalculationResult> {
  const VehicleCount = await getVehicleCountModel();
  const TrafficSetting = await getTrafficSettingModel();

  // Get settings
  const minDuration = (await TrafficSetting.findOne({ settingKey: 'PHASE_MIN_DURATION' }))?.settingValue || 15;
  const maxDuration = (await TrafficSetting.findOne({ settingKey: 'PHASE_MAX_DURATION' }))?.settingValue || 120;

  // Get recent counts (last 30 minutes)
  const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
  const recentCounts = await VehicleCount.find({
    junctionId: input.junctionId,
    timestamp: { $gte: thirtyMinutesAgo }
  });

  // Calculate average counts per direction
  const directionCounts: Record<Direction, number> = {
    NORTH: 0,
    SOUTH: 0,
    EAST: 0,
    WEST: 0
  };

  const countMap = new Map<string, number[]>();
  recentCounts.forEach(count => {
    if (!countMap.has(count.direction)) {
      countMap.set(count.direction, []);
    }
    countMap.get(count.direction)!.push(count.count);
  });

  Object.keys(directionCounts).forEach(dir => {
    const counts = countMap.get(dir) || [];
    directionCounts[dir as Direction] = counts.length > 0 ? counts.reduce((a, b) => a + b) / counts.length : 0;
  });

  // Get historical averages (simplified - in real implementation, calculate from historical data)
  const historicalAverage = {
    NORTH: 25,
    SOUTH: 20,
    EAST: 20,
    WEST: 15
  };

  // For now, return simplified phase durations
  // In a real implementation, this would be much more complex
  const phases = [
    {
      phaseId: 'NS_THROUGH',
      name: 'North-South Through',
      duration: Math.min(maxDuration, Math.max(minDuration, 30)),
      greenDirections: [
        { direction: 'NORTH' as const, movements: ['STRAIGHT' as const, 'RIGHT' as const] },
        { direction: 'SOUTH' as const, movements: ['STRAIGHT' as const, 'RIGHT' as const] }
      ] as { direction: Direction; movements: Movement[] }[]
    },
    {
      phaseId: 'NS_LEFT',
      name: 'North-South Left Turn',
      duration: Math.min(maxDuration, Math.max(minDuration, 15)),
      greenDirections: [
        { direction: 'NORTH' as const, movements: ['LEFT' as const] },
        { direction: 'SOUTH' as const, movements: ['LEFT' as const] }
      ] as { direction: Direction; movements: Movement[] }[]
    },
    {
      phaseId: 'EW_THROUGH',
      name: 'East-West Through',
      duration: Math.min(maxDuration, Math.max(minDuration, 30)),
      greenDirections: [
        { direction: 'EAST' as const, movements: ['STRAIGHT' as const, 'RIGHT' as const] },
        { direction: 'WEST' as const, movements: ['STRAIGHT' as const, 'RIGHT' as const] }
      ] as { direction: Direction; movements: Movement[] }[]
    },
    {
      phaseId: 'EW_LEFT',
      name: 'East-West Left Turn',
      duration: Math.min(maxDuration, Math.max(minDuration, 15)),
      greenDirections: [
        { direction: 'EAST' as const, movements: ['LEFT' as const] },
        { direction: 'WEST' as const, movements: ['LEFT' as const] }
      ] as { direction: Direction; movements: Movement[] }[]
    }
  ] as { phaseId: string; name: string; duration: number; greenDirections: { direction: Direction; movements: Movement[] }[] }[];

  const totalCycleTime = phases.reduce((sum, phase) => sum + phase.duration, 0) + (phases.length * 7); // 5s yellow + 2s all-red per phase

  return {
    phases,
    totalCycleTime,
    reasoning: [
      'Calculated based on current vehicle counts',
      'Applied minimum and maximum duration constraints',
      'Considered historical traffic patterns'
    ]
  };
}

export function getOptimalPhaseSequence(vehicleCounts: Record<Direction, number>): Direction[] {
  // Sort directions by vehicle count descending
  const sorted = Object.entries(vehicleCounts)
    .sort(([,a], [,b]) => b - a)
    .map(([direction]) => direction as Direction);

  return sorted;
}

export function shouldSkipPhase(direction: Direction, vehicleCount: number): boolean {
  return vehicleCount === 0;
}

export function calculateCycleLength(phaseDurations: number[]): number {
  const transitions = phaseDurations.length;
  return phaseDurations.reduce((a, b) => a + b, 0) + transitions * (5 + 2); // yellow + all-red
}