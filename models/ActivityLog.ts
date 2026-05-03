import mongoose, { Schema, Document } from 'mongoose';

export interface IActivityLog extends Document {
  vault_id: mongoose.Types.ObjectId;
  actor_id: mongoose.Types.ObjectId;
  actor_role: string;
  actor_name: string;
  /**
   * Action slugs:
   * uploaded_document | analyzed_document | generated_document |
   * added_comment | shared_vault | removed_access | viewed_vault |
   * updated_document | deleted_document
   */
  action: string;
  target?: string;  // e.g. document title, user name
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const ActivityLogSchema = new Schema<IActivityLog>(
  {
    vault_id: {
      type: Schema.Types.ObjectId,
      ref: 'Vault',
      required: true,
      index: true,
    },
    actor_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    actor_role: { type: String, required: true },
    actor_name: { type: String, required: true },
    action: { type: String, required: true, index: true },
    target: { type: String, default: undefined },
    metadata: { type: Schema.Types.Mixed, default: undefined },
  },
  { timestamps: true }
);

const ActivityLog =
  mongoose.models.ActivityLog ||
  mongoose.model<IActivityLog>('ActivityLog', ActivityLogSchema);

export default ActivityLog;
