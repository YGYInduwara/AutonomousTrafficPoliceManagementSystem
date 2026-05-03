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
    const { userId } = body;

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    const user = await User.findById(userId);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (user.status !== 'banned') {
      return NextResponse.json({ error: 'User is not banned' }, { status: 400 });
    }

    user.status = 'active';
    user.banExpiresAt = undefined;
    user.banReason = undefined;
    
    await user.save();

    return NextResponse.json({
      success: true,
      message: 'User has been unbanned successfully.'
    });

  } catch (error: any) {
    console.error('Unban user error:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to unban user' },
      { status: 500 }
    );
  }
}
