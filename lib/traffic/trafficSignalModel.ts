/**
 * Webster's Traffic Signal Timing Model
 * 
 * This module implements the Webster formula for optimal signal timing:
 * - Optimal cycle time: Co = (1.5L + 5) / (1 - Y)
 * - Where L = total lost time per cycle, Y = sum of critical flow ratios
 * 
 * Also includes adaptive algorithms that consider:
 * - Real-time vehicle counts per direction
 * - Historical traffic patterns
 * - Connected junction communication (green wave coordination)
 */

export interface VehicleCounts {
  NORTH: number;
  SOUTH: number;
  EAST: number;
  WEST: number;
}

export interface PhaseConfig {
  phaseId: string;
  name: string;
  directions: string[];
  greenTime: number;
  yellowTime: number;
  allRedTime: number;
  minGreen: number;
  maxGreen: number;
}

export interface SignalTimingResult {
  cycleTime: number;
  phases: PhaseConfig[];
  efficiency: number;
  method: string;
  recommendations: string[];
  neighborCoordination?: NeighborCoordination[];
}

export interface NeighborCoordination {
  junctionId: string;
  direction: string;
  distance: number;
  travelTime: number; // seconds
  suggestedOffset: number; // seconds offset for green wave
  expectedFlow: number;
}

// Constants for signal timing
const SATURATION_FLOW = 1800; // vehicles per hour per lane (standard value)
const LOST_TIME_PER_PHASE = 4; // seconds (startup + clearance)
const YELLOW_TIME = 4; // seconds
const ALL_RED_TIME = 2; // seconds
const MIN_GREEN = 10; // minimum green time
const MAX_GREEN = 90; // maximum green time
const MIN_CYCLE = 45; // minimum cycle time
const MAX_CYCLE = 180; // maximum cycle time

/**
 * Calculate optimal signal timing using Webster's formula
 */
export function calculateWebsterTiming(
  vehicleCounts: VehicleCounts,
  saturationFlow: number = SATURATION_FLOW
): SignalTimingResult {
  const directions = ['NORTH', 'SOUTH', 'EAST', 'WEST'] as const;
  
  // Calculate flow rates (vehicles per hour, assuming counts are per 5-minute interval)
  const flowRates: Record<string, number> = {};
  directions.forEach(dir => {
    flowRates[dir] = vehicleCounts[dir] * 12; // Convert to hourly rate
  });

  // Define phases (opposite directions can go together)
  const phaseGroups = [
    { name: 'North-South', directions: ['NORTH', 'SOUTH'] },
    { name: 'East-West', directions: ['EAST', 'WEST'] }
  ];

  // Calculate critical flow ratios (y) for each phase
  const flowRatios: number[] = phaseGroups.map(phase => {
    const maxFlow = Math.max(...phase.directions.map(d => flowRates[d]));
    return maxFlow / saturationFlow;
  });

  // Sum of critical flow ratios
  const Y = flowRatios.reduce((a, b) => a + b, 0);
  
  // Total lost time
  const L = phaseGroups.length * LOST_TIME_PER_PHASE;

  // Webster's optimal cycle time formula: Co = (1.5L + 5) / (1 - Y)
  let optimalCycle: number;
  if (Y >= 1) {
    // Oversaturation - use maximum cycle
    optimalCycle = MAX_CYCLE;
  } else if (Y <= 0.1) {
    // Very low traffic - use minimum cycle
    optimalCycle = MIN_CYCLE;
  } else {
    optimalCycle = Math.round((1.5 * L + 5) / (1 - Y));
    optimalCycle = Math.max(MIN_CYCLE, Math.min(MAX_CYCLE, optimalCycle));
  }

  // Calculate effective green time
  const effectiveGreenTotal = optimalCycle - L;

  // Distribute green time proportionally to flow ratios
  const phases: PhaseConfig[] = phaseGroups.map((phase, i) => {
    const proportion = Y > 0 ? flowRatios[i] / Y : 0.5;
    let greenTime = Math.round(proportion * effectiveGreenTotal);
    greenTime = Math.max(MIN_GREEN, Math.min(MAX_GREEN, greenTime));

    return {
      phaseId: `PHASE_${i + 1}`,
      name: phase.name,
      directions: phase.directions,
      greenTime,
      yellowTime: YELLOW_TIME,
      allRedTime: ALL_RED_TIME,
      minGreen: MIN_GREEN,
      maxGreen: MAX_GREEN
    };
  });

  // Calculate efficiency (degree of saturation)
  const efficiency = Y < 1 ? Math.round((1 - Y / 0.9) * 100) : 0;

  // Generate recommendations
  const recommendations: string[] = [];
  if (Y > 0.85) {
    recommendations.push('⚠️ Junction is near capacity. Consider expanding lanes or diverting traffic.');
  }
  if (Y < 0.3) {
    recommendations.push('✅ Low traffic detected. Consider actuated signal control for efficiency.');
  }
  
  const maxFlowDir = directions.reduce((a, b) => flowRates[a] > flowRates[b] ? a : b);
  recommendations.push(`📊 Highest flow from ${maxFlowDir} (${flowRates[maxFlowDir]} veh/hr)`);

  return {
    cycleTime: optimalCycle,
    phases,
    efficiency,
    method: 'Webster Formula',
    recommendations
  };
}

