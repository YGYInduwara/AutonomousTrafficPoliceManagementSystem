import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Payment from '@/models/Payment';
import Vault from '@/models/Vault';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

// ---------------------------------------------------------------------------
// GET /api/payments/govpay/status?vault_id=...
// Returns the latest GovPay payment for a vault (citizen only)
// ---------------------------------------------------------------------------
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'user') {
      return NextResponse.json({ success: false, message: 'Forbidden' }, { status: 403 });
    }

    const vault_id = request.nextUrl.searchParams.get('vault_id');
    if (!vault_id) {
      return NextResponse.json({ success: false, message: 'Missing vault_id' }, { status: 400 });
    }

    const vaultQuery = mongoose.Types.ObjectId.isValid(vault_id)
      ? { $or: [{ vault_id }, { _id: vault_id }] }
      : { vault_id };

    const vault = await Vault.findOne(vaultQuery);
    if (!vault) {
      return NextResponse.json({ success: false, message: 'Vault not found' }, { status: 404 });
    }

    if (vault.citizen_id.toString() !== decoded.userId) {
      return NextResponse.json({ success: false, message: 'Permission denied' }, { status: 403 });
    }

    const payment = await Payment.findOne({
      fine_id: vault.fine_id,
      payment_method: 'govpay',
    }).sort({ createdAt: -1 });

    if (!payment) {
      return NextResponse.json({ success: false, message: 'No GovPay payment found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      payment: {
        _id: payment._id,
        govpay_reference: payment.govpay_reference,
        payment_proof_reference: payment.payment_proof_reference,
        amount: payment.amount,
        currency: payment.currency,
        status: payment.status,
        approval_status: payment.approval_status,
        rejection_reason: payment.rejection_reason,
        approved_at: payment.approved_at,
        department_bank_account: payment.department_bank_account,
        submitted_at: payment.createdAt,
      },
    });
  } catch (error) {
    console.error('GET /api/payments/govpay/status error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to fetch payment status' },
      { status: 500 }
    );
  }
}
