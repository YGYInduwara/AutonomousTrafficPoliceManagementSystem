import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import bcryptjs from 'bcryptjs';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';

export async function POST(request: NextRequest) {
    try {
        // Check authentication
        const authHeader = request.headers.get('authorization');
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
        }

        const token = authHeader.substring(7);
        const decoded = verifyToken(token);

        if (!decoded || !decoded.userId) {
            return NextResponse.json({ message: 'Invalid token' }, { status: 401 });
        }

        const userId = decoded.userId;

        await mongoose.connect(process.env.MONGODB_URI || '');

        const { currentPassword, newPassword } = await request.json();

        // Validate inputs
        if (!currentPassword || !newPassword) {
            return NextResponse.json(
                { message: 'Current and new password are required' },
                { status: 400 }
            );
        }

        const { validatePassword } = await import('@/lib/validate');
        const pwErr = validatePassword(newPassword);
        if (pwErr) {
            return NextResponse.json({ success: false, message: pwErr }, { status: 400 });
        }

        // Get user with password field
        const user = await User.findById(userId).select('+password');

        if (!user) {
            return NextResponse.json({ message: 'User not found' }, { status: 404 });
        }

        // Check if current password is correct
        const isPasswordCorrect = await bcryptjs.compare(currentPassword, user.password);

        if (!isPasswordCorrect) {
            return NextResponse.json(
                { message: 'Current password is incorrect' },
                { status: 401 }
            );
        }

        // Hash new password
        const salt = await bcryptjs.genSalt(10);
        const hashedPassword = await bcryptjs.hash(newPassword, salt);

        // Update password
        user.password = hashedPassword;
        await user.save();

        return NextResponse.json({
            message: 'Password changed successfully',
        });
    } catch (error) {
        console.error('Password change error:', error);
        return NextResponse.json(
            { message: error instanceof Error ? error.message : 'Failed to change password' },
            { status: 500 }
        );
    }
}
