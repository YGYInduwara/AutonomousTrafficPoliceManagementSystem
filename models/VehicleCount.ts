import mongoose, { Schema, Document } from 'mongoose';
import { getTrafficDB } from '@/lib/traffic-db';
import { IVehicleCount, Direction, VehicleCounts, DataSource } from '@/lib/traffic-types';

const VehicleCountSchema = new Schema<IVehicleCount>(
  {
    junctionId: { type: String, required: true },
    direction: { type: String, enum: ['NORTH', 'SOUTH', 'EAST', 'WEST'], required: true },
    cameraId: { type: String },
    count: { type: Number, required: true },
    vehicleTypes: { type: Map, of: Number, default: {} },
    timestamp: { type: Date, required: true },
    intervalStart: { type: Date, required: true },
    intervalEnd: { type: Date, required: true },
    dayOfWeek: { type: String, required: true },
    hour: { type: Number, required: true },
    minute: { type: Number, required: true },
    date: { type: String, required: true },
    week: { type: Number, required: true },
    month: { type: Number, required: true },
    year: { type: Number, required: true },
    source: { type: String, enum: ['CAMERA', 'MANUAL', 'SIMULATION'], default: 'CAMERA' },
  },
  { timestamps: true }
);

VehicleCountSchema.index({ junctionId: 1, timestamp: -1 });
VehicleCountSchema.index({ junctionId: 1, date: 1, direction: 1 });
VehicleCountSchema.index({ dayOfWeek: 1, hour: 1 });

let cachedModel: mongoose.Model<IVehicleCount> | null = null;

export async function getVehicleCountModel() {
  if (cachedModel) return cachedModel;
  const conn = await getTrafficDB();
  cachedModel = conn.models.VehicleCount || conn.model<IVehicleCount>('VehicleCount', VehicleCountSchema, 'traffic_vehicle_counts');
  return cachedModel;
}
