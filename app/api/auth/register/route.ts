import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { hashPassword, generateToken } from '@/lib/auth';
import {
  sanitizeStr, validateName, validateEmail, validatePassword,
  validatePhone, validateNIC, normalizeNIC, firstError,
} from '@/lib/validate';

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const body = await req.json();

    const name  = sanitizeStr(body.name);
    const email = sanitizeStr(body.email).toLowerCase();
    const password: string = body.password ?? '';
    const phone = sanitizeStr(body.phone ?? '');
    const nic   = sanitizeStr(body.nic ?? '').toUpperCase();

    // ── Validate ──────────────────────────────────────────────────────────────
    const err = firstError([
      validateName(name),
      validateEmail(email),
      validatePassword(password),
      phone ? validatePhone(phone) : null,
      nic   ? validateNIC(nic)    : null,
    ]);
    if (err) return NextResponse.json({ error: err }, { status: 400 });

    // ── Duplicate email check ─────────────────────────────────────────────────
    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 400 });
    }

    // ── Duplicate NIC check ───────────────────────────────────────────────────
    if (nic) {
      const existingNIC = await User.findOne({ nic: normalizeNIC(nic) });
      if (existingNIC) {
        return NextResponse.json({ error: 'An account with this NIC already exists.' }, { status: 400 });
      }
    }

    const hashedPassword = await hashPassword(password);

    const user = new User({
      name,
      email,
      password: hashedPassword,
      phone:    phone || undefined,
      nic:      nic   ? normalizeNIC(nic) : undefined,
      role: 'user',
    });

    await user.save();

    const token = generateToken(user._id.toString(), user.role);

    return NextResponse.json(
      {
        success: true,
        token,
        user: { id: user._id, name: user.name, email: user.email, role: user.role },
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
