

import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import Fine from '@/models/Fine';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';

export async function DELETE(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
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

        await mongoose.connect(process.env.MONGODB_URI || '');

        // Check if user is admin
        const user = await User.findById(decoded.userId);
        if (!user || user.role !== 'admin') {
            return NextResponse.json({ message: 'Access denied' }, { status: 403 });
        }

        const { id } = await params;
        const body = await request.json();
        const { deletion_reason } = body;

        // Validate deletion reason
        if (!deletion_reason || !deletion_reason.trim()) {
            return NextResponse.json(
                { message: 'Deletion reason is required' },
                { status: 400 }
            );
        }

        // Check if fine exists
        const fine = await Fine.findById(id);
        if (!fine) {
            return NextResponse.json({ message: 'Fine not found' }, { status: 404 });
        }

        // Soft delete the fine
        await Fine.findByIdAndUpdate(
            id,
            {
                is_deleted: true,
                deleted_at: new Date(),
                deletion_reason: deletion_reason.trim(),
                deleted_by: decoded.userId,
            },
            { new: true }
        );

        return NextResponse.json({
            message: 'Fine deleted successfully',
        });
    } catch (error) {
        console.error('Fine delete error:', error);
        return NextResponse.json(
            { message: error instanceof Error ? error.message : 'Failed to delete fine' },
            { status: 500 }
        );
    }
}
