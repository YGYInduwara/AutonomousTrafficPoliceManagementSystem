import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import {
  sanitizeStr, validateName, validatePhone, validateNIC, normalizeNIC, firstError,
} from '@/lib/validate';

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const body = await req.json();

    const name  = sanitizeStr(body.name);
    const phone = sanitizeStr(body.phone ?? '');
    const nic   = sanitizeStr(body.nic ?? '').toUpperCase();
    const role  = sanitizeStr(body.role ?? 'user');

    // ── Validate ──────────────────────────────────────────────────────────────
    const err = firstError([
      validateName(name),
      validatePhone(phone),
      validateNIC(nic),
    ]);
    if (err) return NextResponse.json({ error: err }, { status: 400 });

    // ── Duplicate NIC check ───────────────────────────────────────────────────
    const existingNIC = await User.findOne({ nic: normalizeNIC(nic) });
    if (existingNIC) {
      return NextResponse.json({ error: 'An account with this NIC already exists.' }, { status: 400 });
    }

    // ── Duplicate Phone check ─────────────────────────────────────────────────
    const existingPhone = await User.findOne({ phone });
    if (existingPhone) {
      return NextResponse.json({ error: 'An account with this phone number already exists.' }, { status: 400 });
    }

    const user = new User({
      name,
      phone,
      nic: normalizeNIC(nic),
      role,
      status: 'pending',
      isVerified: false,
    });

    await user.save();

    return NextResponse.json(
      {
        success: true,
        message: 'Registration request submitted successfully.',
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Registration error:', error);
    return NextResponse.json(
      { error: error.message || 'Registration failed' },
      { status: 500 }
    );
  }
}
