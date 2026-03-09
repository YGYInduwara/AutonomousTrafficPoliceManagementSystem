import mongoose, { Schema, Document } from 'mongoose';

export type AlertStatus = 'pending' | 'dispatched' | 'resolved' | 'cancelled';

export interface IEmergencyAlert extends Document {
  citizen_id: mongoose.Types.ObjectId;
  citizen_name: string;
  citizen_phone?: string;
  latitude: number;
  longitude: number;
  location_address?: string;
  description?: string;
  status: AlertStatus;
  assigned_officer_id?: mongoose.Types.ObjectId;
  assigned_officer_name?: string;
  assigned_officer_phone?: string;
  dispatched_at?: Date;
  resolved_at?: Date;
  resolution_notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const EmergencyAlertSchema = new Schema<IEmergencyAlert>(
  {
    citizen_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    citizen_name:  { type: String, required: true },
    citizen_phone: { type: String, default: undefined },
    latitude:  { type: Number, required: true },
    longitude: { type: Number, required: true },
    location_address: { type: String, default: undefined },
    description:      { type: String, default: undefined },
    status: {
      type: String,
      enum: ['pending', 'dispatched', 'resolved', 'cancelled'],
      default: 'pending',
      index: true,
    },
    assigned_officer_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: undefined,
      index: true,
    },
    assigned_officer_name:  { type: String, default: undefined },
    assigned_officer_phone: { type: String, default: undefined },
    dispatched_at: { type: Date, default: undefined },
    resolved_at:   { type: Date, default: undefined },
    resolution_notes: { type: String, default: undefined },
  },
  { timestamps: true }
);

EmergencyAlertSchema.index({ citizen_id: 1, createdAt: -1 });
EmergencyAlertSchema.index({ status: 1, createdAt: -1 });

const EmergencyAlert =
  mongoose.models.EmergencyAlert ||
  mongoose.model<IEmergencyAlert>('EmergencyAlert', EmergencyAlertSchema);

export default EmergencyAlert;
