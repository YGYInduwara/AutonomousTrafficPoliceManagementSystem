import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import CourtSchedule from '@/models/CourtSchedule';
import CourtAvailability from '@/models/CourtAvailability';
import Notification from '@/models/Notification';
import { verifyToken } from '@/lib/auth';

function computeSlotEnd(start: string, durationHours: number): string {
  const [h, m] = start.split(':').map(Number);
  const totalMin = h * 60 + m + durationHours * 60;
  return `${String(Math.floor(totalMin / 60)).padStart(2, '0')}:${String(totalMin % 60).padStart(2, '0')}`;
}

// POST /api/court/schedules/[id]/extend — court extends hearing duration
// Body: { duration_hours }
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
    if (!decoded || !['court_staff', 'admin', 'judge'].includes(decoded.role))
      return NextResponse.json({ success: false, message: 'Only court staff or judge can extend a hearing' }, { status: 403 });

    const schedule = await CourtSchedule.findById(id).populate('citizen_id', 'name');
    if (!schedule) return NextResponse.json({ success: false, message: 'Hearing not found' }, { status: 404 });

    if (!['scheduled', 'in_progress'].includes(schedule.status))
      return NextResponse.json({ success: false, message: `Cannot extend a hearing with status '${schedule.status}'` }, { status: 400 });

    const { duration_hours } = await request.json();
    const newDuration = Number(duration_hours);
    if (!newDuration || newDuration < 1 || newDuration > 8)
      return NextResponse.json({ success: false, message: 'duration_hours must be between 1 and 8' }, { status: 400 });

    if (newDuration <= schedule.duration_hours)
      return NextResponse.json({ success: false, message: 'New duration must be greater than the current duration' }, { status: 400 });

    const oldDuration = schedule.duration_hours;
    schedule.duration_hours = newDuration;
    await schedule.save();

    // Also update the linked availability slot's duration
    if (schedule.availability_id) {
      const slot = await CourtAvailability.findById(schedule.availability_id);
      if (slot) {
        slot.duration_hours = newDuration;
        slot.slot_end = computeSlotEnd(slot.slot_start, newDuration);
        await slot.save();
      }
    }

    // Notify citizen
    const hearingDateStr = schedule.hearing_date.toLocaleDateString('en-LK', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    });
    await Notification.create({
      user_id:     schedule.citizen_id._id,
      type:        'hearing_extended',
      title:       'Hearing Duration Extended',
      body:        `Your hearing on ${hearingDateStr} at ${schedule.hearing_time} in ${schedule.court_name} has been extended from ${oldDuration} hour(s) to ${newDuration} hour(s).`,
      schedule_id: schedule._id,
    });

    return NextResponse.json({ success: true, message: 'Hearing duration extended. Citizen has been notified.', data: schedule }, { status: 200 });
  } catch (error) {
    console.error('POST /api/court/schedules/[id]/extend error:', error);
    return NextResponse.json({ success: false, message: 'Failed to extend hearing' }, { status: 500 });
  }
}
