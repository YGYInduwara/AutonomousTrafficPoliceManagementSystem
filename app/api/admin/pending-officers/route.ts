import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';

export async function GET(req: NextRequest) {
    try {
        await connectDB();

        // ── Authenticate — admin only ──
        const token = req.headers.get('authorization')?.replace('Bearer ', '');
        if (!token) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        const decoded = verifyToken(token);
        if (!decoded || decoded.role !== 'admin') {
            return NextResponse.json(
                { success: false, error: 'Only admins can view pending officers.' },
                { status: 403 }
            );
        }

        // ── Fetch pending police officers ──
        const pendingOfficers = await User.find(
            { role: 'police', status: 'pending' },
            { name: 1, nic: 1, mobileNumber: 1, phone: 1, createdAt: 1 }
        ).sort({ createdAt: -1 });

        return NextResponse.json(
            { success: true, officers: pendingOfficers },
            { status: 200 }
        );
    } catch (error: any) {
        console.error('Pending-officers error:', error);
        return NextResponse.json(
            { success: false, error: error.message || 'Failed to fetch pending officers.' },
            { status: 500 }
        );
    }
}
