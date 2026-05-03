import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import CourtAvailability from '@/models/CourtAvailability';
import CourtSchedule from '@/models/CourtSchedule';
import Notification from '@/models/Notification';
import Vault from '@/models/Vault';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

// POST /api/court/schedules/book — citizen books an available slot
// Body: { vault_id (string vault_id), availability_id }
export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const token = request.headers.get('authorization')?.replace('Bearer ', '') ?? null;
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'user')
      return NextResponse.json({ success: false, message: 'Only citizens can book court slots' }, { status: 403 });

    const { vault_id, availability_id } = await request.json();
    if (!vault_id || !availability_id)
      return NextResponse.json({ success: false, message: 'vault_id and availability_id are required' }, { status: 400 });

    // Find vault
    const vault = await Vault.findOne({ vault_id }).populate('fine_id');
    if (!vault) return NextResponse.json({ success: false, message: 'Vault not found' }, { status: 404 });

    // Citizen must own this vault
    if (vault.citizen_id.toString() !== decoded.userId)
      return NextResponse.json({ success: false, message: 'Access denied' }, { status: 403 });

    // Vault must be escalated to court
    if (vault.status !== 'escalated_to_court')
      return NextResponse.json({ success: false, message: 'This case has not been escalated to court yet' }, { status: 400 });

    // Check no active hearing already exists for this vault
    const existing = await CourtSchedule.findOne({
      vault_id: vault._id,
      status: { $in: ['scheduled', 'in_progress'] },
    });
    if (existing)
      return NextResponse.json({ success: false, message: 'An active hearing already exists for this case' }, { status: 409 });

    // Find and lock the availability slot
    const slot = await CourtAvailability.findById(availability_id);
    if (!slot) return NextResponse.json({ success: false, message: 'Slot not found' }, { status: 404 });
    if (!slot.is_available)
      return NextResponse.json({ success: false, message: 'This slot is no longer available' }, { status: 409 });
    if (slot.date < new Date(new Date().setHours(0, 0, 0, 0)))
      return NextResponse.json({ success: false, message: 'Cannot book a slot in the past' }, { status: 400 });

    // Generate case number: CASE-<year>-<vaultId>
    const caseNumber = `CASE-${new Date().getFullYear()}-${vault.vault_id}`;

    // Create schedule (upsert logic: if a 'declined' schedule exists for this vault, reuse it)
    let schedule = await CourtSchedule.findOne({ vault_id: vault._id, status: 'declined' });

    if (schedule) {
      // Reschedule the declined hearing
      schedule.hearing_date  = slot.date;
      schedule.hearing_time  = slot.slot_start;
      schedule.duration_hours = slot.duration_hours;
      schedule.availability_id = slot._id as mongoose.Types.ObjectId;
      schedule.court_name    = slot.court_name;
      schedule.court_room    = slot.court_room;
      schedule.status        = 'scheduled';
      schedule.decline_reason = undefined;
      await schedule.save();
    } else {
      schedule = await CourtSchedule.create({
        vault_id:        vault._id,
        fine_id:         (vault.fine_id as any)._id,
        citizen_id:      new mongoose.Types.ObjectId(decoded.userId),
        hearing_date:    slot.date,
        hearing_time:    slot.slot_start,
        duration_hours:  slot.duration_hours,
        availability_id: slot._id,
        court_name:      slot.court_name,
        court_room:      slot.court_room,
        case_number:     caseNumber,
        hearing_type:    'initial',
        status:          'scheduled',
      });
    }

    // Mark slot as booked
    slot.is_available = false;
    slot.booked_schedule_id = schedule._id as mongoose.Types.ObjectId;
    await slot.save();

    // Notify citizen
    const hearingDateStr = slot.date.toLocaleDateString('en-LK', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
    await Notification.create({
      user_id:     new mongoose.Types.ObjectId(decoded.userId),
      type:        'hearing_scheduled',
      title:       'Court Hearing Confirmed',
      body:        `Your hearing is scheduled for ${hearingDateStr} at ${slot.slot_start} in ${slot.court_name}, ${slot.court_room}. Duration: ${slot.duration_hours} hour(s).`,
      schedule_id: schedule._id,
    });

    const populated = await CourtSchedule.findById(schedule._id)
      .populate('vault_id', 'vault_id status')
      .populate('fine_id', 'violation_name fine_amount')
      .populate('citizen_id', 'name email phone');

    return NextResponse.json({ success: true, message: 'Hearing booked successfully', data: populated }, { status: 201 });
  } catch (error) {
    console.error('POST /api/court/schedules/book error:', error);
    return NextResponse.json({ success: false, message: 'Failed to book hearing' }, { status: 500 });
  }
}
