import { NextResponse } from 'next/server';
import { getJunctionModel } from '@/models/Junction';
import { getVehicleCountModel } from '@/models/VehicleCount';
import { getPoliceContactModel } from '@/models/PoliceContact';
import { getTrafficSettingModel } from '@/models/TrafficSetting';
import { getAlertModel } from '@/models/Alert';
import { getPredictionModel } from '@/models/Prediction';
import { getLightHistoryModel } from '@/models/LightHistory';
import type { Direction } from '@/lib/traffic-types';

function randomBetween(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function addVariation(value: number, variationPercent: number = 15): number {
  const variation = value * (variationPercent / 100);
  return Math.max(0, Math.round(value + (Math.random() * 2 - 1) * variation));
}

function getBaseCount(hour: number, minute: number, dayOfWeek: string, junctionMultiplier: number = 1): number {
  const isWeekend = dayOfWeek === "Saturday" || dayOfWeek === "Sunday";

  let base: number;
  if (isWeekend) {
    if (hour < 7) base = randomBetween(3, 10);
    else if (hour < 10) base = randomBetween(15, 25);
    else if (hour < 13) base = randomBetween(25, 40);
    else if (hour < 16) base = randomBetween(30, 45);
    else if (hour < 19) base = randomBetween(25, 35);
    else base = randomBetween(10, 20);
  } else {
    if (hour < 6) base = randomBetween(5, 15);
    else if (hour < 7) base = randomBetween(20, 35);
    else if (hour < 9) base = randomBetween(45, 80);
    else if (hour < 12) base = randomBetween(25, 40);
    else if (hour < 14) base = randomBetween(35, 55);
    else if (hour < 16) base = randomBetween(25, 40);
    else if (hour < 19) base = randomBetween(50, 90);
    else if (hour < 21) base = randomBetween(20, 40);
    else base = randomBetween(8, 20);
  }

  return Math.round(base * junctionMultiplier);
}

function distributeByType(total: number) {
  return {
    car: Math.round(total * 0.42),
    motorcycle: Math.round(total * 0.18),
    bus: Math.round(total * 0.08),
    threeWheeler: Math.round(total * 0.12),
    van: Math.round(total * 0.10),
    truck: Math.round(total * 0.05),
    bicycle: Math.round(total * 0.03),
    other: Math.max(0, total - Math.round(total * 0.42) - Math.round(total * 0.18) - Math.round(total * 0.08) - Math.round(total * 0.12) - Math.round(total * 0.10) - Math.round(total * 0.05) - Math.round(total * 0.03))
  };
}

function getWeekNumber(d: Date): number {
  const start = new Date(d.getFullYear(), 0, 1);
  return Math.ceil(((d.getTime() - start.getTime()) / 86400000 + start.getDay() + 1) / 7);
}

const dayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export async function POST(request: Request) {
  try {
    const Junction = await getJunctionModel();
    const VehicleCount = await getVehicleCountModel();
    const PoliceContact = await getPoliceContactModel();
    const TrafficSetting = await getTrafficSettingModel();
    const Alert = await getAlertModel();
    const Prediction = await getPredictionModel();
    const LightHistory = await getLightHistoryModel();

    // Clear existing data
    await Promise.all([
      Junction.deleteMany({}),
      VehicleCount.deleteMany({}),
      PoliceContact.deleteMany({}),
      TrafficSetting.deleteMany({}),
      Alert.deleteMany({}),
      Prediction.deleteMany({}),
      LightHistory.deleteMany({})
    ]);

    console.log("[SEED] Cleared all collections");

    // ── Junctions (6 junctions for Malabe / Kaduwela area) ───────────────────
    const junctions = [
      {
        junctionId: "J001",
        name: "Kaduwela Junction",
        location: { lat: 6.9367, lng: 79.9831, address: "Kaduwela Town, Kaduwela" },
        connectedJunctions: [
          { junctionId: "J002", direction: "EAST" as Direction, distance: 3200, estimatedTravelTime: 360 },
          { junctionId: "J005", direction: "SOUTH" as Direction, distance: 2400, estimatedTravelTime: 300 }
        ],
        cameras: [
          { cameraId: "CAM001", direction: "SOUTH" as Direction, type: "ESP32-CAM" as const, ip: "10.137.204.31", streamUrl: "http://10.137.204.31/stream", isActive: true },
          { cameraId: "CAM002", direction: "NORTH" as Direction, type: "IP_CAMERA" as const, ip: "10.137.204.32", streamUrl: "http://10.137.204.32/stream", isActive: true }
        ],
        trafficLights: [
          { direction: "NORTH" as Direction, currentPhase: "RED" as const, allowedMovements: [], remainingTime: 0, isActive: true },
          { direction: "SOUTH" as Direction, currentPhase: "GREEN" as const, allowedMovements: ["STRAIGHT", "RIGHT"], remainingTime: 30, isActive: true },
          { direction: "EAST" as Direction, currentPhase: "RED" as const, allowedMovements: [], remainingTime: 0, isActive: true },
          { direction: "WEST" as Direction, currentPhase: "RED" as const, allowedMovements: [], remainingTime: 0, isActive: true }
        ],
        currentPhaseIndex: 0,
        phaseSequence: [
          { phaseId: "NS_THROUGH", name: "North-South Through", greenDirections: [{ direction: "NORTH" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }, { direction: "SOUTH" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }], duration: 30, minDuration: 15, maxDuration: 120 },
          { phaseId: "NS_LEFT", name: "North-South Left Turn", greenDirections: [{ direction: "NORTH" as Direction, allowedMovements: ["LEFT"] }, { direction: "SOUTH" as Direction, allowedMovements: ["LEFT"] }], duration: 15, minDuration: 10, maxDuration: 45 },
          { phaseId: "EW_THROUGH", name: "East-West Through", greenDirections: [{ direction: "EAST" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }, { direction: "WEST" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }], duration: 30, minDuration: 15, maxDuration: 120 },
          { phaseId: "EW_LEFT", name: "East-West Left Turn", greenDirections: [{ direction: "EAST" as Direction, allowedMovements: ["LEFT"] }, { direction: "WEST" as Direction, allowedMovements: ["LEFT"] }], duration: 15, minDuration: 10, maxDuration: 45 }
        ],
        mode: "AUTO" as const,
        status: "ACTIVE" as const
      },
      {
        junctionId: "J002",
        name: "Malabe Junction",
        location: { lat: 6.9147, lng: 79.9710, address: "Malabe Town, Malabe" },
        connectedJunctions: [
          { junctionId: "J001", direction: "WEST" as Direction, distance: 3200, estimatedTravelTime: 360 },
          { junctionId: "J003", direction: "EAST" as Direction, distance: 2800, estimatedTravelTime: 300 },
          { junctionId: "J006", direction: "SOUTH" as Direction, distance: 1500, estimatedTravelTime: 180 }
        ],
        cameras: [
          { cameraId: "CAM003", direction: "WEST" as Direction, type: "IP_CAMERA" as const, ip: "10.137.204.33", streamUrl: "http://10.137.204.33/stream", isActive: true },
          { cameraId: "CAM004", direction: "EAST" as Direction, type: "IP_CAMERA" as const, ip: "10.137.204.34", streamUrl: "http://10.137.204.34/stream", isActive: true }
        ],
        trafficLights: [
          { direction: "NORTH" as Direction, currentPhase: "RED" as const, allowedMovements: [], remainingTime: 0, isActive: true },
          { direction: "SOUTH" as Direction, currentPhase: "GREEN" as const, allowedMovements: ["STRAIGHT", "RIGHT"], remainingTime: 30, isActive: true },
          { direction: "EAST" as Direction, currentPhase: "RED" as const, allowedMovements: [], remainingTime: 0, isActive: true },
          { direction: "WEST" as Direction, currentPhase: "RED" as const, allowedMovements: [], remainingTime: 0, isActive: true }
        ],
        currentPhaseIndex: 0,
        phaseSequence: [
          { phaseId: "NS_THROUGH", name: "North-South Through", greenDirections: [{ direction: "NORTH" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }, { direction: "SOUTH" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }], duration: 30, minDuration: 15, maxDuration: 120 },
          { phaseId: "NS_LEFT", name: "North-South Left Turn", greenDirections: [{ direction: "NORTH" as Direction, allowedMovements: ["LEFT"] }, { direction: "SOUTH" as Direction, allowedMovements: ["LEFT"] }], duration: 15, minDuration: 10, maxDuration: 45 },
          { phaseId: "EW_THROUGH", name: "East-West Through", greenDirections: [{ direction: "EAST" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }, { direction: "WEST" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }], duration: 30, minDuration: 15, maxDuration: 120 },
          { phaseId: "EW_LEFT", name: "East-West Left Turn", greenDirections: [{ direction: "EAST" as Direction, allowedMovements: ["LEFT"] }, { direction: "WEST" as Direction, allowedMovements: ["LEFT"] }], duration: 15, minDuration: 10, maxDuration: 45 }
        ],
        mode: "AUTO" as const,
        status: "ACTIVE" as const
      },
      {
        junctionId: "J003",
        name: "Pittugala Junction",
        location: { lat: 6.9220, lng: 79.9950, address: "Pittugala, Malabe" },
        connectedJunctions: [
          { junctionId: "J002", direction: "WEST" as Direction, distance: 2800, estimatedTravelTime: 300 },
          { junctionId: "J004", direction: "NORTH" as Direction, distance: 2100, estimatedTravelTime: 240 }
        ],
        cameras: [
          { cameraId: "CAM005", direction: "SOUTH" as Direction, type: "IP_CAMERA" as const, ip: "10.137.204.35", streamUrl: "http://10.137.204.35/stream", isActive: true }
        ],
        trafficLights: [
          { direction: "NORTH" as Direction, currentPhase: "RED" as const, allowedMovements: [], remainingTime: 0, isActive: true },
          { direction: "SOUTH" as Direction, currentPhase: "GREEN" as const, allowedMovements: ["STRAIGHT", "RIGHT"], remainingTime: 30, isActive: true },
          { direction: "EAST" as Direction, currentPhase: "RED" as const, allowedMovements: [], remainingTime: 0, isActive: true },
          { direction: "WEST" as Direction, currentPhase: "RED" as const, allowedMovements: [], remainingTime: 0, isActive: true }
        ],
        currentPhaseIndex: 0,
        phaseSequence: [
          { phaseId: "NS_THROUGH", name: "North-South Through", greenDirections: [{ direction: "NORTH" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }, { direction: "SOUTH" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }], duration: 30, minDuration: 15, maxDuration: 120 },
          { phaseId: "NS_LEFT", name: "North-South Left Turn", greenDirections: [{ direction: "NORTH" as Direction, allowedMovements: ["LEFT"] }, { direction: "SOUTH" as Direction, allowedMovements: ["LEFT"] }], duration: 15, minDuration: 10, maxDuration: 45 },
          { phaseId: "EW_THROUGH", name: "East-West Through", greenDirections: [{ direction: "EAST" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }, { direction: "WEST" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }], duration: 30, minDuration: 15, maxDuration: 120 },
          { phaseId: "EW_LEFT", name: "East-West Left Turn", greenDirections: [{ direction: "EAST" as Direction, allowedMovements: ["LEFT"] }, { direction: "WEST" as Direction, allowedMovements: ["LEFT"] }], duration: 15, minDuration: 10, maxDuration: 45 }
        ],
        mode: "AUTO" as const,
        status: "ACTIVE" as const
      },
      {
        junctionId: "J004",
        name: "Kaduwela – Athurugiriya Junction",
        location: { lat: 6.9450, lng: 79.9920, address: "Athurugiriya Road, Kaduwela" },
        connectedJunctions: [
          { junctionId: "J003", direction: "SOUTH" as Direction, distance: 2100, estimatedTravelTime: 240 },
          { junctionId: "J001", direction: "WEST" as Direction, distance: 2600, estimatedTravelTime: 300 }
        ],
        cameras: [
          { cameraId: "CAM006", direction: "NORTH" as Direction, type: "IP_CAMERA" as const, ip: "10.137.204.36", streamUrl: "http://10.137.204.36/stream", isActive: true }
        ],
        trafficLights: [
          { direction: "NORTH" as Direction, currentPhase: "RED" as const, allowedMovements: [], remainingTime: 0, isActive: true },
          { direction: "SOUTH" as Direction, currentPhase: "GREEN" as const, allowedMovements: ["STRAIGHT", "RIGHT"], remainingTime: 30, isActive: true },
          { direction: "EAST" as Direction, currentPhase: "RED" as const, allowedMovements: [], remainingTime: 0, isActive: true },
          { direction: "WEST" as Direction, currentPhase: "RED" as const, allowedMovements: [], remainingTime: 0, isActive: true }
        ],
        currentPhaseIndex: 0,
        phaseSequence: [
          { phaseId: "NS_THROUGH", name: "North-South Through", greenDirections: [{ direction: "NORTH" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }, { direction: "SOUTH" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }], duration: 30, minDuration: 15, maxDuration: 120 },
          { phaseId: "EW_THROUGH", name: "East-West Through", greenDirections: [{ direction: "EAST" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }, { direction: "WEST" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }], duration: 30, minDuration: 15, maxDuration: 120 }
        ],
        mode: "AUTO" as const,
        status: "ACTIVE" as const
      },
      {
        junctionId: "J005",
        name: "Kaduwela Interchange (Expressway)",
        location: { lat: 6.9300, lng: 79.9600, address: "Kaduwela Interchange, E01 Expressway" },
        connectedJunctions: [
          { junctionId: "J001", direction: "NORTH" as Direction, distance: 2400, estimatedTravelTime: 300 },
          { junctionId: "J006", direction: "EAST" as Direction, distance: 3500, estimatedTravelTime: 420 }
        ],
        cameras: [
          { cameraId: "CAM007", direction: "NORTH" as Direction, type: "IP_CAMERA" as const, ip: "10.137.204.37", streamUrl: "http://10.137.204.37/stream", isActive: true },
          { cameraId: "CAM008", direction: "SOUTH" as Direction, type: "IP_CAMERA" as const, ip: "10.137.204.38", streamUrl: "http://10.137.204.38/stream", isActive: true }
        ],
        trafficLights: [
          { direction: "NORTH" as Direction, currentPhase: "RED" as const, allowedMovements: [], remainingTime: 0, isActive: true },
          { direction: "SOUTH" as Direction, currentPhase: "GREEN" as const, allowedMovements: ["STRAIGHT", "RIGHT"], remainingTime: 30, isActive: true },
          { direction: "EAST" as Direction, currentPhase: "RED" as const, allowedMovements: [], remainingTime: 0, isActive: true },
          { direction: "WEST" as Direction, currentPhase: "RED" as const, allowedMovements: [], remainingTime: 0, isActive: true }
        ],
        currentPhaseIndex: 0,
        phaseSequence: [
          { phaseId: "NS_THROUGH", name: "North-South Through", greenDirections: [{ direction: "NORTH" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }, { direction: "SOUTH" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }], duration: 30, minDuration: 15, maxDuration: 120 },
          { phaseId: "NS_LEFT", name: "North-South Left Turn", greenDirections: [{ direction: "NORTH" as Direction, allowedMovements: ["LEFT"] }, { direction: "SOUTH" as Direction, allowedMovements: ["LEFT"] }], duration: 15, minDuration: 10, maxDuration: 45 },
          { phaseId: "EW_THROUGH", name: "East-West Through", greenDirections: [{ direction: "EAST" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }, { direction: "WEST" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }], duration: 30, minDuration: 15, maxDuration: 120 },
          { phaseId: "EW_LEFT", name: "East-West Left Turn", greenDirections: [{ direction: "EAST" as Direction, allowedMovements: ["LEFT"] }, { direction: "WEST" as Direction, allowedMovements: ["LEFT"] }], duration: 15, minDuration: 10, maxDuration: 45 }
        ],
        mode: "AUTO" as const,
        status: "ACTIVE" as const
      },
      {
        junctionId: "J006",
        name: "SLIIT – Malabe Campus Junction",
        location: { lat: 6.9147, lng: 79.9729, address: "New Kandy Road near SLIIT, Malabe" },
        connectedJunctions: [
          { junctionId: "J002", direction: "NORTH" as Direction, distance: 1500, estimatedTravelTime: 180 },
          { junctionId: "J005", direction: "WEST" as Direction, distance: 3500, estimatedTravelTime: 420 }
        ],
        cameras: [
          { cameraId: "CAM009", direction: "EAST" as Direction, type: "IP_CAMERA" as const, ip: "10.137.204.39", streamUrl: "http://10.137.204.39/stream", isActive: true }
        ],
        trafficLights: [
          { direction: "NORTH" as Direction, currentPhase: "RED" as const, allowedMovements: [], remainingTime: 0, isActive: true },
          { direction: "SOUTH" as Direction, currentPhase: "GREEN" as const, allowedMovements: ["STRAIGHT", "RIGHT"], remainingTime: 30, isActive: true },
          { direction: "EAST" as Direction, currentPhase: "RED" as const, allowedMovements: [], remainingTime: 0, isActive: true },
          { direction: "WEST" as Direction, currentPhase: "RED" as const, allowedMovements: [], remainingTime: 0, isActive: true }
        ],
        currentPhaseIndex: 0,
        phaseSequence: [
          { phaseId: "NS_THROUGH", name: "North-South Through", greenDirections: [{ direction: "NORTH" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }, { direction: "SOUTH" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }], duration: 30, minDuration: 15, maxDuration: 120 },
          { phaseId: "EW_THROUGH", name: "East-West Through", greenDirections: [{ direction: "EAST" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }, { direction: "WEST" as Direction, allowedMovements: ["STRAIGHT", "RIGHT"] }], duration: 30, minDuration: 15, maxDuration: 120 }
        ],
        mode: "SIMULATION" as const,
        status: "ACTIVE" as const
      }
    ];

    await Junction.insertMany(junctions);
    console.log("[SEED] 6 junctions created (Malabe/Kaduwela area)");

    // ── Police Contacts (8 officers) ─────────────────────────────────────────
    const policeContacts = [
      { name: "Officer Perera", badge: "TP001", phone: "+94771234567", email: "perera@police.lk", assignedJunctions: ["J001"], isOnDuty: true, shift: "MORNING" as const },
      { name: "Officer Silva", badge: "TP002", phone: "+94772345678", email: "silva@police.lk", assignedJunctions: ["J002"], isOnDuty: true, shift: "MORNING" as const },
      { name: "Officer Fernando", badge: "TP003", phone: "+94773456789", email: "fernando@police.lk", assignedJunctions: ["J003"], isOnDuty: false, shift: "AFTERNOON" as const },
      { name: "Officer Bandara", badge: "TP004", phone: "+94774567890", email: "bandara@police.lk", assignedJunctions: ["J001", "J004"], isOnDuty: true, shift: "AFTERNOON" as const },
      { name: "Officer Jayasinghe", badge: "TP005", phone: "+94775678901", email: "jayasinghe@police.lk", assignedJunctions: ["J002", "J005"], isOnDuty: false, shift: "NIGHT" as const },
      { name: "Officer Dissanayake", badge: "TP006", phone: "+94776789012", email: "dissanayake@police.lk", assignedJunctions: ["J003", "J005"], isOnDuty: false, shift: "NIGHT" as const },
      { name: "Sergeant Kumara", badge: "TP007", phone: "+94777890123", email: "kumara@police.lk", assignedJunctions: ["J001", "J002", "J003"], isOnDuty: true, shift: "MORNING" as const },
      { name: "Inspector Wijesinghe", badge: "TP008", phone: "+94778901234", email: "wijesinghe@police.lk", assignedJunctions: ["J001", "J002", "J003", "J004", "J005", "J006"], isOnDuty: true, shift: "MORNING" as const },
      { name: "Officer Rathnayake", badge: "TP009", phone: "+94779012345", email: "rathnayake@police.lk", assignedJunctions: ["J006"], isOnDuty: true, shift: "MORNING" as const },
      { name: "Officer de Zoysa", badge: "TP010", phone: "+94780123456", email: "dezoysa@police.lk", assignedJunctions: ["J004", "J006"], isOnDuty: false, shift: "AFTERNOON" as const }
    ];

    await PoliceContact.insertMany(policeContacts);
    console.log("[SEED] 10 police contacts created");

    // ── Settings ─────────────────────────────────────────────────────────────
    const settings = [
      { settingKey: "HIGH_THRESHOLD", settingValue: 50, description: "Vehicle count threshold for high traffic alert", category: "THRESHOLD" as const },
      { settingKey: "CRITICAL_THRESHOLD", settingValue: 100, description: "Vehicle count threshold for critical alert", category: "THRESHOLD" as const },
      { settingKey: "PHASE_MIN_DURATION", settingValue: 15, description: "Minimum green phase duration in seconds", category: "TIMING" as const },
      { settingKey: "PHASE_MAX_DURATION", settingValue: 120, description: "Maximum green phase duration in seconds", category: "TIMING" as const },
      { settingKey: "YELLOW_DURATION", settingValue: 5, description: "Yellow light duration in seconds", category: "TIMING" as const },
      { settingKey: "ALL_RED_DURATION", settingValue: 2, description: "All-red clearance duration in seconds", category: "TIMING" as const },
      { settingKey: "DETECTION_INTERVAL", settingValue: 3, description: "Seconds between vehicle detection frames", category: "GENERAL" as const },
      { settingKey: "NIGHT_MODE_START", settingValue: 23, description: "Night mode start hour", category: "TIMING" as const },
      { settingKey: "NIGHT_MODE_END", settingValue: 5, description: "Night mode end hour", category: "TIMING" as const },
      { settingKey: "POLICE_NOTIFICATION_ENABLED", settingValue: true, description: "Enable police email notifications", category: "NOTIFICATION" as const },
      { settingKey: "PREDICTION_LOOKBACK_WEEKS", settingValue: 4, description: "Number of weeks to look back for predictions", category: "AI" as const }
    ];

    await TrafficSetting.insertMany(settings);
    console.log("[SEED] 11 settings created");

    // ── Vehicle Count Data (2 years: Mar 2024 → Mar 2026) ─────────────────
    // Junction traffic multipliers (Kaduwela interchange & Malabe busiest)
    const junctionMultipliers: Record<string, number> = { J001: 1.25, J002: 1.35, J003: 0.90, J004: 0.80, J005: 1.40, J006: 1.10 };
    const directionWeights: Record<string, number> = { NORTH: 0.30, SOUTH: 0.25, EAST: 0.25, WEST: 0.20 };

    const startDate = new Date('2024-03-11');
    const endDate = new Date('2026-03-10');

    let vehicleCounts: any[] = [];
    let totalVCInserted = 0;
    const batchSize = 2000;

    for (let date = new Date(startDate); date <= endDate; date.setDate(date.getDate() + 1)) {
      const dayOfWeek = dayNames[date.getDay()];
      const dateStr = date.toISOString().split('T')[0];
      const weekNum = getWeekNumber(date);

      for (const junction of junctions) {
        const directions = junction.trafficLights.map((tl: any) => tl.direction);
        const mult = junctionMultipliers[junction.junctionId] || 1;

        for (const direction of directions) {
          for (let hour = 0; hour < 24; hour += 4) {
            for (const minute of [0]) {
              const timestamp = new Date(date);
              timestamp.setHours(hour, minute, randomBetween(0, 59), 0);

              const baseCount = getBaseCount(hour, minute, dayOfWeek, mult);
              const wt = directionWeights[direction as string] || 0.25;
              const finalCount = addVariation(Math.round(baseCount * wt));

              const intervalStart = new Date(timestamp);
              intervalStart.setSeconds(0, 0);
              const intervalEnd = new Date(intervalStart);
              intervalEnd.setMinutes(intervalEnd.getMinutes() + 30);

              vehicleCounts.push({
                junctionId: junction.junctionId,
                direction,
                count: finalCount,
                vehicleTypes: distributeByType(finalCount),
                timestamp,
                intervalStart,
                intervalEnd,
                dayOfWeek,
                hour,
                minute,
                date: dateStr,
                week: weekNum,
                month: date.getMonth() + 1,
                year: date.getFullYear(),
                source: "SIMULATION" as const
              });

              // Flush batch
              if (vehicleCounts.length >= batchSize) {
                await VehicleCount.insertMany(vehicleCounts, { ordered: false });
                totalVCInserted += vehicleCounts.length;
                vehicleCounts = [];
              }
            }
          }
        }
      }
    }
    // Insert remainder
    if (vehicleCounts.length > 0) {
      await VehicleCount.insertMany(vehicleCounts, { ordered: false });
      totalVCInserted += vehicleCounts.length;
    }
    console.log(`[SEED] ${totalVCInserted.toLocaleString()} vehicle count records created (2 years × 6 junctions)`);  

    // ── Alerts (historical — 200+ alerts over 180 days) ──────────────────────
    const alertTypes: Array<{ type: string; severity: string; message: string; suggestedAction: string }> = [
      { type: "HIGH_TRAFFIC", severity: "MEDIUM", message: "High traffic volume detected", suggestedAction: "Extend green phase duration" },
      { type: "HIGH_TRAFFIC", severity: "HIGH", message: "Very high traffic congestion", suggestedAction: "Deploy traffic officer" },
      { type: "HIGH_TRAFFIC", severity: "CRITICAL", message: "Severe traffic jam — vehicles backed up", suggestedAction: "Open auxiliary lanes and deploy officers" },
      { type: "ACCIDENT", severity: "HIGH", message: "Vehicle accident detected at junction", suggestedAction: "Dispatch emergency services immediately" },
      { type: "ACCIDENT", severity: "CRITICAL", message: "Multi-vehicle collision blocking traffic", suggestedAction: "Close junction and reroute traffic" },
      { type: "CAMERA_DOWN", severity: "LOW", message: "Camera offline — no feed available", suggestedAction: "Check camera hardware and network" },
      { type: "CAMERA_DOWN", severity: "MEDIUM", message: "Multiple cameras offline at junction", suggestedAction: "Send technician to inspect" },
      { type: "SYSTEM_ERROR", severity: "MEDIUM", message: "Traffic light controller communication failure", suggestedAction: "Reset controller and switch to manual" },
      { type: "EMERGENCY", severity: "CRITICAL", message: "Emergency vehicle approaching — priority override", suggestedAction: "Clear path: set all lights to red except emergency route" },
    ];

    const alerts: any[] = [];
    for (let i = 0; i < 400; i++) {
      const daysAgo = randomBetween(0, 729);
      const alertDate = new Date(endDate);
      alertDate.setDate(alertDate.getDate() - daysAgo);
      alertDate.setHours(randomBetween(6, 22), randomBetween(0, 59), randomBetween(0, 59));

      const template = alertTypes[randomBetween(0, alertTypes.length - 1)];
      const junction = junctions[randomBetween(0, junctions.length - 1)];
      const dirs = junction.trafficLights.map((tl: any) => tl.direction);
      const dir = dirs[randomBetween(0, dirs.length - 1)];

      const isResolved = daysAgo > 0 || Math.random() > 0.3;
      const resolvedAt = isResolved ? new Date(alertDate.getTime() + randomBetween(5, 120) * 60000) : undefined;

      alerts.push({
        junctionId: junction.junctionId,
        type: template.type,
        severity: template.severity,
        message: `${template.message} at ${junction.name} (${dir})`,
        details: {
          vehicleCount: template.type === "HIGH_TRAFFIC" ? randomBetween(50, 150) : undefined,
          threshold: template.type === "HIGH_TRAFFIC" ? 50 : undefined,
          direction: dir,
          suggestedAction: template.suggestedAction
        },
        notifiedPolice: Math.random() > 0.3,
        policeNotificationTime: Math.random() > 0.3 ? new Date(alertDate.getTime() + randomBetween(1, 5) * 60000) : undefined,
        status: isResolved ? (Math.random() > 0.5 ? "RESOLVED" : "ACKNOWLEDGED") : "ACTIVE",
        resolvedAt,
        createdAt: alertDate,
        updatedAt: resolvedAt || alertDate
      });
    }
    await Alert.insertMany(alerts);
    console.log(`[SEED] ${alerts.length} alerts created`);

    // ── Light History (phase changes — ~30 per day per junction) ──────────────
    let lightHistory: any[] = [];
    let totalLHInserted = 0;
    const phaseNames = ["NS_THROUGH", "NS_LEFT", "EW_THROUGH", "EW_LEFT"];
    const phaseReasons = ["AUTO_TIMER", "AUTO_TIMER", "AUTO_TIMER", "ADAPTIVE", "ADAPTIVE", "MANUAL_OVERRIDE", "EMERGENCY"];

    for (let daysAgo = 0; daysAgo < 90; daysAgo++) {
      const d = new Date(endDate);
      d.setDate(d.getDate() - daysAgo);
      const dayOfWeek = dayNames[d.getDay()];
      const dateStr = d.toISOString().split('T')[0];

      for (const junction of junctions) {
        // Generate phase changes throughout the day
        const changesPerDay = randomBetween(24, 40);
        for (let c = 0; c < changesPerDay; c++) {
          const hour = Math.floor((c / changesPerDay) * 24);
          const fromIdx = randomBetween(0, phaseNames.length - 1);
          const toIdx = (fromIdx + 1) % phaseNames.length;
          const ts = new Date(d);
          ts.setHours(hour, randomBetween(0, 59), randomBetween(0, 59));

          lightHistory.push({
            junctionId: junction.junctionId,
            phaseChanges: [{
              fromPhase: phaseNames[fromIdx],
              toPhase: phaseNames[toIdx],
              reason: phaseReasons[randomBetween(0, phaseReasons.length - 1)],
              vehicleCounts: { NORTH: randomBetween(2, 30), SOUTH: randomBetween(2, 30), EAST: randomBetween(2, 25), WEST: randomBetween(2, 20) },
              timestamp: ts
            }],
            timestamp: ts,
            date: dateStr,
            dayOfWeek,
            hour
          });
        }

        if (lightHistory.length >= batchSize) {
          await LightHistory.insertMany(lightHistory, { ordered: false });
          totalLHInserted += lightHistory.length;
          lightHistory = [];
        }
      }
    }
    if (lightHistory.length > 0) {
      await LightHistory.insertMany(lightHistory, { ordered: false });
      totalLHInserted += lightHistory.length;
    }
    console.log(`[SEED] ${totalLHInserted.toLocaleString()} light history records created (90 days)`);

    // ── Predictions (next 7 days) ────────────────────────────────────────────
    const predictions: any[] = [];
    for (let dayOffset = 0; dayOffset < 7; dayOffset++) {
      const targetDate = new Date(endDate);
      targetDate.setDate(targetDate.getDate() + dayOffset);
      const tgtDateStr = targetDate.toISOString().split('T')[0];
      const tgtDayOfWeek = dayNames[targetDate.getDay()];

      for (const junction of junctions) {
        const dirs = junction.trafficLights.map((tl: any) => tl.direction);
        const mult = junctionMultipliers[junction.junctionId] || 1;

        for (const direction of dirs) {
          // Predict for key hours (6-22) every 30 min
          for (let hour = 6; hour <= 22; hour++) {
            for (const minute of [0, 30]) {
              const baseCount = getBaseCount(hour, minute, tgtDayOfWeek, mult);
              const wt = directionWeights[direction as string] || 0.25;
              const predicted = Math.round(baseCount * wt);
              const confidence = 0.65 + Math.random() * 0.30;

              predictions.push({
                junctionId: junction.junctionId,
                direction,
                predictedCount: predicted,
                predictionType: Math.random() > 0.5 ? "WEEKLY_PATTERN" : "REALTIME_TREND",
                confidence: parseFloat(confidence.toFixed(3)),
                basedOn: {
                  lastWeekSameDay: addVariation(predicted, 20),
                  recentTrend: [addVariation(predicted, 25), addVariation(predicted, 20), addVariation(predicted, 15)]
                },
                targetDate: tgtDateStr,
                targetDayOfWeek: tgtDayOfWeek,
                targetHour: hour,
                targetMinute: minute
              });
            }
          }
        }
      }
    }
    await Prediction.insertMany(predictions, { ordered: false });
    console.log(`[SEED] ${predictions.length.toLocaleString()} predictions created (7 days ahead)`);

    const summary = {
      junctions: junctions.length,
      vehicleCounts: totalVCInserted,
      policeContacts: policeContacts.length,
      settings: settings.length,
      alerts: alerts.length,
      lightHistory: totalLHInserted,
      predictions: predictions.length,
      dateRange: { from: startDate.toISOString().split('T')[0], to: endDate.toISOString().split('T')[0] }
    };

    console.log("[SEED] ✅ Complete!", JSON.stringify(summary));

    return NextResponse.json({
      success: true,
      message: "Database seeded with large dataset successfully",
      data: summary
    });

  } catch (error) {
    console.error('Seed error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to seed database',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
