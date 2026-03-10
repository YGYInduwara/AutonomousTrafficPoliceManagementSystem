import mongoose, { Schema, Document } from 'mongoose';
import { getTrafficDB } from '@/lib/traffic-db';
import { ILightHistory } from '@/lib/traffic-types';

const LightHistorySchema = new Schema<ILightHistory>(
  {
    junctionId: { type: String, required: true },
    phaseChanges: [{
      fromPhase: { type: Schema.Types.Mixed },
      toPhase: { type: Schema.Types.Mixed },
      reason: { type: String, required: true },
      vehicleCounts: { type: Schema.Types.Mixed },
      timestamp: { type: Date, required: true },
    }],
    timestamp: { type: Date, required: true },
    date: { type: String, required: true },
    dayOfWeek: { type: String, required: true },
    hour: { type: Number, required: true },
  },
  { timestamps: true }
);

LightHistorySchema.index({ junctionId: 1, timestamp: -1 });

let cachedModel: mongoose.Model<ILightHistory> | null = null;

export async function getLightHistoryModel() {
  if (cachedModel) return cachedModel;
  const conn = await getTrafficDB();
  cachedModel = conn.models.LightHistory || conn.model<ILightHistory>('LightHistory', LightHistorySchema, 'traffic_light_history');
  return cachedModel;
}
