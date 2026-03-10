import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import DutyAssignment from '@/models/DutyAssignment';
import { verifyToken } from '@/lib/auth';

/**
 * GET /api/police/my-duties
 * Returns all DutyAssignment records for the logged-in police officer
 * that are scheduled for today or in the future, sorted by start time.
 */
export async function GET(req: NextRequest) {
  try {
    const token = req.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'police') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await connectDB();

    // Start of today (midnight) — include duties that end today or later
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const duties = await DutyAssignment.find({
      officer_id:    decoded.userId,
      duty_end_time: { $gte: todayStart },
    })
      .sort({ duty_start_time: 1 })
      .lean();

    return NextResponse.json({ success: true, duties });
  } catch (error: any) {
    console.error('[police/my-duties]', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
