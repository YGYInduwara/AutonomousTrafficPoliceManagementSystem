import mongoose, { Schema, Document } from 'mongoose';

export interface IAnalysis {
  classification?: string;
  confidence?: number;
  insights?: string;
  recommendations?: string;
  word_count?: number;
  char_count?: number;
  analyzed_at?: Date;
}

export interface ILegalDocument extends Document {
  vault_id: mongoose.Types.ObjectId;
  uploaded_by: mongoose.Types.ObjectId;
  uploader_role: string;
  title: string;
  original_name?: string;
  content: string;
  doc_type: 'uploaded' | 'generated';
  template_type?: string;
  analysis?: IAnalysis;
  createdAt: Date;
  updatedAt: Date;
}

const AnalysisSchema = new Schema<IAnalysis>(
  {
    classification: { type: String, default: undefined },
    confidence: { type: Number, default: undefined },
    insights: { type: String, default: undefined },
    recommendations: { type: String, default: undefined },
    word_count: { type: Number, default: undefined },
    char_count: { type: Number, default: undefined },
    analyzed_at: { type: Date, default: undefined },
  },
  { _id: false }
);

const LegalDocumentSchema = new Schema<ILegalDocument>(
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
    uploader_role: { type: String, required: true },
    title: { type: String, required: true, trim: true },
    original_name: { type: String, default: undefined },
    content: { type: String, required: true },
    doc_type: {
      type: String,
      enum: ['uploaded', 'generated'],
      default: 'uploaded',
      index: true,
    },
    template_type: { type: String, default: undefined },
    analysis: { type: AnalysisSchema, default: undefined },
  },
  { timestamps: true }
);

const LegalDocument =
  mongoose.models.LegalDocument ||
  mongoose.model<ILegalDocument>('LegalDocument', LegalDocumentSchema);

export default LegalDocument;
