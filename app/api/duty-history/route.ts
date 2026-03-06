import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import DutyAssignment from '@/models/DutyAssignment';

export async function GET(req: NextRequest) {
    try {
        await connectDB();

        const assignments = await DutyAssignment.find({})
            .sort({ createdAt: -1 })
            .lean();

        return NextResponse.json(
            { success: true, assignments },
            { status: 200 }
        );
    } catch (error) {
        console.error('Duty history fetch error:', error);
        return NextResponse.json(
            { error: 'Internal server error' },
            { status: 500 }
        );
    }
}