/**
 * Calculate green wave coordination with neighboring junctions
 */
export function calculateGreenWaveCoordination(
  currentJunction: string,
  neighbors: Array<{ junctionId: string; direction: string; distance: number; travelTime: number }>,
  currentCycleTime: number,
  neighborCounts: Record<string, number>
): NeighborCoordination[] {
  return neighbors.map(neighbor => {
    // Calculate optimal offset for green wave
    // The offset should allow vehicles to arrive at the next junction during green
    const suggestedOffset = neighbor.travelTime % currentCycleTime;
    
    return {
      junctionId: neighbor.junctionId,
      direction: neighbor.direction,
      distance: neighbor.distance,
      travelTime: neighbor.travelTime,
      suggestedOffset,
      expectedFlow: neighborCounts[neighbor.junctionId] || 0
    };
  });
}

/**
 * Adaptive timing that considers both current counts and predictions
 */
export function calculateAdaptiveTiming(
  vehicleCounts: VehicleCounts,
  historicalAverage: VehicleCounts,
  neighborIncoming: VehicleCounts
): SignalTimingResult {
  // Weight: 60% current, 25% historical, 15% neighbor incoming
  const blendedCounts: VehicleCounts = {
    NORTH: Math.round(vehicleCounts.NORTH * 0.6 + historicalAverage.NORTH * 0.25 + neighborIncoming.NORTH * 0.15),
    SOUTH: Math.round(vehicleCounts.SOUTH * 0.6 + historicalAverage.SOUTH * 0.25 + neighborIncoming.SOUTH * 0.15),
    EAST: Math.round(vehicleCounts.EAST * 0.6 + historicalAverage.EAST * 0.25 + neighborIncoming.EAST * 0.15),
    WEST: Math.round(vehicleCounts.WEST * 0.6 + historicalAverage.WEST * 0.25 + neighborIncoming.WEST * 0.15)
  };

  const result = calculateWebsterTiming(blendedCounts);
  result.method = 'Adaptive Webster (Real-time + Historical + Neighbor)';
  result.recommendations.push('🔄 Using adaptive algorithm with blended data sources');
  
  return result;
}

/**
 * Calculate fixed-time signal plan for low-variation traffic
 */
export function calculateFixedTimePlan(
  peakCounts: VehicleCounts,
  offPeakCounts: VehicleCounts
): { peak: SignalTimingResult; offPeak: SignalTimingResult } {
  return {
    peak: { ...calculateWebsterTiming(peakCounts), method: 'Fixed-Time (Peak)' },
    offPeak: { ...calculateWebsterTiming(offPeakCounts), method: 'Fixed-Time (Off-Peak)' }
  };
}

/**
 * Get traffic light state based on cycle position
 */
export function getTrafficLightState(
  phases: PhaseConfig[],
  cyclePosition: number // 0 to cycleTime
): Record<string, 'RED' | 'YELLOW' | 'GREEN'> {
  const state: Record<string, 'RED' | 'YELLOW' | 'GREEN'> = {
    NORTH: 'RED',
    SOUTH: 'RED',
    EAST: 'RED',
    WEST: 'RED'
  };

  let position = 0;
  for (const phase of phases) {
    const phaseEnd = position + phase.greenTime + phase.yellowTime + phase.allRedTime;
    
    if (cyclePosition >= position && cyclePosition < position + phase.greenTime) {
      // Green phase
      phase.directions.forEach(d => { state[d] = 'GREEN'; });
      break;
    } else if (cyclePosition >= position + phase.greenTime && cyclePosition < position + phase.greenTime + phase.yellowTime) {
      // Yellow phase
      phase.directions.forEach(d => { state[d] = 'YELLOW'; });
      break;
    }
    position = phaseEnd;
  }

  return state;
}
