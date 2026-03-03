import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import CourtSchedule from '@/models/CourtSchedule';
import Verdict from '@/models/Verdict';
import AuditLog from '@/models/AuditLog';
import Vault from '@/models/Vault';
import Fine from '@/models/Fine';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

// Ensure Mongoose models are registered for populate (prevents tree-shaking)
void Vault;
void Fine;
void User;

// GET /api/court/dashboard — get dashboard metrics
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
    if (!decoded || !['judge', 'court_staff', 'admin'].includes(decoded.role)) {
      return NextResponse.json(
        { success: false, message: 'Permission denied' },
        { status: 403 }
      );
    }

    // Parse optional judge_id filter (for court_staff viewing specific judge metrics)
    const { searchParams } = new URL(request.url);
    const filterJudgeId = searchParams.get('judge_id');

    // Determine which judge's cases to view
    let judgeId: mongoose.Types.ObjectId | null = null;
    if (filterJudgeId && (decoded.role === 'court_staff' || decoded.role === 'admin')) {
      judgeId = new mongoose.Types.ObjectId(filterJudgeId);
    } else if (decoded.role === 'judge') {
      judgeId = new mongoose.Types.ObjectId(decoded.userId);
    }

    // Build base query filter
    const scheduleQuery: any = judgeId ? { judge_id: judgeId } : {};
    const verdictQuery: any = judgeId ? { judge_id: judgeId } : {};

    // Fetch all court schedules for this judge/court
    const allSchedules = await CourtSchedule.find(scheduleQuery)
      .populate('vault_id', 'vault_id status')
      .populate('fine_id', 'driver_name vehicle_number violation_name fine_amount status')
      .populate('citizen_id', 'name email nic phone');

    // Fetch all verdicts for this judge/court
    const allVerdicts = await Verdict.find(verdictQuery).lean();

    // Calculate metrics
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

    // Total scheduled hearings (all time)
    const totalScheduled = allSchedules.length;

    // Pending hearings (scheduled for future, not yet completed/adjourned)
    const pendingHearings = allSchedules.filter(
      (s: any) => new Date(s.hearing_date) >= today && ['scheduled', 'in_progress'].includes(s.status)
    ).length;

    // Verdicts issued (count of verdicts)
    const verdictsIssued = allVerdicts.length;

    // Pending verdicts (schedules without corresponding verdict and status = in_progress/completed)
    const schedulesWithVerdicts = new Set(allVerdicts.map((v: any) => v.court_schedule_id.toString()));
    const pendingVerdicts = allSchedules.filter(
      (s: any) =>
        !schedulesWithVerdicts.has(s._id.toString()) &&
        ['in_progress', 'completed'].includes(s.status)
    ).length;

    // Calculate average resolution time (from scheduled to verdict issued)
    const resolvedSchedules = allSchedules.filter(
      (s: any) => schedulesWithVerdicts.has(s._id.toString()) && s.status !== 'scheduled'
    );

    let averageResolutionTime = '0 days';
    if (resolvedSchedules.length > 0) {
      const verdictsBySchedule = new Map(allVerdicts.map((v: any) => [v.court_schedule_id.toString(), v]));

      const resolutionTimes = resolvedSchedules.map((s: any) => {
        const verdict = verdictsBySchedule.get(s._id.toString());
        if (!verdict) return 0;

        const scheduledDate = new Date(s.hearing_date);
        const verdictDate = new Date(verdict.issued_at);
        const diffTime = Math.abs(verdictDate.getTime() - scheduledDate.getTime());
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        return diffDays;
      });

      const avgDays = Math.round(
        resolutionTimes.reduce((a, b) => a + b, 0) / resolutionTimes.length
      );
      averageResolutionTime = `${avgDays} days`;
    }

    // Get recent/upcoming cases (next 10 hearings)
    const recentCases = allSchedules
      .filter((s: any) => new Date(s.hearing_date) >= new Date(new Date().setDate(new Date().getDate() - 7)))
      .sort((a: any, b: any) => new Date(a.hearing_date).getTime() - new Date(b.hearing_date).getTime())
      .slice(0, 10)
      .map((s: any) => ({
        vault_id: s.vault_id?.vault_id || 'N/A',
        case_number: s.case_number,
        citizen_name: s.citizen_id?.name || 'Unknown',
        fine_amount: s.fine_id?.fine_amount || 0,
        violation: s.fine_id?.violation_name || 'N/A',
        hearing_date: s.hearing_date,
        status: s.status,
        has_verdict: schedulesWithVerdicts.has(s._id.toString()),
      }));

    // Get pending verdicts (schedules awaiting verdict)
    const pendingVerdictsList = allSchedules
      .filter((s: any) => !schedulesWithVerdicts.has(s._id.toString()) && ['in_progress', 'completed'].includes(s.status))
      .sort((a: any, b: any) => new Date(a.hearing_date).getTime() - new Date(b.hearing_date).getTime())
      .slice(0, 10)
      .map((s: any) => ({
        court_schedule_id: s._id,
        vault_id: s.vault_id?.vault_id || 'N/A',
        case_number: s.case_number,
        citizen_name: s.citizen_id?.name || 'Unknown',
        hearing_date: s.hearing_date,
        status: s.status,
      }));

    // Get case status breakdown
    const statusBreakdown = {
      scheduled: allSchedules.filter((s: any) => s.status === 'scheduled').length,
      in_progress: allSchedules.filter((s: any) => s.status === 'in_progress').length,
      adjourned: allSchedules.filter((s: any) => s.status === 'adjourned').length,
      completed: allSchedules.filter((s: any) => s.status === 'completed').length,
    };

    // Log audit
    await new AuditLog({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      action: 'read',
      resource_type: 'user',
      resource_id: new mongoose.Types.ObjectId(decoded.userId),
      description: `Court dashboard accessed by ${decoded.role}`,
    }).save();

    return NextResponse.json(
      {
        success: true,
        data: {
          metrics: {
            total_scheduled: totalScheduled,
            pending_hearings: pendingHearings,
            verdicts_issued: verdictsIssued,
            pending_verdicts: pendingVerdicts,
            average_resolution_time: averageResolutionTime,
          },
          status_breakdown: statusBreakdown,
          recent_cases: recentCases,
          pending_verdicts: pendingVerdictsList,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/court/dashboard error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to fetch dashboard metrics',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
