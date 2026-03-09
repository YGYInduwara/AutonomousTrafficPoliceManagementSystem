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
    author_role: { type: String, required: true, maxlength: [50, 'Author role must not exceed 50 characters'] },
    author_name: { type: String, required: true, trim: true, maxlength: [100, 'Author name must not exceed 100 characters'] },
    content: { type: String, required: true, trim: true, minlength: [1, 'Comment cannot be empty'], maxlength: [2000, 'Comment must not exceed 2000 characters'] },
    edited: { type: Boolean, default: false },
  },
  { timestamps: true }
);

const Comment =
  mongoose.models.Comment || mongoose.model<IComment>('Comment', CommentSchema);

export default Comment;
