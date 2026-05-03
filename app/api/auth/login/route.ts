import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { comparePasswords, generateToken } from '@/lib/auth';
import { sanitizeStr } from '@/lib/validate';

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const body = await req.json();
    const identity = sanitizeStr(body.username || body.email || '').trim();
    const password = body.password ?? '';

    if (!identity || !password) {
      return NextResponse.json({ error: 'Username/Email and Password are required.' }, { status: 400 });
    }

    // Find user by username OR email
    // Note: In the new flow, everyone uses username except existing admins who might still use email.
    const user = await User.findOne({
      $or: [
        { username: identity },
        { email: identity.toLowerCase() }
      ]
    }).select('+password +mustResetPassword');

    if (!user) {
      return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401 });
    }

    // Check status (Admins bypass the approval check for pending, but not banned)
    if (user.status === 'banned') {
      if (user.banExpiresAt && new Date() > user.banExpiresAt) {
        // Ban expired, auto unban
        user.status = 'active';
        user.banExpiresAt = undefined;
        user.banReason = undefined;
        await user.save();
      } else {
        const expireStr = user.banExpiresAt ? ` until ${new Date(user.banExpiresAt).toLocaleDateString()}` : ' permanently';
        const reasonStr = user.banReason ? ` Reason: ${user.banReason}` : '';
        return NextResponse.json({ error: `Your account is banned${expireStr}.${reasonStr}` }, { status: 403 });
      }
    }

    const passwordMatch = await comparePasswords(password, user.password);
    if (!passwordMatch) {
      return NextResponse.json({ error: 'Invalid credentials.' }, { status: 401 });
    }

    // If a user has successfully authenticated but is marked as 'pending',
    // they must be a legacy account (since new pending accounts don't have passwords).
    // Auto-migrate them to active.
    if (user.status === 'pending' && user.role !== 'admin') {
      user.status = 'active';
      user.isVerified = true;
      await user.save();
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
          username: user.username,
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
