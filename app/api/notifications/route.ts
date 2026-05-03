import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Notification from '@/models/Notification';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

// GET /api/notifications — fetch logged-in user's notifications
// Query: unread_only (bool), limit
export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const token = request.headers.get('authorization')?.replace('Bearer ', '') ?? null;
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const unreadOnly = searchParams.get('unread_only') === 'true';
    const limit      = Math.min(parseInt(searchParams.get('limit') || '50'), 100);

    const query: any = { user_id: new mongoose.Types.ObjectId(decoded.userId) };
    if (unreadOnly) query.is_read = false;

    const notifications = await Notification.find(query)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    const unreadCount = await Notification.countDocuments({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      is_read: false,
    });

    return NextResponse.json({ success: true, data: notifications, unread_count: unreadCount }, { status: 200 });
  } catch (error) {
    console.error('GET /api/notifications error:', error);
    return NextResponse.json({ success: false, message: 'Failed to fetch notifications' }, { status: 500 });
  }
}
