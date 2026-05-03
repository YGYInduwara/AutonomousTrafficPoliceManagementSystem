import mongoose, { Schema, Document } from 'mongoose';

export interface IViolation extends Document {
  id: string;
  description: string;
  fine_range: {
    min: number;
    max: number;
  };
  category: string;
  createdAt: Date;
  updatedAt: Date;
}

const violationSchema = new Schema<IViolation>(
  {
    id: {
      type: String,
      required: true,
      unique: true,
    },
    description: {
      type: String,
      required: true,
    },
    fine_range: {
      min: {
        type: Number,
        required: true,
      },
      max: {
        type: Number,
        required: true,
      },
    },
    category: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

export default mongoose.models.Violation || mongoose.model<IViolation>('Violation', violationSchema);
