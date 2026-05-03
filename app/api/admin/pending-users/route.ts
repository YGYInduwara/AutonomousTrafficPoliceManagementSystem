import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';

export async function GET(req: NextRequest) {
    try {
        await connectDB();

        const token = req.headers.get('authorization')?.replace('Bearer ', '');
        if (!token) {
            return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }

        const decoded = verifyToken(token);
        if (!decoded || decoded.role !== 'admin') {
            return NextResponse.json({ error: 'Admin access required' }, { status: 403 });
        }

        const pendingUsers = await User.find(
            { status: 'pending' },
            { name: 1, nic: 1, phone: 1, role: 1, createdAt: 1 }
        ).sort({ createdAt: -1 });

        return NextResponse.json({ users: pendingUsers });
    } catch (error: any) {
        console.error('Pending-users error:', error);
        return NextResponse.json(
            { error: error.message || 'Failed to fetch pending users' },
            { status: 500 }
        );
    }
}
