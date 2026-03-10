import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import CourtSchedule from '@/models/CourtSchedule';
import Notification from '@/models/Notification';

// GET /api/cron/reminders — daily cron job (called by Vercel Cron at 08:00 UTC)
// Creates reminder notifications for hearings 7 days and 1 day away.
// Protected by CRON_SECRET env var.
export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    await connectDB();

    const now  = new Date();
    const HALF = 12 * 60 * 60 * 1000; // 12-hour window around target

    // --- 7-day reminder window ---
    const weekTarget = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const weekStart  = new Date(weekTarget.getTime() - HALF);
    const weekEnd    = new Date(weekTarget.getTime() + HALF);

    // --- 1-day reminder window ---
    const dayTarget = new Date(now.getTime() + 1 * 24 * 60 * 60 * 1000);
    const dayStart  = new Date(dayTarget.getTime() - HALF);
    const dayEnd    = new Date(dayTarget.getTime() + HALF);

    const [weekSchedules, daySchedules] = await Promise.all([
      CourtSchedule.find({ status: 'scheduled', hearing_date: { $gte: weekStart, $lte: weekEnd } }).lean(),
      CourtSchedule.find({ status: 'scheduled', hearing_date: { $gte: dayStart,  $lte: dayEnd  } }).lean(),
    ]);

    let created = 0;

    const createIfNotExists = async (
      scheduleId: any,
      citizenId: any,
      type: 'reminder_week' | 'reminder_day',
      title: string,
      body: string
    ) => {
      const exists = await Notification.exists({ schedule_id: scheduleId, type });
      if (!exists) {
        await Notification.create({ user_id: citizenId, type, title, body, schedule_id: scheduleId });
        created++;
      }
    };

    for (const s of weekSchedules as any[]) {
      const dateStr = new Date(s.hearing_date).toLocaleDateString('en-LK', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
      });
      await createIfNotExists(
        s._id, s.citizen_id,
        'reminder_week',
        '⏰ Hearing in 1 Week',
        `Reminder: Your court hearing is in 7 days — ${dateStr} at ${s.hearing_time} in ${s.court_name}${s.court_room ? ', ' + s.court_room : ''}. Duration: ${s.duration_hours} hour(s).`
      );
    }

    for (const s of daySchedules as any[]) {
      const dateStr = new Date(s.hearing_date).toLocaleDateString('en-LK', {
        weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
      });
      await createIfNotExists(
        s._id, s.citizen_id,
        'reminder_day',
        '🔔 Hearing Tomorrow',
        `Reminder: Your court hearing is TOMORROW — ${dateStr} at ${s.hearing_time} in ${s.court_name}${s.court_room ? ', ' + s.court_room : ''}. Duration: ${s.duration_hours} hour(s). Please be present on time.`
      );
    }

    return NextResponse.json({
      success: true,
      message: `Reminders processed. ${created} new notification(s) created.`,
      week_schedules: weekSchedules.length,
      day_schedules:  daySchedules.length,
      created,
    }, { status: 200 });
  } catch (error) {
    console.error('GET /api/cron/reminders error:', error);
    return NextResponse.json({ success: false, message: 'Cron job failed' }, { status: 500 });
  }
}
