import mongoose, { Schema, Document } from 'mongoose';

export interface IOfficer extends Document {
  name: string;
  phoneNumber: string;
  isAvailable: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const OfficerSchema = new Schema<IOfficer>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    phoneNumber: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  }
);

const Officer =
  mongoose.models.Officer ||
  mongoose.model<IOfficer>('Officer', OfficerSchema);

export default Officer;
