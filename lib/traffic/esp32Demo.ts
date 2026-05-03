import { Direction, IJunction } from '@/lib/traffic-types';

export const ESP_MODULE_IDS = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6'] as const;

export type EspModuleId = (typeof ESP_MODULE_IDS)[number];

export interface EspModuleAssignment {
  moduleId: EspModuleId;
  junctionId: string;
  direction: Direction;
  label: string;
}

export interface EspDemoConfig {
  primaryJunctionId: string;
  secondaryJunctionId: string;
  avgSpeedKmh: number;
  distanceKm: number;
  travelTimeSeconds: number;
  moduleAssignments: EspModuleAssignment[];
  updatedAt: string;
}

type JunctionLike = Pick<IJunction, 'junctionId' | 'connectedJunctions' | 'trafficLights' | 'location' | 'name'>;

const DEFAULT_VISIBLE_DIRECTIONS: Direction[] = ['NORTH', 'SOUTH', 'EAST'];

function getDirectionPool(junction: JunctionLike): Direction[] {
  const configuredDirections = (junction.trafficLights || [])
    .map((light) => light.direction)
    .filter((direction): direction is Direction => Boolean(direction));

  const uniqueDirections = Array.from(new Set(configuredDirections));
  if (uniqueDirections.length >= 3) {
    return uniqueDirections.slice(0, 3);
  }

  return Array.from(new Set([...uniqueDirections, ...DEFAULT_VISIBLE_DIRECTIONS])).slice(0, 3) as Direction[];
}

export function buildDefaultModuleAssignments(
  primaryJunction: JunctionLike,
  secondaryJunction: JunctionLike
): EspModuleAssignment[] {
  const primaryDirections = getDirectionPool(primaryJunction);
  const secondaryDirections = getDirectionPool(secondaryJunction);

  return [
    ...primaryDirections.map((direction, index) => ({
      moduleId: ESP_MODULE_IDS[index],
      junctionId: primaryJunction.junctionId,
      direction,
      label: `${primaryJunction.name} ${direction}`,
    })),
    ...secondaryDirections.map((direction, index) => ({
      moduleId: ESP_MODULE_IDS[index + 3],
      junctionId: secondaryJunction.junctionId,
      direction,
      label: `${secondaryJunction.name} ${direction}`,
    })),
  ];
}

function toRadians(value: number): number {
  return (value * Math.PI) / 180;
}

function haversineDistanceKm(primaryJunction: JunctionLike, secondaryJunction: JunctionLike): number {
  const earthRadiusKm = 6371;
  const latDelta = toRadians(secondaryJunction.location.lat - primaryJunction.location.lat);
  const lngDelta = toRadians(secondaryJunction.location.lng - primaryJunction.location.lng);
  const lat1 = toRadians(primaryJunction.location.lat);
  const lat2 = toRadians(secondaryJunction.location.lat);

  const a =
    Math.sin(latDelta / 2) * Math.sin(latDelta / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(lngDelta / 2) * Math.sin(lngDelta / 2);

  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function findDistanceBetweenJunctions(
  primaryJunction: JunctionLike,
  secondaryJunction: JunctionLike
): { distanceKm: number; hasDirectConnection: boolean } {
  const directConnection = (primaryJunction.connectedJunctions || []).find(
    (connection) => connection.junctionId === secondaryJunction.junctionId
  );
  const reverseConnection = (secondaryJunction.connectedJunctions || []).find(
    (connection) => connection.junctionId === primaryJunction.junctionId
  );

  const distanceKm = directConnection?.distance || reverseConnection?.distance || haversineDistanceKm(primaryJunction, secondaryJunction);

  return {
    distanceKm: Number(distanceKm.toFixed(2)),
    hasDirectConnection: Boolean(directConnection || reverseConnection),
  };
}

export function estimateTravelTimeSeconds(distanceKm: number, avgSpeedKmh: number): number {
  const safeSpeed = Math.max(5, avgSpeedKmh);
  const hours = distanceKm / safeSpeed;
  return Math.max(1, Math.round(hours * 3600));
}

function normalizeModuleState(state?: string): 'red' | 'yellow' | 'green' {
  switch ((state || '').toUpperCase()) {
    case 'GREEN':
      return 'green';
    case 'YELLOW':
      return 'yellow';
    default:
      return 'red';
  }
}

export function getModuleStates(
  config: Pick<EspDemoConfig, 'moduleAssignments'>,
  junctions: JunctionLike[]
): Record<EspModuleId, 'red' | 'yellow' | 'green'> {
  const statusMap = ESP_MODULE_IDS.reduce((acc, moduleId) => {
    acc[moduleId] = 'red';
    return acc;
  }, {} as Record<EspModuleId, 'red' | 'yellow' | 'green'>);

  for (const assignment of config.moduleAssignments || []) {
    const junction = junctions.find((item) => item.junctionId === assignment.junctionId);
    const light = junction?.trafficLights?.find((item) => item.direction === assignment.direction);
    statusMap[assignment.moduleId] = normalizeModuleState(light?.currentPhase);
  }

  return statusMap;
}
