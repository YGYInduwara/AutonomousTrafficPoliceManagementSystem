import mongoose, { Schema, Document } from 'mongoose';

export interface IVerdict extends Document {
  court_schedule_id: mongoose.Types.ObjectId;
  fine_id: mongoose.Types.ObjectId;
  vault_id: mongoose.Types.ObjectId;
  judge_id: mongoose.Types.ObjectId;
  citizen_id: mongoose.Types.ObjectId;
  verdict_type: 'guilty' | 'not_guilty' | 'dismissed' | 'settled' | 'reduced_fine';
  original_fine_amount: number;
  final_fine_amount: number;
  penalty_points?: number;
  license_suspension_days?: number;
  community_service_hours?: number;
  summary: string;
  detailed_judgment?: string;
  is_appealable: boolean;
  appeal_deadline?: Date;
  pronounced_at: Date;
  createdAt: Date;
  updatedAt: Date;
}

const VerdictSchema = new Schema<IVerdict>(
  {
    court_schedule_id: {
      type: Schema.Types.ObjectId,
      ref: 'CourtSchedule',
      required: true,
      index: true,
    },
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
    judge_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    citizen_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    verdict_type: {
      type: String,
      enum: ['guilty', 'not_guilty', 'dismissed', 'settled', 'reduced_fine'],
      required: true,
      index: true,
    },
    original_fine_amount: {
      type: Number,
      required: true,
    },
    final_fine_amount: {
      type: Number,
      required: true,
    },
    penalty_points: {
      type: Number,
      default: undefined,
    },
    license_suspension_days: {
      type: Number,
      default: undefined,
    },
    community_service_hours: {
      type: Number,
      default: undefined,
    },
    summary: {
      type: String,
      required: true,
    },
    detailed_judgment: {
      type: String,
      default: undefined,
    },
    is_appealable: {
      type: Boolean,
      default: true,
    },
    appeal_deadline: {
      type: Date,
      default: undefined,
    },
    pronounced_at: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

const Verdict = mongoose.models.Verdict || mongoose.model<IVerdict>('Verdict', VerdictSchema);

export default Verdict;
