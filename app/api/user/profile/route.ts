import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    await connectDB();
    const authHeader = req.headers.get('authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }
    const decoded = verifyToken(authHeader.slice(7));
    if (!decoded?.userId) {
      return NextResponse.json({ success: false, message: 'Invalid token' }, { status: 401 });
    }
    const user = await User.findById(decoded.userId).select('-password').lean();
    if (!user) return NextResponse.json({ success: false, message: 'User not found' }, { status: 404 });
    return NextResponse.json({ success: true, user });
  } catch (err) {
    console.error('GET /api/user/profile error:', err);
    return NextResponse.json({ success: false, message: 'Server error' }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    await connectDB();

    const authHeader = req.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(authHeader.substring(7));
    if (!decoded || !decoded.userId) {
      return NextResponse.json({ message: 'Invalid token' }, { status: 401 });
    }

    const body = await req.json();

    // name, email, and NIC are immutable after registration
    const updateData: Record<string, unknown> = {};

    if (body.phone !== undefined) updateData.phone = (body.phone ?? '').toString().trim();
    if (body.language_preference && ['en', 'si', 'ta'].includes(body.language_preference)) {
      updateData.language_preference = body.language_preference;
    }

    // Lawyer-specific fields
    const user = await User.findById(decoded.userId).select('role').lean();
    if ((user as any)?.role === 'lawyer') {
      if (body.specialization !== undefined)
        updateData.specialization = (body.specialization ?? '').toString().trim();
      if (body.barCouncilId !== undefined)
        updateData.barCouncilId = (body.barCouncilId ?? '').toString().trim();
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ message: 'No updatable fields provided' }, { status: 400 });
    }

    const updatedUser = await User.findByIdAndUpdate(
      decoded.userId,
      { $set: updateData },
      { new: true, select: '-password' }
    );

    if (!updatedUser) {
      return NextResponse.json({ message: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ message: 'Profile updated successfully', user: updatedUser });
  } catch (error) {
    console.error('User profile update error:', error);
    return NextResponse.json({ message: 'Failed to update profile' }, { status: 500 });
  }
}
