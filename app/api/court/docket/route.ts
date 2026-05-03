import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import CourtSchedule from '@/models/CourtSchedule';
import Fine from '@/models/Fine';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

void Fine;

/**
 * GET /api/court/docket
 * Returns today's + upcoming hearings.
 * Query params:
 *   date=YYYY-MM-DD  (default: today)
 *   range=day|week   (default: day)
 * Role access:
 *   court_staff / judge / admin → all hearings
 *   police                      → only hearings where fine_id.officer_id = userId
 */
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded || !['court_staff', 'judge', 'admin', 'police'].includes(decoded.role)) {
      return NextResponse.json({ success: false, message: 'Permission denied' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const range = searchParams.get('range') || 'day';
    const dateParam = searchParams.get('date');

    const baseDate = dateParam ? new Date(dateParam) : new Date();
    baseDate.setHours(0, 0, 0, 0);

    let endDate: Date;
    if (range === 'week') {
      endDate = new Date(baseDate);
      endDate.setDate(endDate.getDate() + 7);
    } else {
      endDate = new Date(baseDate);
      endDate.setHours(23, 59, 59, 999);
    }

    let query: any = {
      hearing_date: { $gte: baseDate, $lte: endDate },
      status: { $nin: ['cancelled', 'declined'] },
    };

    // Police: filter to their cases only (fine.officer_id = userId)
    if (decoded.role === 'police') {
      const officerFines = await Fine.find(
        { officer_id: new mongoose.Types.ObjectId(decoded.userId) },
        '_id'
      ).lean();
      const fineIds = officerFines.map((f: any) => f._id);
      query.fine_id = { $in: fineIds };
    }

    const schedules = await CourtSchedule.find(query)
      .populate('citizen_id', 'name email phone nic')
      .populate('fine_id', 'driver_name vehicle_number violation_name fine_amount officer_id')
      .populate('vault_id', 'vault_id status')
      .populate('judge_id', 'name')
      .sort({ hearing_date: 1, hearing_time: 1 })
      .lean();

    // Classify each hearing relative to now
    const now = new Date();
    const classified = schedules.map((s: any) => {
      const hearingStart = new Date(s.hearing_date);
      const [h, m] = (s.hearing_time || '00:00').split(':').map(Number);
      hearingStart.setHours(h, m, 0, 0);
      const hearingEnd = new Date(hearingStart.getTime() + s.duration_hours * 60 * 60 * 1000);

      let position: 'past' | 'current' | 'next' | 'upcoming';
      if (s.status === 'in_progress') {
        position = 'current';
      } else if (s.status === 'completed' || s.status === 'adjourned' || hearingEnd < now) {
        position = 'past';
      } else if (hearingStart <= now && now <= hearingEnd) {
        position = 'current';
      } else {
        position = 'upcoming';
      }

      return { ...s, _position: position, _start_ts: hearingStart.getTime() };
    });

    // Mark first upcoming as 'next'
    const firstUpcoming = classified.find(s => s._position === 'upcoming');
    if (firstUpcoming) firstUpcoming._position = 'next';

    // Summary counts
    const summary = {
      total: classified.length,
      current: classified.filter(s => s._position === 'current').length,
      next: classified.filter(s => s._position === 'next').length,
      upcoming: classified.filter(s => s._position === 'upcoming').length,
      completed: classified.filter(s => s._position === 'past').length,
    };

    return NextResponse.json({ success: true, data: classified, summary, date: baseDate, range });
  } catch (error) {
    console.error('GET /api/court/docket error:', error);
    return NextResponse.json({ success: false, message: 'Failed to fetch docket' }, { status: 500 });
  }
}
