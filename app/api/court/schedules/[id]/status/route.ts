import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import CourtSchedule from '@/models/CourtSchedule';
import Notification from '@/models/Notification';
import { verifyToken } from '@/lib/auth';

const VALID_TRANSITIONS: Record<string, string[]> = {
  scheduled:   ['in_progress', 'cancelled'],
  in_progress: ['completed', 'adjourned', 'cancelled'],
  adjourned:   ['scheduled', 'in_progress', 'cancelled'],
};

const NOTIF: Record<string, { title: string; body: (s: any) => string }> = {
  in_progress: {
    title: '⚖️ Your Hearing Has Started',
    body: s => `Your hearing (${s.case_number}) is now in session at ${s.court_name}${s.court_room ? ', ' + s.court_room : ''}. Hearing time: ${s.hearing_time}.`,
  },
  completed: {
    title: '✅ Hearing Completed',
    body: s => `Your court hearing (${s.case_number}) has been completed at ${s.court_name}. Please await the official verdict from the court.`,
  },
  adjourned: {
    title: '📅 Hearing Adjourned',
    body: s => `Your court hearing (${s.case_number}) has been adjourned${s.adjournment_reason ? ': ' + s.adjournment_reason : ''}. ${s.next_hearing_date ? 'Next hearing: ' + new Date(s.next_hearing_date).toLocaleDateString('en-LK', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : ''}`,
  },
  cancelled: {
    title: '❌ Hearing Cancelled',
    body: s => `Your court hearing (${s.case_number}) scheduled for ${new Date(s.hearing_date).toLocaleDateString('en-LK')} has been cancelled by the court. Please contact the court for more information.`,
  },
};

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();
    const { id } = await params;

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded || !['court_staff', 'judge', 'admin'].includes(decoded.role)) {
      return NextResponse.json({ success: false, message: 'Permission denied' }, { status: 403 });
    }

    const { status, adjournment_reason, next_hearing_date } = await request.json();
    if (!status) return NextResponse.json({ success: false, message: 'status is required' }, { status: 400 });

    const schedule = await CourtSchedule.findById(id);
    if (!schedule) return NextResponse.json({ success: false, message: 'Schedule not found' }, { status: 404 });

    const allowed = VALID_TRANSITIONS[schedule.status] || [];
    if (!allowed.includes(status)) {
      return NextResponse.json({
        success: false,
        message: `Cannot transition from '${schedule.status}' to '${status}'. Allowed: ${allowed.join(', ') || 'none'}`,
      }, { status: 422 });
    }

    if (status === 'adjourned') {
      if (!adjournment_reason) return NextResponse.json({ success: false, message: 'adjournment_reason is required' }, { status: 400 });
      schedule.adjournment_reason = adjournment_reason;
      if (next_hearing_date) schedule.next_hearing_date = new Date(next_hearing_date);
    }

    schedule.status = status;
    await schedule.save();

    // Notify citizen
    const notif = NOTIF[status];
    if (notif && schedule.citizen_id) {
      try {
        await Notification.create({
          user_id: schedule.citizen_id,
          type: 'hearing_scheduled', // reuse closest type (schema allows this)
          title: notif.title,
          body: notif.body(schedule),
          schedule_id: schedule._id,
        });
      } catch { /* non-fatal */ }
    }

    const populated = await CourtSchedule.findById(id)
      .populate('citizen_id', 'name email phone')
      .populate('fine_id', 'violation_name fine_amount driver_name vehicle_number')
      .populate('vault_id', 'vault_id')
      .lean();

    return NextResponse.json({ success: true, message: `Hearing marked as ${status}.`, data: populated });
  } catch (error) {
    console.error('POST /api/court/schedules/[id]/status error:', error);
    return NextResponse.json({ success: false, message: 'Failed to update status' }, { status: 500 });
  }
}
