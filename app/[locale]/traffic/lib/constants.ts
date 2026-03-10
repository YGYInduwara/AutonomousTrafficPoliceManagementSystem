// Traffic Management System Constants

export const TRAFFIC_CONSTANTS = {
  // Phase timing constants
  MIN_PHASE_DURATION: 30, // seconds
  MAX_PHASE_DURATION: 180, // seconds
  DEFAULT_PHASE_DURATION: 60, // seconds
  YELLOW_LIGHT_DURATION: 3, // seconds
  ALL_RED_DURATION: 2, // seconds

  // Vehicle count intervals
  VEHICLE_COUNT_INTERVAL: 5 * 60 * 1000, // 5 minutes in milliseconds
  PREDICTION_HORIZON_HOURS: 24,

  // Alert thresholds
  HIGH_TRAFFIC_THRESHOLD: 100, // vehicles per interval
  CRITICAL_TRAFFIC_THRESHOLD: 150,
  CAMERA_OFFLINE_TIMEOUT: 10 * 60 * 1000, // 10 minutes

  // Database settings
  DATABASE_NAME: 'traffic_management',
  BATCH_SIZE: 1000, // for bulk operations

  // API settings
  API_TIMEOUT: 30000, // 30 seconds
  MAX_RETRIES: 3,

  // Simulation settings
  SIMULATION_UPDATE_INTERVAL: 60 * 1000, // 1 minute
  SIMULATION_DURATION_MINUTES: 60,

  // Police notification
  POLICE_NOTIFICATION_TIMEOUT: 5 * 60 * 1000, // 5 minutes

  // Analytics
  ANALYTICS_RETENTION_DAYS: 90,
  ANALYTICS_UPDATE_INTERVAL: 15 * 60 * 1000, // 15 minutes
};

export const PHASE_SEQUENCE_DEFAULT = [
  {
    phaseId: 'phase-1',
    name: 'North-South',
    greenDirections: [
      { direction: 'NORTH', allowedMovements: ['LEFT', 'STRAIGHT'] },
      { direction: 'SOUTH', allowedMovements: ['LEFT', 'STRAIGHT'] }
    ],
    duration: 60,
    minDuration: 30,
    maxDuration: 120
  },
  {
    phaseId: 'phase-2',
    name: 'East-West',
    greenDirections: [
      { direction: 'EAST', allowedMovements: ['LEFT', 'STRAIGHT'] },
      { direction: 'WEST', allowedMovements: ['LEFT', 'STRAIGHT'] }
    ],
    duration: 60,
    minDuration: 30,
    maxDuration: 120
  }
];

export const VEHICLE_TYPE_WEIGHTS = {
  car: 1.0,
  bus: 2.5,
  truck: 3.0,
  motorcycle: 0.5,
  bicycle: 0.2,
  van: 1.5,
  threeWheeler: 0.8,
  other: 1.0
};

export const DIRECTION_MAPPING = {
  NORTH: 'NORTH',
  SOUTH: 'SOUTH',
  EAST: 'EAST',
  WEST: 'WEST'
} as const;

export const ALERT_SEVERITY_LEVELS = {
  LOW: { priority: 1, color: 'yellow' },
  MEDIUM: { priority: 2, color: 'orange' },
  HIGH: { priority: 3, color: 'red' },
  CRITICAL: { priority: 4, color: 'darkred' }
};

export const POLICE_SHIFTS = {
  MORNING: { start: '06:00', end: '14:00' },
  AFTERNOON: { start: '14:00', end: '22:00' },
  NIGHT: { start: '22:00', end: '06:00' }
};

export const PREDICTION_ALGORITHMS = {
  HOURLY_AVERAGE: 'hourly-average',
  WEEKLY_PATTERN: 'weekly-pattern',
  LINEAR_REGRESSION: 'linear-regression',
  NEURAL_NETWORK: 'neural-network'
};