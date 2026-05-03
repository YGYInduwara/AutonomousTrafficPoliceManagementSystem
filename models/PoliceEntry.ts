import mongoose, { Schema, Document } from 'mongoose';

export interface IConversationMessage {
  speaker: string;
  text: string;
  language: string;
  timestamp: Date;
}

export interface IPoliceEntry extends Document {
  sessionId: string;
  officerName: string;
  caseNumber?: string;
  location?: string;
  conversation: IConversationMessage[];
  status: 'active' | 'completed' | 'archived';
  createdAt: Date;
  updatedAt: Date;
}

const ConversationMessageSchema = new Schema<IConversationMessage>(
  {
    speaker: { type: String, required: true },
    text: { type: String, required: true },
    language: { type: String, default: 'en' },
    timestamp: { type: Date, default: Date.now },
  },
  { _id: false }
);

const PoliceEntrySchema = new Schema<IPoliceEntry>(
  {
    sessionId: { type: String, required: true, unique: true },
    officerName: { type: String, required: true },
    caseNumber: { type: String },
    location: { type: String },
    conversation: [ConversationMessageSchema],
    status: {
      type: String,
      enum: ['active', 'completed', 'archived'],
      default: 'active',
    },
  },
  { timestamps: true }
);

export default mongoose.models.PoliceEntry ||
  mongoose.model<IPoliceEntry>('PoliceEntry', PoliceEntrySchema);
