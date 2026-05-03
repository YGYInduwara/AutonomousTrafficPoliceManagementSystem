import mongoose, { Schema, Document } from 'mongoose';
import { getTrafficDB } from '@/lib/traffic-db';
import { ITrafficSetting, SettingCategory } from '@/lib/traffic-types';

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
  if (cachedModel) {
    console.log('📦 Using cached TrafficSetting model');
    return cachedModel;
  }
  
  console.log('🔨 Creating new TrafficSetting model...');
  const conn = await getTrafficDB();
  console.log('Got traffic DB connection, checking for TrafficSetting model...');
  
  cachedModel = conn.models.TrafficSetting || conn.model<ITrafficSetting>('TrafficSetting', TrafficSettingSchema, 'traffic_settings');
  console.log('✅ TrafficSetting model ready');
  return cachedModel;
}
