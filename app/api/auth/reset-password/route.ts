import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { comparePasswords, hashPassword, verifyToken } from '@/lib/auth';
import { validatePassword } from '@/lib/validate';

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const token = req.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded) return NextResponse.json({ error: 'Invalid token' }, { status: 401 });

    const { currentPassword, newPassword } = await req.json();

    if (!currentPassword) return NextResponse.json({ error: 'Current password is required.' }, { status: 400 });

    const pwErr = validatePassword(newPassword ?? '');
    if (pwErr) return NextResponse.json({ error: pwErr }, { status: 400 });

    if (currentPassword === newPassword) {
      return NextResponse.json({ error: 'New password must be different from the current password.' }, { status: 400 });
    }

    const user = await User.findById(decoded.userId).select('+password');
    if (!user) return NextResponse.json({ error: 'User not found' }, { status: 404 });

    const passwordMatch = await comparePasswords(currentPassword, user.password);
    if (!passwordMatch) {
      return NextResponse.json({ error: 'Current password is incorrect.' }, { status: 400 });
    }

    user.password = await hashPassword(newPassword);
    user.mustResetPassword = false;
    await user.save();

    return NextResponse.json({ success: true, message: 'Password updated successfully' }, { status: 200 });
  } catch (error: any) {
    console.error('Reset password error:', error);
    return NextResponse.json({ error: error.message || 'Failed to reset password' }, { status: 500 });
  }
}
