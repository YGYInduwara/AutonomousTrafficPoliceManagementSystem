import mongoose, { Document, Schema } from 'mongoose';

export interface IConnection extends Document {
  fromJunction: string;
  toJunction: string;
  distance: number;
  roadType: 'highway' | 'main' | 'secondary' | 'local';
  lanes: number;
  maxSpeed: number;
  createdAt: Date;
  updatedAt: Date;
}

const ConnectionSchema: Schema = new Schema({
  fromJunction: {
    type: String,
    required: true,
    index: true
  },
  toJunction: {
    type: String,
    required: true,
    index: true
  },
  distance: {
    type: Number,
    required: true,
    min: 0
  },
  roadType: {
    type: String,
    enum: ['highway', 'main', 'secondary', 'local'],
    default: 'highway'
  },
  lanes: {
    type: Number,
    required: true,
    min: 1,
    max: 8
  },
  maxSpeed: {
    type: Number,
    required: true,
    min: 10,
    max: 120
  }
}, {
  timestamps: true,
  collection: 'connections'
});

// Compound index to ensure unique connections (prevent duplicates)
ConnectionSchema.index({ fromJunction: 1, toJunction: 1 }, { unique: true });

// Pre-save hook removed to avoid TypeScript complexity - uniqueness handled at API level

export const getConnectionModel = async () => {
  try {
    return mongoose.model<IConnection>('Connection');
  } catch {
    return mongoose.model<IConnection>('Connection', ConnectionSchema);
  }
};

export default mongoose.models.Connection || mongoose.model<IConnection>('Connection', ConnectionSchema);