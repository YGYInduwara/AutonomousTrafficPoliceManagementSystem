import mongoose, { Schema, Document } from 'mongoose';
import { getTrafficDB } from '../lib/database';
import { ITrafficSetting, SettingCategory } from '../types/traffic';

const TrafficSettingSchema = new Schema<ITrafficSetting>(
  {
    settingKey: { type: String, required: true, unique: true },
    settingValue: { type: Schema.Types.Mixed, required: true },
    description: { type: String, required: true },
    category: { type: String, enum: ['GENERAL', 'TIMING', 'THRESHOLD', 'NOTIFICATION', 'AI'], required: true },
  },
  { timestamps: true }
);

TrafficSettingSchema.index({ settingKey: 1 }, { unique: true });

let cachedModel: mongoose.Model<ITrafficSetting> | null = null;

export async function getTrafficSettingModel() {
  if (cachedModel) return cachedModel;
  const conn = await getTrafficDB();
  cachedModel = conn.models.TrafficSetting || conn.model<ITrafficSetting>('TrafficSetting', TrafficSettingSchema, 'traffic_settings');
  return cachedModel;
}