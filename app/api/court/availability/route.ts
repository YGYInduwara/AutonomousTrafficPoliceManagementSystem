import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import CourtAvailability from '@/models/CourtAvailability';
import { verifyToken } from '@/lib/auth';
import { sanitizeStr, validateHHMM, validateText } from '@/lib/validate';
import mongoose from 'mongoose';

// Compute slot_end from start + duration
function computeSlotEnd(start: string, durationHours: number): string {
  const [h, m] = start.split(':').map(Number);
  const totalMin = h * 60 + m + durationHours * 60;
  return `${String(Math.floor(totalMin / 60)).padStart(2, '0')}:${String(totalMin % 60).padStart(2, '0')}`;
}

// GET /api/court/availability
// Query params: date (YYYY-MM-DD), court_name, available_only (bool), from (YYYY-MM-DD)
// Accessible by: authenticated users (citizen picks dates, court_staff manages)
export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const token = request.headers.get('authorization')?.replace('Bearer ', '') ?? null;
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const dateStr       = searchParams.get('date');
    const courtName     = searchParams.get('court_name');
    const availableOnly = searchParams.get('available_only') !== 'false';
    const fromStr       = searchParams.get('from'); // start date range

    const query: any = {};

    if (dateStr) {
      const d = new Date(dateStr);
      const next = new Date(d);
      next.setDate(next.getDate() + 1);
      query.date = { $gte: d, $lt: next };
    } else {
      // Default: only future slots
      const from = fromStr ? new Date(fromStr) : new Date();
      from.setHours(0, 0, 0, 0);
      query.date = { $gte: from };
    }

    if (courtName) query.court_name = { $regex: courtName, $options: 'i' };
    if (availableOnly) query.is_available = true;

    const slots = await CourtAvailability.find(query)
      .sort({ date: 1, slot_start: 1 })
      .lean();

    return NextResponse.json({ success: true, data: slots }, { status: 200 });
  } catch (error) {
    console.error('GET /api/court/availability error:', error);
    return NextResponse.json({ success: false, message: 'Failed to fetch availability' }, { status: 500 });
  }
}

// POST /api/court/availability — court_staff creates a time slot
// Body: { date, court_name, court_room, slot_start, duration_hours? }
export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const token = request.headers.get('authorization')?.replace('Bearer ', '') ?? null;
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded || !['court_staff', 'admin'].includes(decoded.role))
      return NextResponse.json({ success: false, message: 'Only court staff can create availability slots' }, { status: 403 });

    const body = await request.json();
    const court_name   = sanitizeStr(body.court_name ?? '');
    const court_room   = sanitizeStr(body.court_room ?? '');
    const slot_start   = sanitizeStr(body.slot_start ?? '');
    const date         = sanitizeStr(body.date ?? '');
    const duration_hours = Number(body.duration_hours ?? 2);

    if (!date || !court_name || !court_room || !slot_start)
      return NextResponse.json({ success: false, message: 'date, court_name, court_room, slot_start are required.' }, { status: 400 });

    const timeErr = validateHHMM(slot_start);
    if (timeErr) return NextResponse.json({ success: false, message: timeErr }, { status: 400 });

    const courtNameErr = validateText(court_name, 'Court name', { min: 2, max: 150 });
    if (courtNameErr) return NextResponse.json({ success: false, message: courtNameErr }, { status: 400 });

    const courtRoomErr = validateText(court_room, 'Court room', { min: 1, max: 100 });
    if (courtRoomErr) return NextResponse.json({ success: false, message: courtRoomErr }, { status: 400 });

    if (isNaN(duration_hours) || duration_hours < 0.5 || duration_hours > 8)
      return NextResponse.json({ success: false, message: 'Duration must be between 0.5 and 8 hours.' }, { status: 400 });

    const slotDate = new Date(date);
    if (isNaN(slotDate.getTime()))
      return NextResponse.json({ success: false, message: 'Invalid date format.' }, { status: 400 });

    slotDate.setHours(0, 0, 0, 0);
    if (slotDate < new Date(new Date().setHours(0, 0, 0, 0)))
      return NextResponse.json({ success: false, message: 'Slot date must be today or in the future.' }, { status: 400 });

    const slot_end = computeSlotEnd(slot_start, duration_hours);

    const slot = await CourtAvailability.create({
      date: slotDate,
      court_name,
      court_room,
      slot_start,
      slot_end,
      duration_hours,
      is_available: true,
      created_by: new mongoose.Types.ObjectId(decoded.userId),
    });

    return NextResponse.json({ success: true, data: slot }, { status: 201 });
  } catch (error: any) {
    if (error.code === 11000)
      return NextResponse.json({ success: false, message: 'A slot already exists for that court/room/date/time' }, { status: 409 });
    console.error('POST /api/court/availability error:', error);
    return NextResponse.json({ success: false, message: 'Failed to create availability slot' }, { status: 500 });
  }
}
