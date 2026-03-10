import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { comparePasswords, generateToken } from '@/lib/auth';
import { sanitizeStr, validateEmail } from '@/lib/validate';

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const body = await req.json();
    const email    = sanitizeStr(body.email ?? '').toLowerCase();
    const password: string = body.password ?? '';

    // ── Validate ──────────────────────────────────────────────────────────────
    const emailErr = validateEmail(email);
    if (emailErr) return NextResponse.json({ error: emailErr }, { status: 400 });
    if (!password) return NextResponse.json({ error: 'Password is required.' }, { status: 400 });
    if (password.length > 128) return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401 });

    const user = await User.findOne({ email }).select('+password +mustResetPassword');

    if (!user) {
      return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401 });
    }

    const passwordMatch = await comparePasswords(password, user.password);
    if (!passwordMatch) {
      return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401 });
    }

    const token = generateToken(user._id.toString(), user.role);

    return NextResponse.json(
      {
        success: true,
        token,
        mustResetPassword: !!user.mustResetPassword,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          mustResetPassword: !!user.mustResetPassword,
        },
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Login error:', error);
    return NextResponse.json({ error: error.message || 'Login failed' }, { status: 500 });
  }
}
