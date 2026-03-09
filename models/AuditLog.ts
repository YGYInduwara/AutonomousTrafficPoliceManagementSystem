import mongoose, { Schema, Document } from 'mongoose';

export interface IAuditLog extends Document {
  user_id: mongoose.Types.ObjectId;
  action: 'create' | 'read' | 'update' | 'delete' | 'download' | 'upload' | 'login' | 'logout' | 'export' | 'share' | 'escalate';
  resource_type: 'vault' | 'evidence' | 'fine' | 'payment' | 'court_schedule' | 'verdict' | 'complaint' | 'user' | 'otp_verification';
  resource_id: mongoose.Types.ObjectId;
  description: string;
  ip_address?: string;
  user_agent?: string;
  changes?: Record<string, unknown>;
  performed_at: Date;
  createdAt: Date;
  updatedAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    action: {
      type: String,
      enum: ['create', 'read', 'update', 'delete', 'download', 'upload', 'login', 'logout', 'export', 'share', 'escalate'],
      required: true,
      index: true,
    },
    resource_type: {
      type: String,
      enum: ['vault', 'evidence', 'fine', 'payment', 'court_schedule', 'verdict', 'complaint', 'user', 'otp_verification'],
      required: true,
      index: true,
    },
    resource_id: {
      type: Schema.Types.ObjectId,
      required: true,
      index: true,
    },
    description: {
      type: String,
      required: true,
    },
    ip_address: {
      type: String,
      default: undefined,
    },
    user_agent: {
      type: String,
      default: undefined,
    },
    changes: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    performed_at: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

const AuditLog = mongoose.models.AuditLog || mongoose.model<IAuditLog>('AuditLog', AuditLogSchema);

export default AuditLog;
