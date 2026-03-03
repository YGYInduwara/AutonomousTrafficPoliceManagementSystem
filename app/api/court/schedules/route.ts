import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Vault from '@/models/Vault';
import CourtSchedule from '@/models/CourtSchedule';
import Fine from '@/models/Fine';
import AuditLog from '@/models/AuditLog';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

// Ensure Mongoose models are registered for populate (prevents tree-shaking)
void Fine;
void User;

// RBAC check for court operations
function hasCourtAccess(role: string): boolean {
  return ['judge', 'court_staff', 'admin'].includes(role);
}

// GET /api/court/schedules — list court hearing schedules
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded || !hasCourtAccess(decoded.role)) {
      return NextResponse.json(
        { success: false, message: 'Permission denied' },
        { status: 403 }
      );
    }

    // Parse query parameters
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const vaultId = searchParams.get('vault_id');
    const judgeId = searchParams.get('judge_id');
    const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 100);
    const offset = parseInt(searchParams.get('offset') || '0');

    // Build query
    const query: any = {};
    if (status) query.status = status;
    if (vaultId) {
      query.$or = [{ vault_id: vaultId }, { vault_id: new mongoose.Types.ObjectId(vaultId) }];
    }
    if (judgeId) query.judge_id = new mongoose.Types.ObjectId(judgeId);

    // If judge (not court_staff/admin), filter to their cases
    if (decoded.role === 'judge') {
      query.judge_id = new mongoose.Types.ObjectId(decoded.userId);
    }

    // Fetch schedules with related data
    const schedules = await CourtSchedule.find(query)
      .populate('vault_id', 'vault_id status citizen_decision')
      .populate('fine_id', 'driver_name vehicle_number violation_name fine_amount status')
      .populate('citizen_id', 'name email nic phone')
      .populate('judge_id', 'name email')
      .sort({ hearing_date: 1 })
      .skip(offset)
      .limit(limit)
      .lean();

    const total = await CourtSchedule.countDocuments(query);

    // Log audit
    await new AuditLog({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      action: 'read',
      resource_type: 'court_schedule',
      resource_id: new mongoose.Types.ObjectId(decoded.userId),
      description: `Court schedules list accessed by ${decoded.role}`,
    }).save();

    return NextResponse.json(
      {
        success: true,
        data: schedules,
        total,
        limit,
        offset,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/court/schedules error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to fetch court schedules',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// POST /api/court/schedules — create new court hearing schedule
export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded || !['court_staff', 'admin'].includes(decoded.role)) {
      return NextResponse.json(
        { success: false, message: 'Only court staff can create schedules' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      vault_id,
      hearing_date,
      hearing_time,
      court_name,
      case_number,
      hearing_type = 'initial',
      judge_id,
    } = body;

    // Validation
    if (!vault_id || !hearing_date || !hearing_time || !court_name || !case_number) {
      return NextResponse.json(
        {
          success: false,
          message: 'Missing required fields: vault_id, hearing_date, hearing_time, court_name, case_number',
        },
        { status: 400 }
      );
    }

    // Check hearing_date is in future
    const hearingDateTime = new Date(hearing_date);
    if (hearingDateTime < new Date()) {
      return NextResponse.json(
        { success: false, message: 'Hearing date must be in the future' },
        { status: 400 }
      );
    }

    // Find vault
    const query = mongoose.Types.ObjectId.isValid(vault_id)
      ? { $or: [{ vault_id }, { _id: vault_id }] }
      : { vault_id };

    const vault = await Vault.findOne(query).populate('fine_id');

    if (!vault) {
      return NextResponse.json(
        { success: false, message: 'Vault not found' },
        { status: 404 }
      );
    }

    // Check vault is escalated to court
    if (vault.status !== 'escalated_to_court') {
      return NextResponse.json(
        { success: false, message: 'Vault must be escalated to court before scheduling' },
        { status: 400 }
      );
    }

    // Check fine exists
    if (!vault.fine_id) {
      return NextResponse.json(
        { success: false, message: 'Fine not found for this vault' },
        { status: 404 }
      );
    }

    // Create court schedule
    const courtSchedule = new CourtSchedule({
      vault_id: vault._id,
      fine_id: vault.fine_id._id,
      citizen_id: vault.citizen_id,
      judge_id: judge_id ? new mongoose.Types.ObjectId(judge_id) : null,
      hearing_date: hearingDateTime,
      hearing_time,
      court_name,
      case_number,
      hearing_type,
      status: 'scheduled',
      created_by: new mongoose.Types.ObjectId(decoded.userId),
    });

    await courtSchedule.save();

    // Log audit
    await new AuditLog({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      action: 'create',
      resource_type: 'court_schedule',
      resource_id: courtSchedule._id,
      description: `Court hearing scheduled for case ${case_number} (vault: ${vault.vault_id})`,
    }).save();

    // Populate and return
    const populated = await CourtSchedule.findById(courtSchedule._id)
      .populate('vault_id', 'vault_id status')
      .populate('fine_id', 'driver_name vehicle_number violation_name fine_amount')
      .populate('citizen_id', 'name email nic phone')
      .populate('judge_id', 'name email');

    return NextResponse.json(
      {
        success: true,
        message: 'Court hearing scheduled successfully',
        data: populated,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/court/schedules error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to create court schedule',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// PATCH /api/court/schedules/:schedule_id — update court hearing schedule
export async function PATCH(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded || !['court_staff', 'admin'].includes(decoded.role)) {
      return NextResponse.json(
        { success: false, message: 'Only court staff can update schedules' },
        { status: 403 }
      );
    }

    // Extract schedule_id from URL
    const url = new URL(request.url);
    const scheduleId = url.pathname.split('/').pop();

    if (!scheduleId) {
      return NextResponse.json(
        { success: false, message: 'Schedule ID required' },
        { status: 400 }
      );
    }

    const body = await request.json();
    const {
      hearing_date,
      hearing_time,
      court_name,
      judge_id,
      status,
      adjournment_reason,
      next_hearing_date,
    } = body;

    // Find existing schedule
    const schedule = await CourtSchedule.findById(scheduleId);
    if (!schedule) {
      return NextResponse.json(
        { success: false, message: 'Schedule not found' },
        { status: 404 }
      );
    }

    // Validation for status transitions and required fields
    if (status === 'adjourned' && !next_hearing_date) {
      return NextResponse.json(
        { success: false, message: 'next_hearing_date is required when status is adjourned' },
        { status: 400 }
      );
    }

    if (next_hearing_date && new Date(next_hearing_date) <= new Date()) {
      return NextResponse.json(
        { success: false, message: 'next_hearing_date must be in the future' },
        { status: 400 }
      );
    }

    // Track changes for audit
    const changes: any = {};

    // Update allowed fields
    if (hearing_date !== undefined) {
      const newDate = new Date(hearing_date);
      if (newDate < new Date()) {
        return NextResponse.json(
          { success: false, message: 'Hearing date must be in the future' },
          { status: 400 }
        );
      }
      changes.hearing_date = `${schedule.hearing_date} → ${newDate}`;
      schedule.hearing_date = newDate;
    }

    if (hearing_time !== undefined) {
      changes.hearing_time = `${schedule.hearing_time} → ${hearing_time}`;
      schedule.hearing_time = hearing_time;
    }

    if (court_name !== undefined) {
      changes.court_name = `${schedule.court_name} → ${court_name}`;
      schedule.court_name = court_name;
    }

    if (judge_id !== undefined) {
      const newJudgeId = judge_id ? new mongoose.Types.ObjectId(judge_id) : null;
      changes.judge_id = `${schedule.judge_id?.toString()} → ${newJudgeId?.toString()}`;
      schedule.judge_id = newJudgeId;
    }

    if (status !== undefined) {
      changes.status = `${schedule.status} → ${status}`;
      schedule.status = status;
    }

    if (adjournment_reason !== undefined) {
      changes.adjournment_reason = adjournment_reason;
      schedule.adjournment_reason = adjournment_reason;
    }

    if (next_hearing_date !== undefined) {
      changes.next_hearing_date = next_hearing_date;
      schedule.next_hearing_date = new Date(next_hearing_date);
    }

    // Save updated schedule
    await schedule.save();

    // Log audit with changes
    await new AuditLog({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      action: 'update',
      resource_type: 'court_schedule',
      resource_id: schedule._id,
      description: `Court schedule ${schedule._id} updated`,
      changes,
    }).save();

    // Populate and return
    const updated = await CourtSchedule.findById(scheduleId)
      .populate('vault_id', 'vault_id status')
      .populate('fine_id', 'driver_name vehicle_number violation_name fine_amount')
      .populate('citizen_id', 'name email nic phone')
      .populate('judge_id', 'name email');

    return NextResponse.json(
      {
        success: true,
        message: 'Court schedule updated successfully',
        data: updated,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('PATCH /api/court/schedules error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to update court schedule',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
