import mongoose, { Schema, Document } from 'mongoose';

export type AlertStatus = 'pending' | 'dispatched' | 'attending' | 'resolved' | 'cancelled';
export type IncidentType = 'robbery' | 'rape' | 'harassment' | 'assault' | 'traffic_accident' | 'kidnapping' | 'vandalism' | 'other';

export interface IEmergencyAlert extends Document {
  citizen_id: mongoose.Types.ObjectId;
  citizen_name: string;
  citizen_phone?: string;
  latitude: number;
  longitude: number;
  location_address?: string;
  description?: string;
  incident_type: IncidentType;
  status: AlertStatus;
  // Nearest police station assigned on SOS dispatch
  assigned_station_id?: string;
  assigned_station_name?: string;
  assigned_station_division?: string;
  assigned_station_phone_mobile?: string;
  assigned_station_phone_office?: string;
  assigned_station_dist_km?: number;
  // Officer who claimed the alert
  attending_officer_id?: mongoose.Types.ObjectId;
  attending_officer_name?: string;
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
    incident_type: {
      type: String,
      enum: ['robbery', 'rape', 'harassment', 'assault', 'traffic_accident', 'kidnapping', 'vandalism', 'other'],
      default: 'other',
      index: true,
    },
    status: {
      type: String,
      enum: ['pending', 'dispatched', 'attending', 'resolved', 'cancelled'],
      default: 'pending',
      index: true,
    },
    assigned_station_id:           { type: String, default: undefined, index: true },
    assigned_station_name:         { type: String, default: undefined },
    assigned_station_division:     { type: String, default: undefined },
    assigned_station_phone_mobile: { type: String, default: undefined },
    assigned_station_phone_office: { type: String, default: undefined },
    assigned_station_dist_km:      { type: Number, default: undefined },
    attending_officer_id:   { type: Schema.Types.ObjectId, ref: 'User', default: undefined },
    attending_officer_name: { type: String, default: undefined },
    dispatched_at: { type: Date, default: undefined },
    resolved_at:   { type: Date, default: undefined },
    resolution_notes: { type: String, default: undefined },
  },
  { timestamps: true }
);

EmergencyAlertSchema.index({ citizen_id: 1, createdAt: -1 });
EmergencyAlertSchema.index({ status: 1, createdAt: -1 });

if (mongoose.models.EmergencyAlert) {
  delete (mongoose.models as Record<string, unknown>).EmergencyAlert;
}
const EmergencyAlert = mongoose.model<IEmergencyAlert>('EmergencyAlert', EmergencyAlertSchema);

export default EmergencyAlert;
