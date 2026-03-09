import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';

export async function PUT(request: NextRequest) {
  try {
    await connectDB();

    const authHeader = request.headers.get('authorization');
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(authHeader.substring(7));
    if (!decoded || !decoded.userId) {
      return NextResponse.json({ success: false, message: 'Invalid token' }, { status: 401 });
    }

    const body = await request.json();

    // Build update — name, email, NIC are immutable after registration
    const updateData: Record<string, unknown> = {};

    if (body.phone !== undefined) updateData.phone = body.phone?.trim() || '';

    // Bank account update (police officers only)
    if (body.bank_account) {
      const { bank_name, account_number, account_holder, branch } = body.bank_account;
      if (bank_name || account_number || account_holder || branch) {
        updateData['bank_account.bank_name']      = bank_name?.trim()       || '';
        updateData['bank_account.account_number'] = account_number?.trim()  || '';
        updateData['bank_account.account_holder'] = account_holder?.trim()  || '';
        updateData['bank_account.branch']         = branch?.trim()          || '';
      }
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ success: false, message: 'No updatable fields provided' }, { status: 400 });
    }

    const updatedUser = await User.findByIdAndUpdate(
      decoded.userId,
      { $set: updateData },
      { new: true }
    ).select('-password');

    if (!updatedUser) {
      return NextResponse.json({ success: false, message: 'User not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Profile updated successfully', user: updatedUser });
  } catch (error) {
    console.error('Police profile update error:', error);
    return NextResponse.json({ success: false, message: 'Failed to update profile' }, { status: 500 });
  }
}
