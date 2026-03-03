import mongoose, { Schema, Document } from 'mongoose';

export interface IEvidenceFile extends Document {
  vault_id: mongoose.Types.ObjectId;
  uploaded_by: mongoose.Types.ObjectId;
  file_name: string;
  original_name: string;
  file_type: 'image' | 'video' | 'document' | 'audio' | 'other';
  mime_type: string;
  file_size: number;
  file_url: string;
  thumbnail_url?: string;
  hash?: string;
  description?: string;
  metadata?: Record<string, unknown>;
  is_tampered: boolean;
  uploaded_at: Date;
  createdAt: Date;
  updatedAt: Date;
}

const EvidenceFileSchema = new Schema<IEvidenceFile>(
  {
    vault_id: {
      type: Schema.Types.ObjectId,
      ref: 'Vault',
      required: true,
      index: true,
    },
    uploaded_by: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    file_name: {
      type: String,
      required: true,
    },
    original_name: {
      type: String,
      required: true,
    },
    file_type: {
      type: String,
      enum: ['image', 'video', 'document', 'audio', 'other'],
      required: true,
      index: true,
    },
    mime_type: {
      type: String,
      required: true,
    },
    file_size: {
      type: Number,
      required: true,
    },
    file_url: {
      type: String,
      required: true,
    },
    thumbnail_url: {
      type: String,
      default: undefined,
    },
    hash: {
      type: String,
      default: undefined,
    },
    description: {
      type: String,
      default: undefined,
    },
    metadata: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    is_tampered: {
      type: Boolean,
      default: false,
    },
    uploaded_at: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

const EvidenceFile = mongoose.models.EvidenceFile || mongoose.model<IEvidenceFile>('EvidenceFile', EvidenceFileSchema);

export default EvidenceFile;
