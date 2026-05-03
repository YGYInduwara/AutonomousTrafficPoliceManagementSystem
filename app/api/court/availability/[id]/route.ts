import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import CourtAvailability from '@/models/CourtAvailability';
import { verifyToken } from '@/lib/auth';

function computeSlotEnd(start: string, durationHours: number): string {
  const [h, m] = start.split(':').map(Number);
  const totalMin = h * 60 + m + durationHours * 60;
  return `${String(Math.floor(totalMin / 60)).padStart(2, '0')}:${String(totalMin % 60).padStart(2, '0')}`;
}

// PATCH /api/court/availability/[id] — extend duration (court staff only)
// Body: { duration_hours }
export async function PATCH(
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
      return NextResponse.json({ success: false, message: 'Only court staff can modify slots' }, { status: 403 });

    const slot = await CourtAvailability.findById(id);
    if (!slot) return NextResponse.json({ success: false, message: 'Slot not found' }, { status: 404 });

    const { duration_hours } = await request.json();
    if (!duration_hours || Number(duration_hours) < 1 || Number(duration_hours) > 8)
      return NextResponse.json({ success: false, message: 'duration_hours must be between 1 and 8' }, { status: 400 });

    slot.duration_hours = Number(duration_hours);
    slot.slot_end = computeSlotEnd(slot.slot_start, slot.duration_hours);
    await slot.save();

    return NextResponse.json({ success: true, data: slot }, { status: 200 });
  } catch (error) {
    console.error('PATCH /api/court/availability/[id] error:', error);
    return NextResponse.json({ success: false, message: 'Failed to update slot' }, { status: 500 });
  }
}

// DELETE /api/court/availability/[id] — remove an unbooked slot
export async function DELETE(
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
      return NextResponse.json({ success: false, message: 'Only court staff can delete slots' }, { status: 403 });

    const slot = await CourtAvailability.findById(id);
    if (!slot) return NextResponse.json({ success: false, message: 'Slot not found' }, { status: 404 });

    if (!slot.is_available)
      return NextResponse.json({ success: false, message: 'Cannot delete a booked slot. Decline the hearing first.' }, { status: 409 });

    await slot.deleteOne();
    return NextResponse.json({ success: true, message: 'Slot deleted' }, { status: 200 });
  } catch (error) {
    console.error('DELETE /api/court/availability/[id] error:', error);
    return NextResponse.json({ success: false, message: 'Failed to delete slot' }, { status: 500 });
  }
}
