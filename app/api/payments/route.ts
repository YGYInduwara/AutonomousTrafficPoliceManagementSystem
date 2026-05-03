import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Payment from '@/models/Payment';
import Vault from '@/models/Vault';
import Fine from '@/models/Fine';
import AuditLog from '@/models/AuditLog';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';
import crypto from 'crypto';

// Ensure Mongoose model is registered for populate (prevents tree-shaking)
void User;

// ---------------------------------------------------------------------------
// Mock Payment Processor
// Simulates a real payment gateway (Stripe, PayPal, etc.)
// ---------------------------------------------------------------------------

interface MockPaymentRequest {
  amount: number;
  currency: string;
  description: string;
  transaction_id: string;
}

interface MockPaymentResponse {
  status: 'success' | 'failed' | 'pending';
  transaction_id: string;
  confirmation_code?: string;
  message: string;
  timestamp: Date;
}

function processMockPayment(req: MockPaymentRequest): MockPaymentResponse {
  // Simulate payment processing with 95% success rate
  // In production, this would call real gateway API
  const isSuccessful = Math.random() < 0.95;

  if (isSuccessful) {
    return {
      status: 'success',
      transaction_id: req.transaction_id,
      confirmation_code: `CONF-${crypto.randomBytes(8).toString('hex').toUpperCase()}`,
      message: 'Payment processed successfully',
      timestamp: new Date(),
    };
  } else {
    return {
      status: 'failed',
      transaction_id: req.transaction_id,
      message: 'Payment declined. Please try another payment method.',
      timestamp: new Date(),
    };
  }
}

