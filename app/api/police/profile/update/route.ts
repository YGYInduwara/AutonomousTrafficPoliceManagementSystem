import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';

export async function PUT(request: NextRequest) {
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

        const { name, email, phone, nic } = await request.json();

        // Validate required fields
        if (!name || !email) {
            return NextResponse.json({ message: 'Name and email are required' }, { status: 400 });
        }

        // Check if email is already taken by another user
        const existingUser = await User.findOne({
            email: email.toLowerCase(),
            _id: { $ne: userId },
        });

        if (existingUser) {
            return NextResponse.json({ message: 'Email is already in use' }, { status: 400 });
        }

        // Update user profile
        const updatedUser = await User.findByIdAndUpdate(
            userId,
            {
                name: name.trim(),
                email: email.toLowerCase(),
                phone: phone?.trim() || '',
                nic: nic?.trim() || '',
            },
            { new: true }
        ).select('-password');

        if (!updatedUser) {
            return NextResponse.json({ message: 'User not found' }, { status: 404 });
        }

        return NextResponse.json({
            message: 'Profile updated successfully',
            user: updatedUser,
        });
    } catch (error) {
        console.error('Profile update error:', error);
        return NextResponse.json(
            { message: error instanceof Error ? error.message : 'Failed to update profile' },
            { status: 500 }
        );
    }
}
