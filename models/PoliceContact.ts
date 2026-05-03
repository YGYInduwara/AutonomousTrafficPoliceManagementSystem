import mongoose, { Schema, Document } from 'mongoose';
import { getTrafficDB } from '@/lib/traffic-db';
import { IPoliceContact, PoliceShift } from '@/lib/traffic-types';

const PoliceContactSchema = new Schema<IPoliceContact>(
  {
    name: { type: String, required: true },
    badge: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String, required: true },
    assignedJunctions: [{ type: String }],
    isOnDuty: { type: Boolean, default: false },
    shift: { type: String, enum: ['MORNING', 'AFTERNOON', 'NIGHT'], required: true },
  },
  { timestamps: true }
);

let cachedModel: mongoose.Model<IPoliceContact> | null = null;

export async function getPoliceContactModel() {
  if (cachedModel) return cachedModel;
  const conn = await getTrafficDB();
  cachedModel = conn.models.PoliceContact || conn.model<IPoliceContact>('PoliceContact', PoliceContactSchema, 'traffic_police_contacts');
  return cachedModel;
}
