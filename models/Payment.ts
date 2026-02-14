import mongoose, { Schema, Document } from 'mongoose';

export interface IPayment extends Document {
  fine_id: mongoose.Types.ObjectId;
  payer_id: mongoose.Types.ObjectId;
  amount: number;
  currency: string;
  payment_method: 'card' | 'bank_transfer' | 'online' | 'cash' | 'wallet';
  transaction_id?: string;
  gateway_response?: Record<string, unknown>;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'refunded' | 'cancelled';
  paid_at?: Date;
  refunded_at?: Date;
  receipt_url?: string;
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentSchema = new Schema<IPayment>(
  {
    fine_id: {
      type: Schema.Types.ObjectId,
      ref: 'Fine',
      required: true,
      index: true,
    },
    payer_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    amount: {
      type: Number,
      required: true,
    },
    currency: {
      type: String,
      default: 'LKR',
    },
    payment_method: {
      type: String,
      enum: ['card', 'bank_transfer', 'online', 'cash', 'wallet'],
      required: true,
    },
    transaction_id: {
      type: String,
      default: undefined,
      index: true,
    },
    gateway_response: {
      type: Schema.Types.Mixed,
      default: undefined,
    },
    status: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed', 'refunded', 'cancelled'],
      default: 'pending',
      index: true,
    },
    paid_at: {
      type: Date,
      default: undefined,
    },
    refunded_at: {
      type: Date,
      default: undefined,
    },
    receipt_url: {
      type: String,
      default: undefined,
    },
    notes: {
      type: String,
      default: undefined,
    },
  },
  {
    timestamps: true,
  }
);

const Payment = mongoose.models.Payment || mongoose.model<IPayment>('Payment', PaymentSchema);

export default Payment;
