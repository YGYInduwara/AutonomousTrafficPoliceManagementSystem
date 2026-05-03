import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { hashPassword } from '@/lib/auth';
import crypto from 'crypto';
import nodemailer from 'nodemailer';

// In-memory store keyed by email (lowercased)
const store = new Map<string, { otp: string; expiresAt: number; attempts: number; userId: string }>();

const g = globalThis as any;
if (!g.__forgotPwCleanup) {
  g.__forgotPwCleanup = setInterval(() => {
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
    console.warn('[ForgotPW] SMTP not configured — OTP email delivery skipped.');
    return false;
  }

  try {
    const transporter = nodemailer.createTransport({
      host, port, secure: port === 465, auth: { user, pass },
    });
    await transporter.sendMail({
      from: `"ATPMS" <${from}>`,
      to: email,
      subject: 'ATPMS — Password Reset Code',
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:8px;">
          <h2 style="color:#1e40af;margin-top:0;">Password Reset Request</h2>
          <p>Dear <strong>${name}</strong>,</p>
          <p>Use the code below to reset your ATPMS password. It expires in <strong>5 minutes</strong>.</p>
          <div style="background:#f1f5f9;border-radius:6px;padding:16px 24px;text-align:center;margin:20px 0;">
            <span style="font-size:36px;font-weight:700;letter-spacing:8px;color:#0f172a;">${otp}</span>
          </div>
          <p style="color:#64748b;font-size:14px;">If you did not request this, you can safely ignore this email.</p>
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;"/>
          <p style="color:#94a3b8;font-size:12px;">Autonomous Traffic Police Management System (ATPMS)</p>
        </div>`,
    });
    return true;
  } catch (err) {
    console.error('[ForgotPW] Email send error:', err);
    return false;
  }
}

// POST /api/auth/forgot-password
// Body: { action: 'send', email } | { action: 'verify', email, otp, newPassword }
export async function POST(req: NextRequest) {
  try {
    await connectDB();
    const { action, email, otp, newPassword } = await req.json();

    if (!email || typeof email !== 'string') {
      return NextResponse.json({ success: false, message: 'Email is required' }, { status: 400 });
    }

    const emailKey = email.trim().toLowerCase();

    // ── SEND OTP ──────────────────────────────────────────────────────────────
    if (action === 'send') {
      const user = await User.findOne({ email: emailKey }).select('_id name email').lean() as any;
      // Always respond success to prevent email enumeration
      if (!user) {
        return NextResponse.json({
          success: true,
          message: 'If this email is registered, a reset code has been sent.',
        });
      }

      // Rate-limit: one OTP per 60 seconds
      const prev = store.get(emailKey);
      if (prev && prev.expiresAt - 4 * 60 * 1000 > Date.now()) {
        return NextResponse.json(
          { success: false, message: 'Please wait 60 seconds before requesting a new code.' },
          { status: 429 }
        );
      }

      const otpCode = crypto.randomInt(100000, 999999).toString();
      store.set(emailKey, {
        otp: otpCode,
        expiresAt: Date.now() + 5 * 60 * 1000,
        attempts: 0,
        userId: user._id.toString(),
      });

      await sendOTPEmail(user.email, otpCode, user.name);

      const emailHint = (user.email as string).replace(/^(.{2}).*(@.*)$/, '$1***$2');
      return NextResponse.json({
        success: true,
        message: `Reset code sent to ${emailHint}`,
        email_hint: emailHint,
      });
    }

    // ── VERIFY & RESET ────────────────────────────────────────────────────────
    if (action === 'verify') {
      if (!otp || !newPassword) {
        return NextResponse.json({ success: false, message: 'OTP and new password are required' }, { status: 400 });
      }

      const { validatePassword } = await import('@/lib/validate');
      const pwErr = validatePassword(newPassword);
      if (pwErr) {
        return NextResponse.json({ success: false, message: pwErr }, { status: 400 });
      }

      const stored = store.get(emailKey);
      if (!stored) {
        return NextResponse.json({ success: false, message: 'No reset code found. Please request a new one.' }, { status: 400 });
      }
      if (stored.expiresAt < Date.now()) {
        store.delete(emailKey);
        return NextResponse.json({ success: false, message: 'Reset code has expired. Please request a new one.' }, { status: 400 });
      }
      if (stored.attempts >= 5) {
        store.delete(emailKey);
        return NextResponse.json({ success: false, message: 'Too many failed attempts. Please request a new code.' }, { status: 429 });
      }
      if (stored.otp !== otp.toString().trim()) {
        stored.attempts += 1;
        return NextResponse.json(
          { success: false, message: `Invalid code. ${5 - stored.attempts} attempt${5 - stored.attempts === 1 ? '' : 's'} remaining.` },
          { status: 400 }
        );
      }

      store.delete(emailKey);
      const hashed = await hashPassword(newPassword);
      await User.findByIdAndUpdate(stored.userId, { $set: { password: hashed, mustResetPassword: false } });

      return NextResponse.json({ success: true, message: 'Password reset successfully. You can now sign in.' });
    }

    return NextResponse.json({ success: false, message: 'Invalid action' }, { status: 400 });
  } catch (err) {
    console.error('[forgot-password] error:', err);
    return NextResponse.json({ success: false, message: 'Server error' }, { status: 500 });
  }
}
