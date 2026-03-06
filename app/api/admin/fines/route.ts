import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import Fine from '@/models/Fine';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';

export async function GET(request: NextRequest) {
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

        // Check if user is admin
        await mongoose.connect(process.env.MONGODB_URI || '');

        const user = await User.findById(decoded.userId);
        if (!user || user.role !== 'admin') {
            return NextResponse.json({ message: 'Access denied' }, { status: 403 });
        }

        // Fetch all non-deleted fines with officer information
        // Use $ne to also include fines where is_deleted is not set (for backward compatibility)
        const fines = await Fine.find({
            $or: [
                { is_deleted: false },
                { is_deleted: { $exists: false } }
            ],
            latitude: { $exists: true, $ne: null },
            longitude: { $exists: true, $ne: null },
        })
            .populate('officer_id', 'name police_station')
            .sort({ createdAt: -1 })
            .lean();

        // Map officer data
        const finesWithOfficer = fines.map((fine: any) => ({
            ...fine,
            officer: fine.officer_id ? {
                _id: fine.officer_id._id,
                name: fine.officer_id.name,
                police_station: fine.officer_id.police_station,
            } : null,
        }));

        return NextResponse.json({
            fines: finesWithOfficer,
            total: fines.length,
        });
    } catch (error) {
        console.error('Admin fines fetch error:', error);
        return NextResponse.json(
            { message: error instanceof Error ? error.message : 'Failed to fetch fines' },
            { status: 500 }
        );
    }
}
