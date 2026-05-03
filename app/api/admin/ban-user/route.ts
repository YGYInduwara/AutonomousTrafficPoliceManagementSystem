import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    const token = req.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await connectDB();
    const body = await req.json();
    const { userId, duration, reason } = body;

    if (!userId || !duration) {
      return NextResponse.json({ error: 'User ID and duration are required' }, { status: 400 });
    }

    const user = await User.findById(userId);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (user.role === 'admin') {
      return NextResponse.json({ error: 'Cannot ban an administrator' }, { status: 403 });
    }

    // Calculate expiration date
    let expiresAt: Date | null = null;
    const now = new Date();

    if (duration === '1M') {
      expiresAt = new Date(now.setMonth(now.getMonth() + 1));
    } else if (duration === '2M') {
      expiresAt = new Date(now.setMonth(now.getMonth() + 2));
    } else if (duration === '1Y') {
      expiresAt = new Date(now.setFullYear(now.getFullYear() + 1));
    } else if (duration === 'PERM') {
      expiresAt = null;
    } else {
      return NextResponse.json({ error: 'Invalid duration' }, { status: 400 });
    }

    user.status = 'banned';
    user.banExpiresAt = expiresAt;
    user.banReason = reason || 'Violation of terms';
    
    await user.save();

    return NextResponse.json({
      success: true,
      message: 'User has been banned successfully.',
      banExpiresAt: expiresAt
    });

  } catch (error: any) {
    console.error('Ban user error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to ban user' },
      { status: 500 }
    );
  }
}
