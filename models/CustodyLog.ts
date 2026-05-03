import mongoose, { Schema, Document } from 'mongoose';

export type CustodyAction =
  | 'collected'      // initial collection at scene
  | 'transferred'    // transferred to another custodian
  | 'examined'       // examined / analysed
  | 'sealed'         // sealed for court
  | 'submitted_court' // submitted to court
  | 'returned'       // returned after case closed
  | 'destroyed';     // lawfully destroyed

export interface ICustodyLog extends Document {
  evidence_id: mongoose.Types.ObjectId;
  vault_id: mongoose.Types.ObjectId;
  action: CustodyAction;
  custodian_id: mongoose.Types.ObjectId;        // who performed the action
  custodian_name: string;
  custodian_role: string;
  received_from?: string;                       // free-text name of previous holder
  transferred_to?: string;                      // free-text name of next holder
  location?: string;                            // physical location where action occurred
  notes?: string;
  performed_at: Date;
  createdAt: Date;
  updatedAt: Date;
}

const CustodyLogSchema = new Schema<ICustodyLog>(
  {
    evidence_id: {
      type: Schema.Types.ObjectId,
      ref: 'EvidenceFile',
      required: true,
      index: true,
    },
    vault_id: {
      type: Schema.Types.ObjectId,
      ref: 'Vault',
      required: true,
      index: true,
    },
    action: {
      type: String,
      enum: ['collected', 'transferred', 'examined', 'sealed', 'submitted_court', 'returned', 'destroyed'],
      required: true,
    },
    custodian_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    custodian_name: { type: String, required: true },
    custodian_role: { type: String, required: true },
    received_from:  { type: String, default: undefined },
    transferred_to: { type: String, default: undefined },
    location:       { type: String, default: undefined },
    notes:          { type: String, default: undefined },
    performed_at: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true }
);

CustodyLogSchema.index({ evidence_id: 1, performed_at: 1 });

const CustodyLog =
  mongoose.models.CustodyLog ||
  mongoose.model<ICustodyLog>('CustodyLog', CustodyLogSchema);

export default CustodyLog;
