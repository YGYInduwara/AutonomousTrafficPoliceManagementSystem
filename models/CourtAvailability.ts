import mongoose, { Schema, Document } from 'mongoose';

export interface ICourtAvailability extends Document {
  date: Date;
  court_name: string;
  court_room: string;
  slot_start: string;       // "09:00"
  slot_end: string;         // "11:00" (start + duration)
  duration_hours: number;   // default 2
  is_available: boolean;
  booked_schedule_id?: mongoose.Types.ObjectId;
  created_by: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const CourtAvailabilitySchema = new Schema<ICourtAvailability>(
  {
    date: { type: Date, required: true, index: true },
    court_name: { type: String, required: true, trim: true },
    court_room: { type: String, required: true, trim: true },
    slot_start: { type: String, required: true },     // "HH:MM"
    slot_end: { type: String, required: true },       // computed
    duration_hours: { type: Number, default: 2, min: 1, max: 8 },
    is_available: { type: Boolean, default: true, index: true },
    booked_schedule_id: {
      type: Schema.Types.ObjectId,
      ref: 'CourtSchedule',
      default: undefined,
    },
    created_by: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  { timestamps: true }
);

// Query performance indexes
CourtAvailabilitySchema.index({ date: 1, is_available: 1 });
CourtAvailabilitySchema.index({ date: 1, court_name: 1, court_room: 1, slot_start: 1 }, { unique: true });

const CourtAvailability =
  mongoose.models.CourtAvailability ||
  mongoose.model<ICourtAvailability>('CourtAvailability', CourtAvailabilitySchema);

export default CourtAvailability;
