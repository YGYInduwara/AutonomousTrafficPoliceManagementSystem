import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import CourtSchedule from '@/models/CourtSchedule';
import Verdict from '@/models/Verdict';
import Fine from '@/models/Fine';
import Vault from '@/models/Vault';
import AuditLog from '@/models/AuditLog';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

// Ensure Mongoose models are registered for populate (prevents tree-shaking)
void Vault;
void User;

// Allowed verdict types
const VERDICT_TYPES = ['guilty', 'not_guilty', 'dismissed', 'settled', 'reduced_fine'];

// RBAC check for verdict operations
function canIssueVerdict(role: string): boolean {
  return ['judge', 'admin'].includes(role);
}

function canViewVerdicts(role: string): boolean {
  return ['judge', 'court_staff', 'admin'].includes(role);
}

// GET /api/court/verdicts — list verdicts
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
    if (!decoded || !canViewVerdicts(decoded.role)) {
      return NextResponse.json(
        { success: false, message: 'Permission denied' },
        { status: 403 }
      );
    }

    // Parse query parameters
    const { searchParams } = new URL(request.url);
    const vaultId = searchParams.get('vault_id');
    const judgeId = searchParams.get('judge_id');
    const verdictType = searchParams.get('verdict_type');
    const limit = Math.min(parseInt(searchParams.get('limit') || '50'), 100);
    const offset = parseInt(searchParams.get('offset') || '0');

    // Build query
    const query: any = {};
    if (vaultId) {
      query.$or = [{ vault_id: vaultId }, { vault_id: new mongoose.Types.ObjectId(vaultId) }];
    }
    if (judgeId) query.judge_id = new mongoose.Types.ObjectId(judgeId);
    if (verdictType) query.verdict_type = verdictType;

    // If judge (not court_staff/admin), filter to their verdicts
    if (decoded.role === 'judge') {
      query.judge_id = new mongoose.Types.ObjectId(decoded.userId);
    }

    // Fetch verdicts with related data
    const verdicts = await Verdict.find(query)
      .populate('court_schedule_id', 'case_number hearing_date hearing_time court_name status')
      .populate('vault_id', 'vault_id status')
      .populate('fine_id', 'driver_name vehicle_number violation_name fine_amount status')
      .populate('citizen_id', 'name email nic phone')
      .populate('judge_id', 'name email')
      .sort({ issued_at: -1 })
      .skip(offset)
      .limit(limit)
      .lean();

    const total = await Verdict.countDocuments(query);

    // Log audit
    await new AuditLog({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      action: 'read',
      resource_type: 'verdict',
      resource_id: new mongoose.Types.ObjectId(decoded.userId),
      description: `Verdicts list accessed by ${decoded.role}`,
    }).save();

    return NextResponse.json(
      {
        success: true,
        data: verdicts,
        total,
        limit,
        offset,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/court/verdicts error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to fetch verdicts',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// POST /api/court/verdicts — issue new verdict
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
    if (!decoded || !canIssueVerdict(decoded.role)) {
      return NextResponse.json(
        { success: false, message: 'Only judges can issue verdicts' },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      court_schedule_id,
      verdict_type,
      explanation,
      reduced_fine_amount,
      penalty_points,
      license_suspension_days,
      community_service_hours,
      is_appealable = true,
    } = body;

    // Validation
    if (!court_schedule_id || !verdict_type || !explanation) {
      return NextResponse.json(
        {
          success: false,
          message: 'Missing required fields: court_schedule_id, verdict_type, explanation',
        },
        { status: 400 }
      );
    }

    // Validate verdict type
    if (!VERDICT_TYPES.includes(verdict_type)) {
      return NextResponse.json(
        {
          success: false,
          message: `Invalid verdict type. Must be one of: ${VERDICT_TYPES.join(', ')}`,
        },
        { status: 400 }
      );
    }

    // Validate conditional required fields
    if (verdict_type === 'reduced_fine' && !reduced_fine_amount) {
      return NextResponse.json(
        { success: false, message: 'reduced_fine_amount is required for reduced_fine verdict' },
        { status: 400 }
      );
    }

    // Find court schedule
    const courtSchedule = await CourtSchedule.findById(court_schedule_id)
      .populate('vault_id')
      .populate('fine_id');

    if (!courtSchedule) {
      return NextResponse.json(
        { success: false, message: 'Court schedule not found' },
        { status: 404 }
      );
    }

    // Check court schedule status (should be in_progress or completed)
    if (!['in_progress', 'completed'].includes(courtSchedule.status)) {
      return NextResponse.json(
        {
          success: false,
          message: 'Verdict can only be issued for in_progress or completed hearings. Cannot issue verdict for adjourned cases.',
        },
        { status: 400 }
      );
    }

    // Get fine details
    const fine = await Fine.findById(courtSchedule.fine_id);
    if (!fine) {
      return NextResponse.json(
        { success: false, message: 'Fine not found' },
        { status: 404 }
      );
    }

    // Validate reduced fine amount
    if (reduced_fine_amount && reduced_fine_amount >= fine.fine_amount) {
      return NextResponse.json(
        {
          success: false,
          message: 'Reduced fine amount must be less than original fine amount',
        },
        { status: 400 }
      );
    }

    // Calculate appeal deadline (30 days from now)
    const appealDeadline = new Date();
    appealDeadline.setDate(appealDeadline.getDate() + 30);

    // Determine final fine amount
    let finalFineAmount = fine.fine_amount;
    if (verdict_type === 'reduced_fine') {
      finalFineAmount = reduced_fine_amount;
    } else if (verdict_type === 'not_guilty' || verdict_type === 'dismissed') {
      finalFineAmount = 0;
    }

    // Create verdict
    const verdict = new Verdict({
      court_schedule_id: new mongoose.Types.ObjectId(court_schedule_id),
      vault_id: courtSchedule.vault_id._id,
      fine_id: fine._id,
      citizen_id: courtSchedule.citizen_id,
      judge_id: new mongoose.Types.ObjectId(decoded.userId),
      verdict_type,
      explanation,
      final_fine_amount: finalFineAmount,
      reduced_fine_amount: verdict_type === 'reduced_fine' ? reduced_fine_amount : undefined,
      penalty_points,
      license_suspension_days,
      community_service_hours,
      is_appealable,
      appeal_deadline: is_appealable ? appealDeadline : undefined,
      issued_at: new Date(),
    });

    await verdict.save();

    // Update Fine status based on verdict type
    let newFineStatus = fine.status;
    if (['guilty', 'settled', 'reduced_fine'].includes(verdict_type)) {
      newFineStatus = 'appealed';
    } else if (['not_guilty', 'dismissed'].includes(verdict_type)) {
      newFineStatus = 'closed';
    }

    const fineChanges: Record<string, any> = {
      status: `${fine.status} → ${newFineStatus}`,
      appeal_deadline: is_appealable ? appealDeadline.toISOString() : undefined,
    };

    fine.status = newFineStatus;
    fine.appeal_deadline = is_appealable ? appealDeadline : undefined;
    if (verdict_type === 'reduced_fine') {
      fine.fine_amount = reduced_fine_amount;
      fineChanges['fine_amount'] = `${fine.fine_amount} → ${reduced_fine_amount}`;
    }
    await fine.save();

    // Create audit logs (2 entries: verdict created, fine updated)
    await Promise.all([
      new AuditLog({
        user_id: new mongoose.Types.ObjectId(decoded.userId),
        action: 'create',
        resource_type: 'verdict',
        resource_id: verdict._id,
        description: `Verdict issued: ${verdict_type} (case: ${courtSchedule.case_number})`,
        changes: {
          verdict_type,
          final_fine_amount: finalFineAmount,
          appeal_deadline: is_appealable ? appealDeadline.toISOString() : 'Not appealable',
        },
      }).save(),
      new AuditLog({
        user_id: new mongoose.Types.ObjectId(decoded.userId),
        action: 'update',
        resource_type: 'fine',
        resource_id: fine._id,
        description: `Fine status updated following verdict: ${verdict_type}`,
        changes: fineChanges,
      }).save(),
    ]);

    // Populate and return
    const populated = await Verdict.findById(verdict._id)
      .populate('court_schedule_id', 'case_number hearing_date hearing_time court_name')
      .populate('vault_id', 'vault_id status')
      .populate('fine_id', 'driver_name vehicle_number violation_name fine_amount')
      .populate('citizen_id', 'name email nic phone')
      .populate('judge_id', 'name email');

    return NextResponse.json(
      {
        success: true,
        message: 'Verdict issued successfully',
        data: populated,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/court/verdicts error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to issue verdict',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// GET /api/court/verdicts/:verdict_id — get verdict details
export async function OPTIONS(request: NextRequest) {
  // Handle pre-flight CORS requests
  return NextResponse.json({}, { status: 200 });
}
