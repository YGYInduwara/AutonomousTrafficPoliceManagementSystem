import { NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import Fine from '@/models/Fine';
import DutyAssignment from '@/models/DutyAssignment';

export async function GET() {
    try {
        await connectDB();

        const [totalPoliceOfficers, totalFines, activeDuties, activeOfficers] = await Promise.all([
            User.countDocuments({ role: 'police' }),
            Fine.countDocuments({
                latitude: { $exists: true, $nin: [null, "", 0, "0"] },
                longitude: { $exists: true, $nin: [null, "", 0, "0"] },
            }),
            DutyAssignment.countDocuments({
                centroidLat: { $exists: true, $ne: null },
            }),
            User.find(
                { role: 'police', status: 'active' },
                { name: 1, badgeNumber: 1, phone: 1, mobileNumber: 1, status: 1 }
            ).sort({ name: 1 }).lean(),
        ]);

        return NextResponse.json(
            {
                success: true,
                totalPoliceOfficers,
                totalFines,
                activeDuties,
                activeOfficers,
            },
            { status: 200 }
        );
    } catch (error) {
        console.error('Dashboard stats error:', error);
        return NextResponse.json(
            { success: false, message: 'Failed to fetch stats' },
            { status: 500 }
        );
    }
}
