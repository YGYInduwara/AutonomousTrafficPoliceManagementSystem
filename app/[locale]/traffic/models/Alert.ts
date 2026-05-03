import mongoose, { Schema, Document } from 'mongoose';
import { getTrafficDB } from '../lib/database';
import { IAlert, AlertType, AlertSeverity, AlertStatus } from '../types/traffic';

const AlertSchema = new Schema<IAlert>(
  {
    junctionId: { type: String, required: true },
    type: { type: String, enum: ['HIGH_TRAFFIC', 'ACCIDENT', 'SYSTEM_ERROR', 'CAMERA_DOWN', 'EMERGENCY'], required: true },
    severity: { type: String, enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'], required: true },
    message: { type: String, required: true },
    details: {
      vehicleCount: { type: Number },
      threshold: { type: Number },
      direction: { type: String },
      suggestedAction: { type: String },
    },
    notifiedPolice: { type: Boolean, default: false },
    policeNotificationTime: { type: Date },
    policeResponse: { type: String },
    status: { type: String, enum: ['ACTIVE', 'ACKNOWLEDGED', 'RESOLVED'], default: 'ACTIVE' },
  },
  { timestamps: true }
);

AlertSchema.index({ status: 1, createdAt: -1 });
AlertSchema.index({ junctionId: 1, status: 1 });

let cachedModel: mongoose.Model<IAlert> | null = null;

export async function getAlertModel() {
  if (cachedModel) return cachedModel;
  const conn = await getTrafficDB();
  cachedModel = conn.models.Alert || conn.model<IAlert>('Alert', AlertSchema, 'traffic_alerts');
  return cachedModel;
}