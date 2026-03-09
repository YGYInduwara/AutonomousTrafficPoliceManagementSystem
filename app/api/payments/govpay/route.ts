import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Payment from '@/models/Payment';
import Vault from '@/models/Vault';
import Fine from '@/models/Fine';
import User from '@/models/User';
import AuditLog from '@/models/AuditLog';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';
import crypto from 'crypto';

void User;

// Default department bank accounts (fallback when officer has no bank_account set)
const DEPARTMENT_BANK_ACCOUNTS: Record<string, { bank_name: string; account_number: string; account_holder: string; branch: string }> = {
  'Colombo': {
    bank_name: 'Bank of Ceylon',
    account_number: '8001234567',
    account_holder: 'Traffic Police - Colombo Division',
    branch: 'Colombo Fort',
  },
  'Kandy': {
    bank_name: "People's Bank",
    account_number: '8007654321',
    account_holder: 'Traffic Police - Kandy Division',
    branch: 'Kandy City',
  },
  'Galle': {
    bank_name: 'Sampath Bank',
    account_number: '8009876543',
    account_holder: 'Traffic Police - Galle Division',
    branch: 'Galle Fort',
  },
  'default': {
    bank_name: 'Bank of Ceylon',
    account_number: '8000000001',
    account_holder: 'Traffic Police - Sri Lanka',
    branch: 'Headquarters, Colombo 01',
  },
};

function getDepartmentBankAccount(branch?: string, department?: string) {
  // Prefer officer's assigned branch/station, fall back to department, then default
  const lookup = branch || department;
  if (!lookup) return DEPARTMENT_BANK_ACCOUNTS['default'];
  const match = Object.keys(DEPARTMENT_BANK_ACCOUNTS).find(k =>
    lookup.toLowerCase().includes(k.toLowerCase())
  );
  return DEPARTMENT_BANK_ACCOUNTS[match || 'default'];
}

// ---------------------------------------------------------------------------
// POST /api/payments/govpay
// Citizen initiates GovPay payment — returns bank account + govpay reference
// Body: { vault_id, fine_id }
// ---------------------------------------------------------------------------
export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'user') {
      return NextResponse.json({ success: false, message: 'Only citizens can initiate payments' }, { status: 403 });
    }

    const body = await request.json();
    const { vault_id, fine_id } = body;

    if (!vault_id || !fine_id) {
      return NextResponse.json({ success: false, message: 'Missing vault_id or fine_id' }, { status: 400 });
    }

    // Fetch vault
    const vaultQuery = mongoose.Types.ObjectId.isValid(vault_id)
      ? { $or: [{ vault_id }, { _id: vault_id }] }
      : { vault_id };

    const vault = await Vault.findOne(vaultQuery);
    if (!vault) {
      return NextResponse.json({ success: false, message: 'Vault not found' }, { status: 404 });
    }

    // Verify citizen owns this vault
    if (vault.citizen_id.toString() !== decoded.userId) {
      return NextResponse.json({ success: false, message: 'Permission denied' }, { status: 403 });
    }

    // Citizen must have accepted the fine
    if (vault.citizen_decision !== 'accept') {
      return NextResponse.json(
        { success: false, message: 'You must accept the fine before making a payment' },
        { status: 400 }
      );
    }

    // Fetch fine
    const fine = await Fine.findById(vault.fine_id);
    if (!fine) {
      return NextResponse.json({ success: false, message: 'Fine not found' }, { status: 404 });
    }

    // Check not already paid
    if (fine.status === 'paid') {
      return NextResponse.json({ success: false, message: 'This fine has already been paid' }, { status: 400 });
    }

    // Check for existing pending_review payment for this fine
    const existingPayment = await Payment.findOne({
      fine_id: vault.fine_id,
      approval_status: 'pending_review',
    });
    if (existingPayment) {
      return NextResponse.json({
        success: true,
        message: 'A payment is already pending officer approval',
        already_submitted: true,
        payment: {
          govpay_reference: existingPayment.govpay_reference,
          status: existingPayment.status,
          approval_status: existingPayment.approval_status,
          amount: existingPayment.amount,
          submitted_at: existingPayment.createdAt,
        },
      });
    }

    // Fetch officer's bank account details
    // Priority: officer's own bank_account → branch-mapped default → department-mapped default → system default
    const officer = await User.findById(vault.officer_id);
    const bankAccount = officer?.bank_account?.account_number
      ? officer.bank_account
      : getDepartmentBankAccount(officer?.branch, officer?.department);

    // Generate GovPay reference
    const govpay_reference = `GOVPAY-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    // Create payment record (pending_review)
    const payment = new Payment({
      fine_id: vault.fine_id,
      payer_id: new mongoose.Types.ObjectId(decoded.userId),
      amount: fine.fine_amount,
      currency: 'LKR',
      payment_method: 'govpay',
      govpay_reference,
      status: 'processing',
      approval_status: 'pending_review',
      department_bank_account: bankAccount,
      gateway_response: {
        initiated_at: new Date(),
        vault_id: vault.vault_id,
      },
    });

    await payment.save();

    await new AuditLog({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      action: 'create',
      resource_type: 'payment',
      resource_id: payment._id,
      description: `GovPay payment initiated - Reference: ${govpay_reference}, Amount: LKR ${fine.fine_amount}`,
    }).save();

    return NextResponse.json({
      success: true,
      message: 'Payment initiated. Please transfer the amount to the bank account below.',
      payment_id: payment._id,
      govpay_reference,
      bank_account: bankAccount,
      fine: {
        amount: fine.fine_amount,
        violation_name: fine.violation_name,
        vehicle_number: fine.vehicle_number,
        driver_name: fine.driver_name,
      },
    });
  } catch (error) {
    console.error('POST /api/payments/govpay error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to initiate payment', error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

// ---------------------------------------------------------------------------
// PATCH /api/payments/govpay
// Citizen submits their bank transfer proof reference
// Body: { payment_id, payment_proof_reference }
// ---------------------------------------------------------------------------
export async function PATCH(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'user') {
      return NextResponse.json({ success: false, message: 'Only citizens can submit payment proof' }, { status: 403 });
    }

    const body = await request.json();
    const { payment_id, payment_proof_reference } = body;

    if (!payment_id || !payment_proof_reference?.trim()) {
      return NextResponse.json(
        { success: false, message: 'Missing payment_id or payment_proof_reference' },
        { status: 400 }
      );
    }

    const payment = await Payment.findById(payment_id);
    if (!payment) {
      return NextResponse.json({ success: false, message: 'Payment not found' }, { status: 404 });
    }

    if (payment.payer_id.toString() !== decoded.userId) {
      return NextResponse.json({ success: false, message: 'Permission denied' }, { status: 403 });
    }

    if (payment.approval_status !== 'pending_review') {
      return NextResponse.json(
        { success: false, message: 'This payment cannot be updated in its current state' },
        { status: 400 }
      );
    }

    payment.payment_proof_reference = payment_proof_reference.trim();
    await payment.save();

    await new AuditLog({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      action: 'update',
      resource_type: 'payment',
      resource_id: payment._id,
      description: `GovPay proof submitted - Reference: ${payment_proof_reference}, GovPay: ${payment.govpay_reference}`,
    }).save();

    return NextResponse.json({
      success: true,
      message: 'Payment proof submitted. Awaiting officer approval.',
      govpay_reference: payment.govpay_reference,
      payment_proof_reference: payment.payment_proof_reference,
    });
  } catch (error) {
    console.error('PATCH /api/payments/govpay error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to submit payment proof', error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}
