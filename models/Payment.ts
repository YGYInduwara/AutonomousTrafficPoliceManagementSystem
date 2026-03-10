import mongoose, { Schema, Document } from 'mongoose';

export interface IPayment extends Document {
  fine_id: mongoose.Types.ObjectId;
  payer_id: mongoose.Types.ObjectId;
  amount: number;
  currency: string;
  payment_method: 'card' | 'bank_transfer' | 'online' | 'cash' | 'wallet' | 'govpay';
  transaction_id?: string;
  gateway_response?: Record<string, unknown>;
  status: 'pending' | 'processing' | 'completed' | 'failed' | 'refunded' | 'cancelled';
  paid_at?: Date;
  refunded_at?: Date;
  receipt_url?: string;
  notes?: string;
  // GovPay fields
  govpay_reference?: string;
  payment_proof_reference?: string;
  approval_status?: 'pending_review' | 'approved' | 'rejected' | 'not_required';
  approved_by?: mongoose.Types.ObjectId;
  approved_at?: Date;
  rejection_reason?: string;
  department_bank_account?: {
    bank_name: string;
    account_number: string;
    account_holder: string;
    branch: string;
  };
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
      min: [1, 'Payment amount must be at least 1'],
      max: [10000000, 'Payment amount must not exceed 10,000,000'],
    },
    currency: {
      type: String,
      default: 'LKR',
    },
    payment_method: {
      type: String,
      enum: ['card', 'bank_transfer', 'online', 'cash', 'wallet', 'govpay'],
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
    govpay_reference: {
      type: String,
      default: undefined,
      index: true,
    },
    payment_proof_reference: {
      type: String,
      default: undefined,
    },
    approval_status: {
      type: String,
      enum: ['pending_review', 'approved', 'rejected', 'not_required'],
      default: 'not_required',
      index: true,
    },
    approved_by: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: undefined,
    },
    approved_at: {
      type: Date,
      default: undefined,
    },
    rejection_reason: {
      type: String,
      default: undefined,
    },
    department_bank_account: {
      bank_name: { type: String, default: undefined },
      account_number: { type: String, default: undefined },
      account_holder: { type: String, default: undefined },
      branch: { type: String, default: undefined },
    },
  },
  {
    timestamps: true,
  }
);

// Delete any stale cached model so schema changes (enum updates, new fields)
// are always picked up without requiring a server restart.
delete (mongoose.models as any).Payment;
const Payment = mongoose.model<IPayment>('Payment', PaymentSchema);

export default Payment;
