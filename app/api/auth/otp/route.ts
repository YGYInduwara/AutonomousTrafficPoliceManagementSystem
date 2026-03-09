import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Vault from '@/models/Vault';
import Fine from '@/models/Fine';
import User from '@/models/User';
import EvidenceFile from '@/models/EvidenceFile';
import AuditLog from '@/models/AuditLog';
import { generateToken, hashPassword } from '@/lib/auth';
import mongoose from 'mongoose';
import crypto from 'crypto';
import nodemailer from 'nodemailer';

// ---------------------------------------------------------------------------
// In-memory OTP store
// Key: "NIC:VAULT_ID"  Value: { otp, expiresAt, attempts, phone, email }
// ---------------------------------------------------------------------------
const otpStore = new Map<
  string,
  { otp: string; expiresAt: number; attempts: number; phone: string; email: string }
>();

// Prevent duplicate cleanup intervals during Next.js hot-reload
const g = globalThis as any;
if (!g.__otpCleanup) {
  g.__otpCleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, val] of otpStore) {
      if (val.expiresAt < now) otpStore.delete(key);
    }
  }, 5 * 60 * 1000);
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function generateOTP(): string {
  return crypto.randomInt(100000, 999999).toString();
}

function maskPhone(phone: string): string {
  const clean = phone.replace(/\D/g, '');
  if (clean.length <= 4) return '****';
  return '*'.repeat(clean.length - 4) + clean.slice(-4);
}

async function sendOTPviaSMS(
  phone: string,
  otp: string,
  vaultId: string
): Promise<boolean> {
  const apiToken = process.env.SEND_LK_API_TOKEN;
  const senderId = process.env.SEND_LK_SENDER_ID;

  if (!apiToken || !senderId) {
    console.warn('[OTP] SMS credentials not configured — OTP for testing:', otp);
    return false;
  }

  let recipient = phone.replace(/[\s\-+]/g, '');
  if (recipient.startsWith('0')) recipient = '94' + recipient.substring(1);
  else if (!recipient.startsWith('94')) recipient = '94' + recipient;

  const message =
    `Your ATPMS verification code is: ${otp}\n\n` +
    `This code expires in 5 minutes.\n` +
    `Do not share this code with anyone.\n\n` +
    `Vault: ${vaultId}`;

  try {
    const res = await fetch('https://sms.send.lk/api/v3/sms/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        Accept: 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ recipient, sender_id: senderId, message }),
    });
    const data = await res.json();
    return data.status === 'success';
  } catch (err) {
    console.error('[OTP] SMS send error:', err);
    return false;
  }
}

