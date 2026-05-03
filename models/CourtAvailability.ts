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
    date: { type: Date, required: [true, 'Date is required'], index: true },
    court_name: { type: String, required: [true, 'Court name is required'], trim: true, maxlength: [150, 'Court name must not exceed 150 characters'] },
    court_room: { type: String, required: [true, 'Court room is required'], trim: true, maxlength: [100, 'Court room must not exceed 100 characters'] },
    slot_start: { type: String, required: [true, 'Slot start time is required'], match: [/^\d{2}:\d{2}$/, 'Slot start must be in HH:MM format'] },
    slot_end: { type: String, required: [true, 'Slot end time is required'], match: [/^\d{2}:\d{2}$/, 'Slot end must be in HH:MM format'] },
    duration_hours: { type: Number, default: 2, min: [0.5, 'Duration must be at least 0.5 hours'], max: [8, 'Duration must not exceed 8 hours'] },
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
