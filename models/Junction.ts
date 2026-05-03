import mongoose, { Schema, Document } from 'mongoose';
import { getTrafficDB } from '@/lib/traffic-db';
import { IJunction, Direction, Movement, TrafficLightColor, JunctionMode, JunctionStatus } from '@/lib/traffic-types';

const CameraSchema = new Schema({
  cameraId: { type: String, required: true },
  direction: { type: String, enum: ['NORTH', 'SOUTH', 'EAST', 'WEST'], required: true },
  type: { type: String, enum: ['ESP32-CAM', 'LAPTOP', 'IP_CAMERA'], required: true },
  ip: { type: String, required: true },
  streamUrl: { type: String, required: true },
  isActive: { type: Boolean, default: true },
});

const TrafficLightSchema = new Schema({
  direction: { type: String, enum: ['NORTH', 'SOUTH', 'EAST', 'WEST'], required: true },
  currentPhase: { type: String, enum: ['RED', 'YELLOW', 'GREEN'], default: 'RED' },
  allowedMovements: [{ type: String, enum: ['LEFT', 'STRAIGHT', 'RIGHT'] }],
  remainingTime: { type: Number, default: 0 },
  isActive: { type: Boolean, default: true },
});

const PhaseSchema = new Schema({
  phaseId: { type: String, required: true },
  name: { type: String, required: true },
  greenDirections: [{
    direction: { type: String, enum: ['NORTH', 'SOUTH', 'EAST', 'WEST'], required: true },
    allowedMovements: [{ type: String, enum: ['LEFT', 'STRAIGHT', 'RIGHT'], required: true }],
  }],
  duration: { type: Number, required: true },
  minDuration: { type: Number, required: true },
  maxDuration: { type: Number, required: true },
});

const ConnectedJunctionSchema = new Schema({
  junctionId: { type: String, required: true },
  direction: { type: String, enum: ['NORTH', 'SOUTH', 'EAST', 'WEST'], required: true },
  distance: { type: Number, required: true },
  estimatedTravelTime: { type: Number, required: true },
});

const JunctionSchema = new Schema<IJunction>(
  {
    junctionId: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    location: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true },
      address: { type: String, required: true },
    },
    connectedJunctions: [ConnectedJunctionSchema],
    cameras: [CameraSchema],
    trafficLights: [TrafficLightSchema],
    currentPhaseIndex: { type: Number, default: 0 },
    phaseSequence: [PhaseSchema],
    mode: { type: String, enum: ['AUTO', 'MANUAL', 'EMERGENCY', 'SIMULATION'], default: 'AUTO' },
    status: { type: String, enum: ['ACTIVE', 'INACTIVE', 'MAINTENANCE'], default: 'ACTIVE' },
  },
  { timestamps: true }
);

JunctionSchema.index({ junctionId: 1 });

let cachedModel: mongoose.Model<IJunction> | null = null;

export async function getJunctionModel() {
  if (cachedModel) return cachedModel;
  const conn = await getTrafficDB();
  cachedModel = conn.models.Junction || conn.model<IJunction>('Junction', JunctionSchema, 'traffic_junctions');
  return cachedModel;
}
