export type Direction = "NORTH" | "SOUTH" | "EAST" | "WEST";
export type Movement = "LEFT" | "STRAIGHT" | "RIGHT";
export type TrafficLightColor = "RED" | "YELLOW" | "GREEN";
export type JunctionMode = "AUTO" | "MANUAL" | "EMERGENCY" | "SIMULATION";
export type JunctionStatus = "ACTIVE" | "INACTIVE" | "MAINTENANCE";
export type AlertSeverity = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type AlertType = "HIGH_TRAFFIC" | "ACCIDENT" | "SYSTEM_ERROR" | "CAMERA_DOWN" | "EMERGENCY";
export type AlertStatus = "ACTIVE" | "ACKNOWLEDGED" | "RESOLVED";
export type CameraType = "ESP32-CAM" | "LAPTOP" | "IP_CAMERA";
export type DataSource = "CAMERA" | "MANUAL" | "SIMULATION";
export type PredictionType = "WEEKLY_PATTERN" | "YEARLY_PATTERN" | "REALTIME_TREND" | "NEIGHBOR_BASED";
export type PoliceShift = "MORNING" | "AFTERNOON" | "NIGHT";
export type SettingCategory = "GENERAL" | "TIMING" | "THRESHOLD" | "NOTIFICATION" | "AI";

export interface VehicleCounts {
  car: number;
  bus: number;
  truck: number;
  motorcycle: number;
  bicycle: number;
  van: number;
  threeWheeler: number;
  other: number;
}

export interface Camera {
  cameraId: string;
  direction: Direction;
  type: CameraType;
  ip: string;
  streamUrl: string;
  isActive: boolean;
}

export interface TrafficLight {
  direction: Direction;
  currentPhase: TrafficLightColor;
  allowedMovements: Movement[];
  remainingTime: number;
  isActive: boolean;
}

export interface Phase {
  phaseId: string;
  name: string;
  greenDirections: {
    direction: Direction;
    allowedMovements: Movement[];
  }[];
  duration: number;
  minDuration: number;
  maxDuration: number;
}

export interface ConnectedJunction {
  junctionId: string;
  direction: Direction;
  distance: number;
  estimatedTravelTime: number;
}

export interface IJunction {
  _id?: string;
  junctionId: string;
  name: string;
  location: {
    lat: number;
    lng: number;
    address: string;
  };
  connectedJunctions: ConnectedJunction[];
  cameras: Camera[];
  trafficLights: TrafficLight[];
  currentPhaseIndex: number;
  phaseSequence: Phase[];
  mode: JunctionMode;
  status: JunctionStatus;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IVehicleCount {
  _id?: string;
  junctionId: string;
  direction: Direction;
  cameraId?: string;
  count: number;
  vehicleTypes: VehicleCounts;
  timestamp: Date;
  intervalStart: Date;
  intervalEnd: Date;
  dayOfWeek: string;
  hour: number;
  minute: number;
  date: string;
  week: number;
  month: number;
  year: number;
  source: DataSource;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IPrediction {
  _id?: string;
  junctionId: string;
  direction: Direction;
  predictedCount: number;
  actualCount?: number;
  predictionType: PredictionType;
  confidence: number;
  basedOn: {
    lastWeekSameDay?: number;
    lastYearSameDate?: number;
    neighborJunctionData?: any;
    recentTrend?: number[];
  };
  targetDate: string;
  targetDayOfWeek: string;
  targetHour: number;
  targetMinute: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ILightHistory {
  _id?: string;
  junctionId: string;
  phaseChanges: {
    fromPhase: any;
    toPhase: any;
    reason: string;
    vehicleCounts: any;
    timestamp: Date;
  }[];
  timestamp: Date;
  date: string;
  dayOfWeek: string;
  hour: number;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface PhaseCalculationInput {
  junctionId: string;
  currentCounts: Record<Direction, number>;
  neighborIncoming: Record<Direction, number>;
  predictions: Record<Direction, number>;
  historicalAverage: Record<Direction, number>;
}

export interface PhaseCalculationResult {
  phases: {
    phaseId: string;
    name: string;
    duration: number;
    greenDirections: { direction: Direction; movements: Movement[] }[];
  }[];
  totalCycleTime: number;
  reasoning: string[];
}

export interface IAlert {
  _id?: string;
  junctionId: string;
  type: AlertType;
  severity: AlertSeverity;
  message: string;
  details?: {
    vehicleCount?: number;
    threshold?: number;
    direction?: string;
    suggestedAction?: string;
  };
  notifiedPolice: boolean;
  policeNotificationTime?: Date;
  policeResponse?: string;
  status: AlertStatus;
  createdAt?: Date;
  updatedAt?: Date;
  resolvedAt?: Date;
}

export interface IPoliceContact {
  _id?: string;
  name: string;
  badge: string;
  phone: string;
  email: string;
  assignedJunctions: string[];
  isOnDuty: boolean;
  shift: PoliceShift;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ITrafficSetting {
  _id?: string;
  settingKey: string;
  settingValue: any;
  description: string;
  category: SettingCategory;
  updatedAt?: Date;
}
