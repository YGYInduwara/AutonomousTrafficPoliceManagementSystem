import mongoose, { Schema, Document } from 'mongoose';
import { getTrafficDB } from '@/lib/traffic-db';
import { IAlert, AlertType, AlertSeverity, AlertStatus } from '@/lib/traffic-types';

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
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);

AlertSchema.index({ status: 1, createdAt: -1 });
AlertSchema.index({ junctionId: 1, status: 1 });

let cachedModel: mongoose.Model<IAlert> | null = null;

export async function getAlertModel() {
  if (cachedModel) {
    console.log('📦 Using cached Alert model');
    return cachedModel;
  }
  
  console.log('🔨 Creating new Alert model...');
  const conn = await getTrafficDB();
  console.log('Got traffic DB connection, checking for Alert model...');
  
  cachedModel = conn.models.Alert || conn.model<IAlert>('Alert', AlertSchema, 'traffic_alerts');
  console.log('✅ Alert model ready');
  return cachedModel;
}
