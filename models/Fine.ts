import mongoose, { Schema, Document } from 'mongoose';

export interface IFine extends Document {
  nic: string;
  driver_name: string;
  phone: string;
  vehicle_number: string;
  violation_id?: mongoose.Types.ObjectId;
  violation_code?: string;
  violation_name?: string;
  fine_amount: number;
  latitude?: string;
  longitude?: string;
  location_address?: string;
  description?: string;
  officer_id: mongoose.Types.ObjectId;
  officerBadgeNumber?: string;
  status: 'issued' | 'pending' | 'paid' | 'appealed' | 'cancelled';
  recorded_at: Date;
  paid_at?: Date;
  payment_method?: string;
  notes?: string;
  evidencePhoto?: string;
  gpsMetadata?: Record<string, any>;
  is_deleted?: boolean;
  deleted_at?: Date;
  deletion_reason?: string;
  deleted_by?: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const FineSchema = new Schema<IFine>(
  {
    nic: {
      type: String,
      required: true,
      index: true,
    },
    driver_name: {
      type: String,
      required: true,
    },
    phone: {
      type: String,
      required: true,
    },
    vehicle_number: {
      type: String,
      required: true,
      uppercase: true,
      index: true,
    },
    violation_id: {
      type: Schema.Types.ObjectId,
      ref: 'Violation',
      required: false,
      default: null,
    },
    violation_code: {
      type: String,
      default: undefined,
      index: true,
    },
    violation_name: {
      type: String,
      default: undefined,
    },
    fine_amount: {
      type: Number,
      required: true,
    },
    latitude: {
      type: String,
      default: undefined,
    },
    longitude: {
      type: String,
      default: undefined,
    },
    location_address: {
      type: String,
      default: undefined,
    },
    description: {
      type: String,
      default: undefined,
    },
    officer_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    officerBadgeNumber: {
      type: String,
      default: undefined,
      index: true,
    },
    status: {
      type: String,
      enum: ['issued', 'pending', 'paid', 'appealed', 'cancelled'],
      default: 'issued',
      index: true,
    },
    recorded_at: {
      type: Date,
      default: Date.now,
      index: true,
    },
    paid_at: {
      type: Date,
      default: undefined,
    },
    payment_method: {
      type: String,
      default: undefined,
    },
    notes: {
      type: String,
      default: undefined,
    },
    evidencePhoto: {
      type: String,
      required: false,
      default: undefined,
    },
    gpsMetadata: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    is_deleted: {
      type: Boolean,
      default: false,
      index: true,
    },
    deleted_at: {
      type: Date,
      default: undefined,
    },
    deletion_reason: {
      type: String,
      default: undefined,
    },
    deleted_by: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: undefined,
    },
  },
  {
    timestamps: true,
  }
);

const Fine = mongoose.models.Fine || mongoose.model<IFine>('Fine', FineSchema);

export default Fine;
