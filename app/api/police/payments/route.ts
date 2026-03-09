import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Payment from '@/models/Payment';
import Fine from '@/models/Fine';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

void Fine;
void User;

// ---------------------------------------------------------------------------
// GET /api/police/payments
// Police officer retrieves GovPay payments pending their approval
// Query: ?status=pending_review|approved|rejected (default: pending_review)
// ---------------------------------------------------------------------------
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'police') {
      return NextResponse.json({ success: false, message: 'Only police officers can access this' }, { status: 403 });
    }

    const searchParams = request.nextUrl.searchParams;
    const statusFilter = searchParams.get('status') || 'pending_review';

    // Find all fines issued by this officer
    const officerFines = await Fine.find({ officer_id: new mongoose.Types.ObjectId(decoded.userId) }).select('_id');
    const fineIds = officerFines.map(f => f._id);

    const filter: Record<string, unknown> = {
      fine_id: { $in: fineIds },
      payment_method: 'govpay',
    };

    if (statusFilter === 'all') {
      filter.approval_status = { $in: ['pending_review', 'approved', 'rejected'] };
    } else {
      filter.approval_status = statusFilter;
    }

    const payments = await Payment.find(filter)
      .populate('fine_id', 'violation_name vehicle_number fine_amount driver_name nic')
      .populate('payer_id', 'name email nic phone')
      .sort({ createdAt: -1 });

    return NextResponse.json({
      success: true,
      payments: payments.map(p => ({
        _id: p._id,
        govpay_reference: p.govpay_reference,
        payment_proof_reference: p.payment_proof_reference,
        amount: p.amount,
        currency: p.currency,
        approval_status: p.approval_status,
        status: p.status,
        department_bank_account: p.department_bank_account,
        approved_at: p.approved_at,
        rejection_reason: p.rejection_reason,
        submitted_at: p.createdAt,
        fine: p.fine_id,
        payer: p.payer_id,
      })),
    });
  } catch (error) {
    console.error('GET /api/police/payments error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to fetch payments', error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
