import mongoose, { Schema, Document } from 'mongoose';

export interface IChatMessage {
  role: 'user' | 'bot';
  content: string;
  timestamp: Date;
}

export interface IChatHistory extends Document {
  sessionId: string;
  userId?: string;
  messages: IChatMessage[];
  createdAt: Date;
}

const ChatMessageSchema = new Schema<IChatMessage>(
  {
    role: { type: String, enum: ['user', 'bot'], required: true },
    content: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const ChatHistorySchema = new Schema<IChatHistory>(
  {
    sessionId: { type: String, required: true },
    userId: { type: String },
    messages: [ChatMessageSchema],
  },
  { timestamps: true }
);

export default mongoose.models.ChatHistory ||
  mongoose.model<IChatHistory>('ChatHistory', ChatHistorySchema);
