import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Notification from '@/models/Notification';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

// PATCH /api/notifications/[id]/read — mark a notification as read
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();
    const { id } = await params;
    const token = request.headers.get('authorization')?.replace('Bearer ', '') ?? null;
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    // Support marking all as read when id === 'all'
    if (id === 'all') {
      await Notification.updateMany(
        { user_id: new mongoose.Types.ObjectId(decoded.userId), is_read: false },
        { is_read: true }
      );
      return NextResponse.json({ success: true, message: 'All notifications marked as read' }, { status: 200 });
    }

    const notification = await Notification.findById(id);
    if (!notification) return NextResponse.json({ success: false, message: 'Notification not found' }, { status: 404 });

    if (notification.user_id.toString() !== decoded.userId)
      return NextResponse.json({ success: false, message: 'Access denied' }, { status: 403 });

    notification.is_read = true;
    await notification.save();

    return NextResponse.json({ success: true, data: notification }, { status: 200 });
  } catch (error) {
    console.error('PATCH /api/notifications/[id]/read error:', error);
    return NextResponse.json({ success: false, message: 'Failed to mark notification as read' }, { status: 500 });
  }
}
