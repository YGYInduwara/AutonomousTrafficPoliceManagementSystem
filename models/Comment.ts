import mongoose, { Schema, Document } from 'mongoose';

export interface IComment extends Document {
  vault_id: mongoose.Types.ObjectId;
  doc_id?: mongoose.Types.ObjectId;  // optional — comment on a specific document
  author_id: mongoose.Types.ObjectId;
  author_role: string;
  author_name: string;
  content: string;
  edited: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CommentSchema = new Schema<IComment>(
  {
    vault_id: {
      type: Schema.Types.ObjectId,
      ref: 'Vault',
      required: true,
      index: true,
    },
    doc_id: {
      type: Schema.Types.ObjectId,
      ref: 'LegalDocument',
      default: undefined,
    },
    author_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    author_role: { type: String, required: true },
    author_name: { type: String, required: true },
    content: { type: String, required: true, trim: true },
    edited: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const Comment =
  mongoose.models.Comment || mongoose.model<IComment>('Comment', CommentSchema);

export default Comment;
