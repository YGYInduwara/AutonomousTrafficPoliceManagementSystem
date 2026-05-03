import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import CourtSchedule from '@/models/CourtSchedule';
import CourtAvailability from '@/models/CourtAvailability';
import Notification from '@/models/Notification';
import { verifyToken } from '@/lib/auth';

// POST /api/court/schedules/[id]/decline — court staff declines a booked hearing
// Body: { decline_reason }
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();
    const { id } = await params;
    const token = request.headers.get('authorization')?.replace('Bearer ', '') ?? null;
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded || !['court_staff', 'admin'].includes(decoded.role))
      return NextResponse.json({ success: false, message: 'Only court staff can decline hearings' }, { status: 403 });

    const schedule = await CourtSchedule.findById(id)
      .populate('citizen_id', 'name')
      .populate('fine_id', 'violation_name');
    if (!schedule) return NextResponse.json({ success: false, message: 'Hearing not found' }, { status: 404 });

    if (!['scheduled', 'in_progress'].includes(schedule.status))
      return NextResponse.json({ success: false, message: `Cannot decline a hearing with status '${schedule.status}'` }, { status: 400 });

    const { decline_reason } = await request.json();
    if (!decline_reason?.trim())
      return NextResponse.json({ success: false, message: 'decline_reason is required' }, { status: 400 });

    // Free up the slot
    if (schedule.availability_id) {
      await CourtAvailability.findByIdAndUpdate(schedule.availability_id, {
        is_available: true,
        booked_schedule_id: undefined,
      });
    }

    // Update schedule
    schedule.status = 'declined';
    schedule.decline_reason = decline_reason.trim();
    await schedule.save();

    // Notify citizen
    const hearingDateStr = schedule.hearing_date.toLocaleDateString('en-LK', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    });
    await Notification.create({
      user_id:     schedule.citizen_id._id,
      type:        'hearing_declined',
      title:       'Court Hearing Declined',
      body:        `Your hearing scheduled for ${hearingDateStr} at ${schedule.hearing_time} in ${schedule.court_name} has been declined. Reason: ${decline_reason.trim()}. Please select a new date to reschedule.`,
      schedule_id: schedule._id,
    });

    return NextResponse.json({ success: true, message: 'Hearing declined. Citizen has been notified.', data: schedule }, { status: 200 });
  } catch (error) {
    console.error('POST /api/court/schedules/[id]/decline error:', error);
    return NextResponse.json({ success: false, message: 'Failed to decline hearing' }, { status: 500 });
  }
}
