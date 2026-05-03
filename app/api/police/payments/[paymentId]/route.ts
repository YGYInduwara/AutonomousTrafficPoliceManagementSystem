import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Payment from '@/models/Payment';
import Fine from '@/models/Fine';
import Vault from '@/models/Vault';
import AuditLog from '@/models/AuditLog';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

// ---------------------------------------------------------------------------
// PATCH /api/police/payments/[paymentId]
// Police officer approves or rejects a GovPay payment
// Body: { action: 'approve' | 'reject', rejection_reason? }
// ---------------------------------------------------------------------------
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ paymentId: string }> }
) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'police') {
      return NextResponse.json({ success: false, message: 'Only police officers can approve payments' }, { status: 403 });
    }

    const { paymentId } = await params;
    if (!mongoose.Types.ObjectId.isValid(paymentId)) {
      return NextResponse.json({ success: false, message: 'Invalid payment ID' }, { status: 400 });
    }

    const body = await request.json();
    const { action, rejection_reason } = body;

    if (!['approve', 'reject'].includes(action)) {
      return NextResponse.json({ success: false, message: 'Action must be approve or reject' }, { status: 400 });
    }

    if (action === 'reject' && !rejection_reason?.trim()) {
      return NextResponse.json({ success: false, message: 'Rejection reason is required' }, { status: 400 });
    }

    const payment = await Payment.findById(paymentId).populate('fine_id');
    if (!payment) {
      return NextResponse.json({ success: false, message: 'Payment not found' }, { status: 404 });
    }

    if (payment.approval_status !== 'pending_review') {
      return NextResponse.json(
        { success: false, message: 'This payment has already been reviewed' },
        { status: 400 }
      );
    }

    // Verify this payment belongs to one of the officer's fines
    const fine = await Fine.findById(payment.fine_id);
    if (!fine) {
      return NextResponse.json({ success: false, message: 'Fine not found' }, { status: 404 });
    }

    if (fine.officer_id.toString() !== decoded.userId) {
      return NextResponse.json({ success: false, message: 'You can only review payments for your own fines' }, { status: 403 });
    }

    if (action === 'approve') {
      payment.approval_status = 'approved';
      payment.approved_by = new mongoose.Types.ObjectId(decoded.userId);
      payment.approved_at = new Date();
      payment.status = 'completed';
      payment.paid_at = new Date();
      await payment.save();

      // Mark fine as paid
      fine.status = 'paid';
      fine.paid_at = new Date();
      fine.payment_method = 'govpay';
      await fine.save();

      // Archive vault
      const vault = await Vault.findOne({ fine_id: fine._id });
      if (vault) {
        vault.status = 'archived';
        vault.closed_at = new Date();
        await vault.save();
      }

      await new AuditLog({
        user_id: new mongoose.Types.ObjectId(decoded.userId),
        action: 'update',
        resource_type: 'payment',
        resource_id: payment._id,
        description: `GovPay payment approved by officer - Reference: ${payment.govpay_reference}`,
      }).save();

      return NextResponse.json({
        success: true,
        message: 'Payment approved successfully. Fine marked as paid.',
        approval_status: 'approved',
      });
    } else {
      payment.approval_status = 'rejected';
      payment.rejection_reason = rejection_reason.trim();
      payment.status = 'failed';
      await payment.save();

      await new AuditLog({
        user_id: new mongoose.Types.ObjectId(decoded.userId),
        action: 'update',
        resource_type: 'payment',
        resource_id: payment._id,
        description: `GovPay payment rejected by officer - Reference: ${payment.govpay_reference}, Reason: ${rejection_reason}`,
      }).save();

      return NextResponse.json({
        success: true,
        message: 'Payment rejected. Citizen will be notified to resubmit.',
        approval_status: 'rejected',
      });
    }
  } catch (error) {
    console.error('PATCH /api/police/payments/[paymentId] error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to process payment review', error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
