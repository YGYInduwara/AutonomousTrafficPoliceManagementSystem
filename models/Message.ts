import mongoose, { Schema, Document } from 'mongoose';

export interface IMessage extends Document {
  vault_id: mongoose.Types.ObjectId;
  sender_id?: mongoose.Types.ObjectId;
  sender_role: 'user' | 'lawyer' | 'ai';
  content: string;
  message_type: 'text' | 'ai_generated';
  read_by: mongoose.Types.ObjectId[];
  createdAt: Date;
  updatedAt: Date;
}

const MessageSchema = new Schema<IMessage>(
  {
    vault_id: {
      type: Schema.Types.ObjectId,
      ref: 'Vault',
      required: true,
      index: true,
    },
    sender_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: false,
      default: undefined,
    },
    sender_role: {
      type: String,
      enum: ['user', 'lawyer', 'ai'],
      required: true,
    },
    content: {
      type: String,
      required: [true, 'Message content is required'],
      minlength: [1, 'Message cannot be empty'],
      maxlength: [2000, 'Message must not exceed 2000 characters'],
      trim: true,
    },
    message_type: {
      type: String,
      enum: ['text', 'ai_generated'],
      default: 'text',
    },
    read_by: [
      {
        type: Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
  },
  {
    timestamps: true,
  }
);

const Message = mongoose.models.Message || mongoose.model<IMessage>('Message', MessageSchema);

export default Message;
