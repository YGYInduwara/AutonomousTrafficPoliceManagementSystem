import mongoose, { Schema, Document } from 'mongoose';

export interface IComplaint extends Document {
  complainant_id: mongoose.Types.ObjectId;
  against_officer_id?: mongoose.Types.ObjectId;
  fine_id?: mongoose.Types.ObjectId;
  vault_id?: mongoose.Types.ObjectId;
  complaint_type: 'misconduct' | 'wrongful_fine' | 'evidence_tampering' | 'procedural_violation' | 'corruption' | 'other';
  subject: string;
  description: string;
  supporting_evidence?: string[];
  status: 'submitted' | 'under_review' | 'investigating' | 'resolved' | 'dismissed' | 'escalated';
  priority: 'low' | 'medium' | 'high' | 'critical';
  assigned_to?: mongoose.Types.ObjectId;
  resolution?: string;
  resolved_at?: Date;
  submitted_at: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ComplaintSchema = new Schema<IComplaint>(
  {
    complainant_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    against_officer_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: undefined,
      index: true,
    },
    fine_id: {
      type: Schema.Types.ObjectId,
      ref: 'Fine',
      default: undefined,
      index: true,
    },
    vault_id: {
      type: Schema.Types.ObjectId,
      ref: 'Vault',
      default: undefined,
    },
    complaint_type: {
      type: String,
      enum: ['misconduct', 'wrongful_fine', 'evidence_tampering', 'procedural_violation', 'corruption', 'other'],
      required: true,
      index: true,
    },
    subject: {
      type: String,
      required: [true, 'Subject is required'],
      trim: true,
      minlength: [5, 'Subject must be at least 5 characters'],
      maxlength: [200, 'Subject must not exceed 200 characters'],
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      minlength: [50, 'Description must be at least 50 characters'],
      maxlength: [5000, 'Description must not exceed 5000 characters'],
    },
    supporting_evidence: [
      {
        type: String,
        maxlength: [500, 'Evidence URL must not exceed 500 characters'],
      },
    ],
    status: {
      type: String,
      enum: ['submitted', 'under_review', 'investigating', 'resolved', 'dismissed', 'escalated'],
      default: 'submitted',
      index: true,
    },
    priority: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium',
    },
    assigned_to: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: undefined,
    },
    resolution: {
      type: String,
      default: undefined,
    },
    resolved_at: {
      type: Date,
      default: undefined,
    },
    submitted_at: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

const Complaint = mongoose.models.Complaint || mongoose.model<IComplaint>('Complaint', ComplaintSchema);

export default Complaint;
