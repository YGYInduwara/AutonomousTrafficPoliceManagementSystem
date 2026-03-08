import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { comparePasswords, generateToken } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const body = await req.json();
    const { email, password, badgeNumber, pin } = body;

    // ── Strategy 1: Email + Password login (Admin & Citizen) ──
    if (email && password) {
      const user = await User.findOne({ email: email.toLowerCase() }).select(
        '+password +mustResetPassword'
      );

      if (!user) {
        return NextResponse.json(
          { error: 'Invalid email or password' },
          { status: 401 }
        );
      }

      // Officers must use Badge ID + PIN, not email
      if (['police', 'officer'].includes(user.role)) {
        return NextResponse.json(
          { error: 'Officers must log in with Badge ID & PIN.' },
          { status: 403 }
        );
      }

      const passwordMatch = await comparePasswords(password, user.password);
      if (!passwordMatch) {
        return NextResponse.json(
          { error: 'Invalid email or password' },
          { status: 401 }
        );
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
    }

    // ── Strategy 2: Officer login (badgeNumber + pin) ──
    if (badgeNumber && pin) {
      const user = await User.findOne({ badgeNumber }).select('+pin');

      if (!user) {
        return NextResponse.json(
          { error: 'Invalid Badge ID or PIN' },
          { status: 401 }
        );
      }

      if (!['police', 'officer'].includes(user.role)) {
        return NextResponse.json(
          { error: 'This login is for officers only. Admins use email.' },
          { status: 403 }
        );
      }

      if (user.status !== 'active') {
        return NextResponse.json(
          { error: 'Your account is pending approval. Contact your administrator.' },
          { status: 403 }
        );
      }

      // Compare PIN — supports both hashed and plain-text PINs
      let pinMatch = false;
      if (user.pin && user.pin.startsWith('$2')) {
        // bcrypt-hashed PIN
        pinMatch = await comparePasswords(pin, user.pin);
      } else {
        // Plain-text PIN (for initial setup / migration)
        pinMatch = pin === user.pin;
      }

      if (!pinMatch) {
        return NextResponse.json(
          { error: 'Invalid Badge ID or PIN' },
          { status: 401 }
        );
      }

      const token = generateToken(user._id.toString(), user.role);

      return NextResponse.json(
        {
          success: true,
          token,
          user: {
            id: user._id,
            _id: user._id,
            name: user.name,
            role: user.role,
            badgeNumber: user.badgeNumber,
          },
        },
        { status: 200 }
      );
    }

    // ── Neither strategy provided ──
    return NextResponse.json(
      { error: 'Provide email & password (Admin) or Badge ID & PIN (Officer).' },
      { status: 400 }
    );
  } catch (error: any) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: error.message || 'Login failed' },
      { status: 500 }
    );
  }
}
