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
  latitude?: number;
  longitude?: number;
  location_address?: string;
  description?: string;
  licence_no?: string;
  officer_id: mongoose.Types.ObjectId;
  status: 'issued' | 'pending' | 'paid' | 'appealed' | 'cancelled';
  recorded_at: Date;
  paid_at?: Date;
  payment_method?: string;
  notes?: string;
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
      required: [true, 'NIC is required'],
      trim: true,
      uppercase: true,
      maxlength: [12, 'NIC must not exceed 12 characters'],
      index: true,
    },
    driver_name: {
      type: String,
      required: [true, 'Driver name is required'],
      trim: true,
      minlength: [2, 'Driver name must be at least 2 characters'],
      maxlength: [100, 'Driver name must not exceed 100 characters'],
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      maxlength: [20, 'Phone number must not exceed 20 characters'],
    },
    vehicle_number: {
      type: String,
      required: [true, 'Vehicle number is required'],
      trim: true,
      uppercase: true,
      minlength: [4, 'Vehicle number is too short'],
      maxlength: [15, 'Vehicle number must not exceed 15 characters'],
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
      required: [true, 'Fine amount is required'],
      min: [1, 'Fine amount must be at least 1'],
      max: [10000000, 'Fine amount must not exceed 10,000,000'],
    },
    latitude: {
      type: Number,
      default: undefined,
      min: [-90,  'Latitude must be between -90 and 90'],
      max: [90,   'Latitude must be between -90 and 90'],
    },
    longitude: {
      type: Number,
      default: undefined,
      min: [-180, 'Longitude must be between -180 and 180'],
      max: [180,  'Longitude must be between -180 and 180'],
    },
    location_address: {
      type: String,
      default: undefined,
      maxlength: [300, 'Location address must not exceed 300 characters'],
    },
    description: {
      type: String,
      default: undefined,
      maxlength: [1000, 'Description must not exceed 1000 characters'],
    },
    licence_no: {
      type: String,
      default: undefined,
      trim: true,
      maxlength: [30, 'Licence number must not exceed 30 characters'],
    },
    officer_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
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
