import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import CourtSchedule from '@/models/CourtSchedule';
import CourtAvailability from '@/models/CourtAvailability';
import Notification from '@/models/Notification';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

// POST /api/court/schedules/[id]/reschedule — citizen reschedules a declined hearing
// Body: { availability_id }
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
    if (!decoded || decoded.role !== 'user')
      return NextResponse.json({ success: false, message: 'Only citizens can reschedule hearings' }, { status: 403 });

    const schedule = await CourtSchedule.findById(id);
    if (!schedule) return NextResponse.json({ success: false, message: 'Hearing not found' }, { status: 404 });

    // Citizen must own this hearing
    if (schedule.citizen_id.toString() !== decoded.userId)
      return NextResponse.json({ success: false, message: 'Access denied' }, { status: 403 });

    if (schedule.status !== 'declined')
      return NextResponse.json({ success: false, message: 'Only declined hearings can be rescheduled' }, { status: 400 });

    const { availability_id } = await request.json();
    if (!availability_id)
      return NextResponse.json({ success: false, message: 'availability_id is required' }, { status: 400 });

    // Find new slot
    const newSlot = await CourtAvailability.findById(availability_id);
    if (!newSlot) return NextResponse.json({ success: false, message: 'Slot not found' }, { status: 404 });
    if (!newSlot.is_available)
      return NextResponse.json({ success: false, message: 'This slot is no longer available' }, { status: 409 });
    if (newSlot.date < new Date(new Date().setHours(0, 0, 0, 0)))
      return NextResponse.json({ success: false, message: 'Cannot book a slot in the past' }, { status: 400 });

    // Free old slot if still linked
    if (schedule.availability_id) {
      await CourtAvailability.findByIdAndUpdate(schedule.availability_id, {
        is_available: true,
        booked_schedule_id: undefined,
      });
    }

    // Update schedule with new slot
    schedule.hearing_date    = newSlot.date;
    schedule.hearing_time    = newSlot.slot_start;
    schedule.duration_hours  = newSlot.duration_hours;
    schedule.availability_id = newSlot._id as mongoose.Types.ObjectId;
    schedule.court_name      = newSlot.court_name;
    schedule.court_room      = newSlot.court_room;
    schedule.status          = 'scheduled';
    schedule.decline_reason  = undefined;
    await schedule.save();

    // Lock new slot
    newSlot.is_available = false;
    newSlot.booked_schedule_id = schedule._id as mongoose.Types.ObjectId;
    await newSlot.save();

    // Notify citizen
    const hearingDateStr = newSlot.date.toLocaleDateString('en-LK', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    });
    await Notification.create({
      user_id:     new mongoose.Types.ObjectId(decoded.userId),
      type:        'hearing_rescheduled',
      title:       'Hearing Rescheduled',
      body:        `Your hearing has been rescheduled to ${hearingDateStr} at ${newSlot.slot_start} in ${newSlot.court_name}, ${newSlot.court_room}. Duration: ${newSlot.duration_hours} hour(s).`,
      schedule_id: schedule._id,
    });

    const populated = await CourtSchedule.findById(schedule._id)
      .populate('vault_id', 'vault_id status')
      .populate('fine_id', 'violation_name fine_amount')
      .populate('citizen_id', 'name email phone');

    return NextResponse.json({ success: true, message: 'Hearing rescheduled successfully', data: populated }, { status: 200 });
  } catch (error) {
    console.error('POST /api/court/schedules/[id]/reschedule error:', error);
    return NextResponse.json({ success: false, message: 'Failed to reschedule hearing' }, { status: 500 });
  }
}
