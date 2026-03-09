import mongoose, { Schema, Document } from 'mongoose';

export interface ICourtSchedule extends Document {
  fine_id: mongoose.Types.ObjectId;
  vault_id: mongoose.Types.ObjectId;
  citizen_id: mongoose.Types.ObjectId;
  judge_id?: mongoose.Types.ObjectId;
  lawyer_id?: mongoose.Types.ObjectId;
  court_name: string;
  court_room?: string;
  case_number: string;
  hearing_date: Date;
  hearing_time: string;
  hearing_type: 'initial' | 'follow_up' | 'final' | 'appeal';
  status: 'scheduled' | 'in_progress' | 'adjourned' | 'completed' | 'cancelled' | 'declined';
  duration_hours: number;
  availability_id?: mongoose.Types.ObjectId;
  decline_reason?: string;
  notes?: string;
  adjournment_reason?: string;
  next_hearing_date?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const CourtScheduleSchema = new Schema<ICourtSchedule>(
  {
    fine_id: {
      type: Schema.Types.ObjectId,
      ref: 'Fine',
      required: true,
      index: true,
    },
    vault_id: {
      type: Schema.Types.ObjectId,
      ref: 'Vault',
      required: true,
      index: true,
    },
    citizen_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    judge_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: undefined,
      index: true,
    },
    lawyer_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: undefined,
    },
    court_name: {
      type: String,
      required: true,
    },
    court_room: {
      type: String,
      default: undefined,
    },
    case_number: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    hearing_date: {
      type: Date,
      required: true,
      index: true,
    },
    hearing_time: {
      type: String,
      required: true,
    },
    hearing_type: {
      type: String,
      enum: ['initial', 'follow_up', 'final', 'appeal'],
      default: 'initial',
    },
    status: {
      type: String,
      enum: ['scheduled', 'in_progress', 'adjourned', 'completed', 'cancelled', 'declined'],
      default: 'scheduled',
      index: true,
    },
    duration_hours: {
      type: Number,
      default: 2,
      min: 1,
      max: 8,
    },
    availability_id: {
      type: Schema.Types.ObjectId,
      ref: 'CourtAvailability',
      default: undefined,
    },
    decline_reason: {
      type: String,
      default: undefined,
    },
    notes: {
      type: String,
      default: undefined,
    },
    adjournment_reason: {
      type: String,
      default: undefined,
    },
    next_hearing_date: {
      type: Date,
      default: undefined,
    },
  },
  {
    timestamps: true,
  }
);

const CourtSchedule = mongoose.models.CourtSchedule || mongoose.model<ICourtSchedule>('CourtSchedule', CourtScheduleSchema);

export default CourtSchedule;
