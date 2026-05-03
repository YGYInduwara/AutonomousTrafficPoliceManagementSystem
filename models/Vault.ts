import mongoose, { Schema, Document } from 'mongoose';

export interface IVault extends Document {
  vault_id: string;
  fine_id: mongoose.Types.ObjectId;
  citizen_id: mongoose.Types.ObjectId;
  officer_id: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  status: 'open' | 'under_review' | 'escalated_to_court' | 'closed' | 'archived';
  citizen_decision: 'pending' | 'accept' | 'dispute';
  access_level: 'public' | 'restricted' | 'confidential';
  allowed_users: mongoose.Types.ObjectId[];
  tags?: string[];
  opened_at: Date;
  closed_at?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const VaultSchema = new Schema<IVault>(
  {
    vault_id: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    fine_id: {
      type: Schema.Types.ObjectId,
      ref: 'Fine',
      required: true,
      index: true,
    },
    citizen_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    officer_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: undefined,
    },
    status: {
      type: String,
      enum: ['open', 'under_review', 'escalated_to_court', 'closed', 'archived'],
      default: 'open',
      index: true,
    },
    citizen_decision: {
      type: String,
      enum: ['pending', 'accept', 'dispute'],
      default: 'pending',
      index: true,
    },
    access_level: {
      type: String,
      enum: ['public', 'restricted', 'confidential'],
      default: 'restricted',
    },
    allowed_users: [
      {
        type: Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    tags: [
      {
        type: String,
      },
    ],
    opened_at: {
      type: Date,
      default: Date.now,
    },
    closed_at: {
      type: Date,
      default: undefined,
    },
  },
  {
    timestamps: true,
  }
);

const Vault = mongoose.models.Vault || mongoose.model<IVault>('Vault', VaultSchema);

export default Vault;
