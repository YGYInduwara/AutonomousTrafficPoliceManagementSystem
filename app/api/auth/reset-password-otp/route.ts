import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { verifyToken, hashPassword } from '@/lib/auth';
import { validatePassword, validateOTP } from '@/lib/validate';
import crypto from 'crypto';
import nodemailer from 'nodemailer';

// In-memory OTP store keyed by userId
const store = new Map<string, { otp: string; expiresAt: number; attempts: number }>();

const g = globalThis as any;
if (!g.__resetOtpCleanup) {
  g.__resetOtpCleanup = setInterval(() => {
    const now = Date.now();
    for (const [k, v] of store) { if (v.expiresAt < now) store.delete(k); }
  }, 5 * 60 * 1000);
}

async function sendOTPEmail(email: string, otp: string, name: string): Promise<boolean> {
  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const from = process.env.SMTP_FROM || user;

  if (!host || !user || !pass) {
    console.warn('[ResetOTP] SMTP not configured — OTP email delivery skipped.');
    return false;
  }

  try {
    const transporter = nodemailer.createTransport({
      host, port, secure: port === 465, auth: { user, pass },
    });
    await transporter.sendMail({
      from: `"ATPMS" <${from}>`,
      to: email,
      subject: 'ATPMS — Password Reset OTP',
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:8px;">
          <h2 style="color:#1e40af;margin-top:0;">Password Reset Verification</h2>
          <p>Dear <strong>${name}</strong>,</p>
          <p>Use the code below to reset your ATPMS password. It expires in <strong>5 minutes</strong>.</p>
          <div style="background:#f1f5f9;border-radius:6px;padding:16px 24px;text-align:center;margin:20px 0;">
            <span style="font-size:36px;font-weight:700;letter-spacing:8px;color:#0f172a;">${otp}</span>
          </div>
          <p style="color:#64748b;font-size:14px;">If you did not request a password reset, please ignore this email.</p>
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;"/>
          <p style="color:#94a3b8;font-size:12px;">Autonomous Traffic Police Management System (ATPMS)</p>
        </div>`,
    });
    return true;
  } catch (err) {
    console.error('[ResetOTP] Email send error:', err);
    return false;
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }
    const decoded = verifyToken(authHeader.slice(7));
    if (!decoded?.userId) {
      return NextResponse.json({ success: false, message: 'Invalid token' }, { status: 401 });
    }

    const { action, otp, newPassword } = await req.json();

    // ── SEND OTP ──────────────────────────────────────────────────────────────
    if (action === 'send') {
      const user = await User.findById(decoded.userId).select('email name').lean() as any;
      if (!user) return NextResponse.json({ success: false, message: 'User not found' }, { status: 404 });

      // Rate-limit: one OTP per 60 seconds
      const prev = store.get(decoded.userId);
      if (prev && prev.expiresAt - 4 * 60 * 1000 > Date.now()) {
        return NextResponse.json(
          { success: false, message: 'Please wait 60 seconds before requesting a new OTP' },
          { status: 429 }
        );
      }

      const otpCode = crypto.randomInt(100000, 999999).toString();
      store.set(decoded.userId, { otp: otpCode, expiresAt: Date.now() + 5 * 60 * 1000, attempts: 0 });

      const sent = await sendOTPEmail(user.email, otpCode, user.name);

      const emailHint = (user.email as string).replace(/^(.{2}).*(@.*)$/, '$1***$2');
      return NextResponse.json({
        success: true,
        message: sent
          ? `OTP sent to ${emailHint}`
          : 'OTP generated (SMTP not configured — check server logs)',
        email_hint: emailHint,
      });
    }

    // ── VERIFY & RESET ────────────────────────────────────────────────────────
    if (action === 'verify') {
      const otpErr = validateOTP(otp ?? '');
      if (otpErr) return NextResponse.json({ success: false, message: otpErr }, { status: 400 });

      const pwErr = validatePassword(newPassword ?? '');
      if (pwErr) return NextResponse.json({ success: false, message: pwErr }, { status: 400 });

      const stored = store.get(decoded.userId);
      if (!stored) {
        return NextResponse.json({ success: false, message: 'No OTP found. Please request a new one.' }, { status: 400 });
      }
      if (stored.expiresAt < Date.now()) {
        store.delete(decoded.userId);
        return NextResponse.json({ success: false, message: 'OTP has expired. Please request a new one.' }, { status: 400 });
      }
      if (stored.attempts >= 5) {
        store.delete(decoded.userId);
        return NextResponse.json({ success: false, message: 'Too many failed attempts. Please request a new OTP.' }, { status: 429 });
      }
      if (stored.otp !== (otp as string).trim()) {
        stored.attempts += 1;
        return NextResponse.json(
          { success: false, message: `Invalid OTP. ${5 - stored.attempts} attempt${5 - stored.attempts === 1 ? '' : 's'} remaining.` },
          { status: 400 }
        );
      }

      store.delete(decoded.userId);
      const hashed = await hashPassword(newPassword);
      await User.findByIdAndUpdate(decoded.userId, { $set: { password: hashed } });

      return NextResponse.json({ success: true, message: 'Password updated successfully' });
    }

    return NextResponse.json({ success: false, message: 'Invalid action. Use "send" or "verify".' }, { status: 400 });
  } catch (err) {
    console.error('[reset-password-otp] error:', err);
    return NextResponse.json({ success: false, message: 'Server error' }, { status: 500 });
  }
}
