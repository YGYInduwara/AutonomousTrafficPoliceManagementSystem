import mongoose, { Schema, Document } from 'mongoose';

export interface IDutyAssignment extends Document {
  officers: { name: string; phone: string }[];
  centroidLat: number;
  centroidLng: number;
  locationName: string;
  patrolRadius: number;
  timeWindow: string;
  assignedDate: string;
  time: string;
  createdAt: Date;
  updatedAt: Date;
}

const DutyAssignmentSchema = new Schema<IDutyAssignment>(
  {
    officers: [
      {
        name: { type: String, required: true },
        phone: { type: String, required: true },
        _id: false,
      },
    ],
    centroidLat: {
      type: Number,
      required: true,
    },
    centroidLng: {
      type: Number,
      required: true,
    },
    locationName: {
      type: String,
      default: 'Unknown Location',
    },
    patrolRadius: {
      type: Number,
      default: 500,
    },
    timeWindow: {
      type: String,
      required: true,
    },
    assignedDate: {
      type: String,
      default: '',
    },
    time: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

const DutyAssignment =
  mongoose.models.DutyAssignment ||
  mongoose.model<IDutyAssignment>('DutyAssignment', DutyAssignmentSchema);

export default DutyAssignment;