// ---------------------------------------------------------------------------
// POST /api/payments
// Initiate payment for a fine
// Body: { vault_id, fine_id, amount, payment_method }
// ---------------------------------------------------------------------------
export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'user') {
      return NextResponse.json(
        { success: false, message: 'Only citizens can make payments' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const vault_id       = typeof body.vault_id === 'string' ? body.vault_id.trim() : '';
    const fine_id        = typeof body.fine_id  === 'string' ? body.fine_id.trim()  : '';
    const amount         = Number(body.amount);
    const payment_method = typeof body.payment_method === 'string' ? body.payment_method.trim() : '';

    // Validation
    if (!vault_id || !fine_id || !payment_method) {
      return NextResponse.json(
        { success: false, message: 'vault_id, fine_id, and payment_method are required.' },
        { status: 400 }
      );
    }
    if (isNaN(amount) || amount <= 0) {
      return NextResponse.json(
        { success: false, message: 'Amount must be a positive number.' },
        { status: 400 }
      );
    }
    if (amount > 10_000_000) {
      return NextResponse.json(
        { success: false, message: 'Amount exceeds maximum allowed value.' },
        { status: 400 }
      );
    }

    const VALID_PAYMENT_METHODS = ['card', 'bank_transfer', 'online', 'cash', 'wallet'];
    if (!VALID_PAYMENT_METHODS.includes(payment_method)) {
      return NextResponse.json(
        { success: false, message: `Invalid payment method. Allowed: ${VALID_PAYMENT_METHODS.join(', ')}` },
        { status: 400 }
      );
    }

    // Fetch vault and fine
    const vaultQuery = mongoose.Types.ObjectId.isValid(vault_id)
      ? { $or: [{ vault_id }, { _id: vault_id }] }
      : { vault_id };

    const vault = await Vault.findOne(vaultQuery).populate('fine_id');
    if (!vault) {
      return NextResponse.json(
        { success: false, message: 'Vault not found' },
        { status: 404 }
      );
    }

    // Verify citizen owns this vault
    if (vault.citizen_id.toString() !== decoded.userId) {
      return NextResponse.json(
        { success: false, message: 'Permission denied' },
        { status: 403 }
      );
    }

    // Verify vault status (must be closed or accepted, not escalated)
    if (vault.citizen_decision !== 'accept') {
      return NextResponse.json(
        { success: false, message: 'Payment only allowed after accepting the fine' },
        { status: 400 }
      );
    }

    const fine = await Fine.findById(vault.fine_id);
    if (!fine) {
      return NextResponse.json(
        { success: false, message: 'Fine not found' },
        { status: 404 }
      );
    }

    // Verify amount matches fine amount
    if (amount !== fine.fine_amount) {
      return NextResponse.json(
        {
          success: false,
          message: `Amount mismatch. Expected: LKR ${fine.fine_amount}, received: LKR ${amount}`,
        },
        { status: 400 }
      );
    }

    // Generate transaction ID
    const transaction_id = `TXN-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    // Create payment record (status: pending)
    const payment = new Payment({
      fine_id: vault.fine_id,
      payer_id: new mongoose.Types.ObjectId(decoded.userId),
      amount,
      currency: 'LKR',
      payment_method,
      transaction_id,
      status: 'processing',
      gateway_response: {
        initiated_at: new Date(),
        payment_method,
      },
    });

    await payment.save();

    // Log payment initiation
    await new AuditLog({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      action: 'create',
      resource_type: 'payment',
      resource_id: payment._id,
      description: `Payment initiated for fine - Amount: LKR ${amount}, Method: ${payment_method}`,
    }).save();

    // Process payment through mock gateway
    const paymentResult = processMockPayment({
      amount,
      currency: 'LKR',
      description: `Fine payment for ${fine.violation_name} - Vehicle: ${fine.vehicle_number}`,
      transaction_id,
    });

    // Update payment record based on result
    if (paymentResult.status === 'success') {
      payment.status = 'completed';
      payment.paid_at = new Date();
      payment.gateway_response = {
        ...payment.gateway_response,
        ...paymentResult,
      };
      await payment.save();

      // Update fine status to paid
      fine.status = 'paid';
      fine.paid_at = new Date();
      fine.payment_method = payment_method;
      await fine.save();

      // Archive vault
      vault.status = 'archived';
      vault.closed_at = new Date();
      await vault.save();

      // Log successful payment
      await new AuditLog({
        user_id: new mongoose.Types.ObjectId(decoded.userId),
        action: 'update',
        resource_type: 'payment',
        resource_id: payment._id,
        description: `Payment completed successfully - Transaction: ${transaction_id}, Confirmation: ${paymentResult.confirmation_code}`,
      }).save();

      // Log vault archival
      await new AuditLog({
        user_id: new mongoose.Types.ObjectId(decoded.userId),
        action: 'update',
        resource_type: 'vault',
        resource_id: vault._id,
        description: `Vault archived after successful payment - Status: paid`,
      }).save();

      return NextResponse.json(
        {
          success: true,
          message: 'Payment completed successfully',
          payment: {
            transaction_id: payment.transaction_id,
            status: payment.status,
            amount: payment.amount,
            paid_at: payment.paid_at,
            confirmation_code: paymentResult.confirmation_code,
            receipt_url: `/citizen/vault/${vault.vault_id}/receipt`,
          },
        },
        { status: 200 }
      );
    } else {
      // Payment failed
      payment.status = 'failed';
      payment.gateway_response = {
        ...payment.gateway_response,
        ...paymentResult,
      };
      await payment.save();

      // Log failed payment
      await new AuditLog({
        user_id: new mongoose.Types.ObjectId(decoded.userId),
        action: 'update',
        resource_type: 'payment',
        resource_id: payment._id,
        description: `Payment failed - Transaction: ${transaction_id}, Reason: ${paymentResult.message}`,
      }).save();

      return NextResponse.json(
        {
          success: false,
          message: paymentResult.message,
          transaction_id: payment.transaction_id,
        },
        { status: 400 }
      );
    }
  } catch (error) {
    console.error('POST /api/payments error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to process payment',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// ---------------------------------------------------------------------------
// GET /api/payments?transaction_id=TXN-...
// Retrieve payment status
// ---------------------------------------------------------------------------
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'user') {
      return NextResponse.json(
        { success: false, message: 'Only citizens can retrieve payments' },
        { status: 403 }
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const transaction_id = searchParams.get('transaction_id');

    if (!transaction_id) {
      return NextResponse.json(
        { success: false, message: 'Missing transaction_id parameter' },
        { status: 400 }
      );
    }

    const payment = await Payment.findOne({ transaction_id })
      .populate('fine_id', 'violation_name vehicle_number fine_amount')
      .populate('payer_id', 'name nic email');

    if (!payment) {
      return NextResponse.json(
        { success: false, message: 'Payment not found' },
        { status: 404 }
      );
    }

    // Verify ownership
    if (payment.payer_id._id.toString() !== decoded.userId) {
      return NextResponse.json(
        { success: false, message: 'Permission denied' },
        { status: 403 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        payment: {
          transaction_id: payment.transaction_id,
          status: payment.status,
          amount: payment.amount,
          currency: payment.currency,
          payment_method: payment.payment_method,
          paid_at: payment.paid_at,
          created_at: payment.createdAt,
          fine: payment.fine_id,
          gateway_response: payment.gateway_response,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/payments error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to retrieve payment',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