async function sendOTPviaEmail(
  email: string,
  otp: string,
  vaultId: string,
  driverName: string
): Promise<boolean> {
  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || user;

  if (!host || !user || !pass) {
    console.warn('[OTP] Email credentials not configured — skipping email delivery');
    return false;
  }

  try {
    const transporter = nodemailer.createTransport({ host, port, secure: port === 465, auth: { user, pass } });
    await transporter.sendMail({
      from: `"ATPMS" <${from}>`,
      to: email,
      subject: 'Your ATPMS Verification Code',
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:8px;">
          <h2 style="color:#1e40af;margin-top:0;">ATPMS Vault Verification</h2>
          <p>Dear <strong>${driverName}</strong>,</p>
          <p>Your one-time verification code for vault <strong>${vaultId}</strong> is:</p>
          <div style="background:#f1f5f9;border-radius:6px;padding:16px 24px;text-align:center;margin:20px 0;">
            <span style="font-size:36px;font-weight:700;letter-spacing:8px;color:#0f172a;">${otp}</span>
          </div>
          <p style="color:#64748b;font-size:14px;">This code expires in <strong>5 minutes</strong>. Do not share it with anyone.</p>
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;"/>
          <p style="color:#94a3b8;font-size:12px;">Autonomous Traffic Police Management System (ATPMS)</p>
        </div>`,
    });
    return true;
  } catch (err) {
    console.error('[OTP] Email send error:', err);
    return false;
  }
}

// ---------------------------------------------------------------------------
// POST /api/auth/otp
// Actions: "generate" | "verify"
// ---------------------------------------------------------------------------
export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const body = await request.json();
    const { action } = body;

    // ───────────────────── GENERATE ─────────────────────
    if (action === 'generate') {
      const { nic, vaultId } = body;

      if (!nic || !vaultId) {
        return NextResponse.json(
          { success: false, message: 'NIC and vault ID are required' },
          { status: 400 }
        );
      }

      // Find vault
      const vaultQuery = mongoose.Types.ObjectId.isValid(vaultId)
        ? { $or: [{ vault_id: vaultId }, { _id: vaultId }] }
        : { vault_id: vaultId };
      const vault = await Vault.findOne(vaultQuery);

      if (!vault) {
        return NextResponse.json(
          { success: false, message: 'Vault not found' },
          { status: 404 }
        );
      }

      // Get associated fine
      const fine = await Fine.findById(vault.fine_id);
      if (!fine) {
        return NextResponse.json(
          { success: false, message: 'Associated fine record not found' },
          { status: 404 }
        );
      }

      // Verify NIC matches
      if (fine.nic.toUpperCase() !== nic.trim().toUpperCase()) {
        return NextResponse.json(
          { success: false, message: 'NIC does not match the fine record' },
          { status: 403 }
        );
      }

      // Rate-limit: 60 seconds between requests for the same NIC + vault
      const key = `${nic.trim().toUpperCase()}:${vault.vault_id}`;
      const prev = otpStore.get(key);
      if (prev && prev.expiresAt - 4 * 60 * 1000 > Date.now()) {
        return NextResponse.json(
          { success: false, message: 'Please wait 60 seconds before requesting a new OTP' },
          { status: 429 }
        );
      }

      // Resolve email: prefer linked citizen account, fallback to auto-generated pattern
      const linkedCitizen = vault.citizen_id
        ? await User.findById(vault.citizen_id).select('email').lean()
        : null;
      const citizenEmail: string =
        (linkedCitizen as any)?.email ||
        `${fine.nic.toLowerCase().replace(/[^a-z0-9]/g, '')}@temp.atpms.lk`;

      // Generate & store
      const otp = generateOTP();
      otpStore.set(key, {
        otp,
        expiresAt: Date.now() + 5 * 60 * 1000,
        attempts: 0,
        phone: fine.phone,
        email: citizenEmail,
      });

      const [smsSent, emailSent] = await Promise.all([
        sendOTPviaSMS(fine.phone, otp, vault.vault_id),
        sendOTPviaEmail(citizenEmail, otp, vault.vault_id, fine.driver_name),
      ]);

      // Log OTP generation
      try {
        await new AuditLog({
          user_id: vault.citizen_id,
          action: 'create',
          resource_type: 'otp_verification',
          resource_id: vault._id,
          description: `OTP generated for vault ${vault.vault_id} - SMS ${smsSent ? 'sent' : 'pending'}, Email ${emailSent ? 'sent' : 'pending'}`,
        }).save();
      } catch (err) {
        console.error('[OTP] Audit log error:', err);
      }

      const deliveryMsg =
        smsSent && emailSent
          ? 'OTP sent to your registered phone number and email address'
          : smsSent
          ? 'OTP sent to your registered phone number'
          : emailSent
          ? 'OTP sent to your registered email address'
          : 'OTP generated (delivery pending)';

      return NextResponse.json({
        success: true,
        message: deliveryMsg,
        phone_hint: maskPhone(fine.phone),
        driver_name: fine.driver_name,
        vault_status: vault.status,
        citizen_decision: vault.citizen_decision,
        expires_in: 300,
      });
    }

    // ───────────────────── VERIFY ─────────────────────
    if (action === 'verify') {
      const { nic, vaultId, otp } = body;

      if (!nic || !vaultId || !otp) {
        return NextResponse.json(
          { success: false, message: 'NIC, vault ID, and OTP are required' },
          { status: 400 }
        );
      }

      const key = `${nic.trim().toUpperCase()}:${vaultId}`;
      const stored = otpStore.get(key);

      if (!stored) {
        return NextResponse.json(
          { success: false, message: 'No OTP found. Please request a new one.' },
          { status: 400 }
        );
      }

      if (stored.expiresAt < Date.now()) {
        otpStore.delete(key);
        return NextResponse.json(
          { success: false, message: 'OTP has expired. Please request a new one.' },
          { status: 400 }
        );
      }

      if (stored.attempts >= 5) {
        otpStore.delete(key);
        return NextResponse.json(
          { success: false, message: 'Too many failed attempts. Please request a new OTP.' },
          { status: 429 }
        );
      }

      if (stored.otp !== otp.trim()) {
        stored.attempts += 1;

        // Log failed OTP attempt
        try {
          const vaultQuery = mongoose.Types.ObjectId.isValid(vaultId)
            ? { $or: [{ vault_id: vaultId }, { _id: vaultId }] }
            : { vault_id: vaultId };
          const vault = await Vault.findOne(vaultQuery);
          if (vault) {
            await new AuditLog({
              user_id: vault.citizen_id,
              action: 'update',
              resource_type: 'otp_verification',
              resource_id: vault._id,
              description: `OTP verification failed - ${stored.attempts} attempts made`,
            }).save();
          }
        } catch (err) {
          console.error('[OTP] Audit log error:', err);
        }

        return NextResponse.json(
          {
            success: false,
            message: `Invalid OTP. ${5 - stored.attempts} attempts remaining.`,
          },
          { status: 400 }
        );
      }

      // ── OTP verified ──
      otpStore.delete(key);

      // Load vault with populated references
      const vaultQuery = mongoose.Types.ObjectId.isValid(vaultId)
        ? { $or: [{ vault_id: vaultId }, { _id: vaultId }] }
        : { vault_id: vaultId };

      const vault = await Vault.findOne(vaultQuery)
        .populate('officer_id', 'name officerId department')
        .populate('fine_id');

      if (!vault) {
        return NextResponse.json(
          { success: false, message: 'Vault not found' },
          { status: 404 }
        );
      }

      // Fetch evidence files
      const evidenceFiles = await EvidenceFile.find({ vault_id: vault._id })
        .populate('uploaded_by', 'name role')
        .sort({ uploaded_at: -1 })
        .lean();

      // Find or auto-create citizen account
      const nicUpper = nic.trim().toUpperCase();
      let citizen = await User.findOne({ nic: nicUpper });
      let autoCreated = false;

      if (!citizen) {
        const fine = vault.fine_id as any; // populated Fine doc
        const tempPwd = await hashPassword(
          crypto.randomBytes(16).toString('hex')
        );

        citizen = new User({
          name: fine?.driver_name || 'Citizen',
          email: `${nicUpper.toLowerCase().replace(/[^a-z0-9]/g, '')}@temp.atpms.lk`,
          password: tempPwd,
          phone: fine?.phone || stored.phone,
          nic: nicUpper,
          role: 'user',
          isVerified: true,
        });
        await citizen.save();
        autoCreated = true;

        // Link vault to the new citizen
        vault.citizen_id = citizen._id as mongoose.Types.ObjectId;
        if (
          !vault.allowed_users.some(
            (u: any) => u.toString() === citizen!._id.toString()
          )
        ) {
          vault.allowed_users.push(citizen._id as mongoose.Types.ObjectId);
        }
        await vault.save();

        // Log auto-created account
        try {
          await new AuditLog({
            user_id: citizen._id,
            action: 'create',
            resource_type: 'user',
            resource_id: citizen._id,
            description: `Citizen account auto-created via OTP verification for vault ${vault.vault_id}`,
          }).save();
        } catch (err) {
          console.error('[OTP] Audit log error:', err);
        }
      }

      // Log successful OTP verification
      try {
        await new AuditLog({
          user_id: citizen._id,
          action: 'update',
          resource_type: 'otp_verification',
          resource_id: vault._id,
          description: `OTP verification successful for vault ${vault.vault_id}${autoCreated ? ' (account auto-created)' : ''}`,
        }).save();
      } catch (err) {
        console.error('[OTP] Audit log error:', err);
      }

      // Generate JWT for the citizen
      const token = generateToken(citizen._id.toString(), 'user');

      return NextResponse.json({
        success: true,
        message: 'OTP verified successfully',
        token,
        auto_created: autoCreated,
        vault,
        evidence_files: evidenceFiles,
      });
    }

    // ───────────────────── UNKNOWN ACTION ─────────────────────
    return NextResponse.json(
      { success: false, message: 'Invalid action. Use "generate" or "verify".' },
      { status: 400 }
    );
  } catch (error) {
    console.error('POST /api/auth/otp error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'An error occurred',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
