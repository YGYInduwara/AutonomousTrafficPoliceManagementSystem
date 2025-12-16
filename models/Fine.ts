import mongoose, { Schema, Document } from 'mongoose';

export interface IFine extends Document {
  officer_id: mongoose.Types.ObjectId;
  nic: string;
  phone: string;
  vehicle_number: string;
  violation_id: mongoose.Types.ObjectId;
  fine_amount: number;
  status: 'pending' | 'paid' | 'disputed' | 'cancelled';
  latitude?: number;
  longitude?: number;
  location_address?: string;
  description?: string;
  recorded_at: Date;
  updatedAt: Date;
}

const fineSchema = new Schema<IFine>(
  {
    officer_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    nic: {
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
    },
    violation_id: {
      type: Schema.Types.ObjectId,
      ref: 'Violation',
      required: true,
    },
    fine_amount: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'paid', 'disputed', 'cancelled'],
      default: 'pending',
    },
    latitude: Number,
    longitude: Number,
    location_address: String,
    description: String,
    recorded_at: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

export default mongoose.models.Fine || mongoose.model<IFine>('Fine', fineSchema);
