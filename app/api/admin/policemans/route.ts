import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';

// GET all policemans
export async function GET(req: NextRequest) {
  try {
    const token = req.headers.get('authorization')?.replace('Bearer ', '');

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await connectDB();
    const policemans = await User.find({ role: 'police' }, '-password').sort({
      createdAt: -1,
    });

    return NextResponse.json({
      success: true,
      policemans,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch policemans' },
      { status: 500 }
    );
  }
}
