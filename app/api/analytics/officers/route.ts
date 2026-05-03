import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import Fine from '@/models/Fine';
import Complaint from '@/models/Complaint';
import CourtSchedule from '@/models/CourtSchedule';
import Verdict from '@/models/Verdict';
import AuditLog from '@/models/AuditLog';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

// Simple in-memory cache for analytics (1 hour TTL)
const analyticsCache = new Map<string, { data: any; timestamp: number }>();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

// GET /api/analytics/officers — get officer performance metrics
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
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json(
        { success: false, message: 'Permission denied. Only admins can access analytics' },
        { status: 403 }
      );
    }

    // Parse query parameters
    const { searchParams } = new URL(request.url);
    const officer_id = searchParams.get('officer_id') || '';
    const period = searchParams.get('period') || 'last_month';
    const start_date = searchParams.get('start_date') || '';
    const end_date = searchParams.get('end_date') || '';

    // Check cache
    const cacheKey = `analytics_${officer_id}_${period}_${start_date}_${end_date}`;
    const cached = analyticsCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
      return NextResponse.json(
        { success: true, data: cached.data, cached: true },
        { status: 200 }
      );
    }

    // Calculate date range (rolling windows so current data is always included)
    const now = new Date();
    let startDate = new Date(0); // epoch = all time default
    let endDate = now;

    if (period === 'last_month') {
      startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    } else if (period === 'last_quarter') {
      startDate = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    } else if (period === 'last_year') {
      startDate = new Date(now.getTime() - 365 * 24 * 60 * 60 * 1000);
    } else if (period === 'all_time') {
      startDate = new Date(0);
    } else if (period === 'custom' && start_date && end_date) {
      startDate = new Date(start_date);
      endDate = new Date(end_date);
    }

    // Get all officers or specific officer
    let officers;
    if (officer_id) {
      officers = await User.findById(officer_id);
      if (!officers || officers.role !== 'police') {
        return NextResponse.json(
          { success: false, message: 'Officer not found' },
          { status: 404 }
        );
      }
      officers = [officers];
    } else {
      officers = await User.find({ role: 'police' }).lean();
    }

    // Calculate metrics for each officer
    const analyticsData = await Promise.all(
      officers.map(async (officer: any) => {
        const officerId = new mongoose.Types.ObjectId(officer._id);

        // Get fines issued
        const fines = await Fine.find({
          officer_id: officerId,
          recorded_at: { $gte: startDate, $lte: endDate },
        }).lean();

        const totalFlines = fines.length;
        const totalFineAmount = fines.reduce((sum, fine) => sum + (fine.fine_amount || 0), 0);
        const avgFineAmount = totalFlines > 0 ? totalFineAmount / totalFlines : 0;

        // Get cases escalated to court (fines escalated to court)
        const casesEscalated = fines.filter((fine) => {
          return fine.status === 'escalated' || fine.status === 'appealed';
        }).length;

        // Get verdicts for officer's cases
        let verdictStats = { upheld: 0, dismissed: 0, reduced: 0, not_guilty: 0, total: 0 };
        let verdictTimeline: Record<string, any> = {};

        if (totalFlines > 0) {
          // Find court schedules for this officer
          const courtSchedules = await CourtSchedule.find({
            fine_id: { $in: fines.map((f) => f._id) },
          }).lean();

          if (courtSchedules.length > 0) {
            // Get verdicts for these schedules
            const verdicts = await Verdict.find({
              court_schedule_id: { $in: courtSchedules.map((cs) => cs._id) },
            }).lean();

            verdictStats.total = verdicts.length;
            verdictStats.upheld = verdicts.filter(
              (v) => ['guilty', 'settled', 'reduced_fine'].includes(v.verdict_type)
            ).length;
            verdictStats.dismissed = verdicts.filter((v) => v.verdict_type === 'dismissed').length;
            verdictStats.not_guilty = verdicts.filter((v) => v.verdict_type === 'not_guilty').length;
            verdictStats.reduced = verdicts.filter((v) => v.verdict_type === 'reduced_fine').length;

            // Build verdict timeline (by month)
            verdicts.forEach((v) => {
              const verdictDate = new Date(v.pronounced_at);
              const monthKey = verdictDate.toISOString().substring(0, 7); // YYYY-MM

              if (!verdictTimeline[monthKey]) {
                verdictTimeline[monthKey] = {
                  month: monthKey,
                  guilty: 0,
                  dismissed: 0,
                  reduced: 0,
                  not_guilty: 0,
                };
              }

              if (v.verdict_type === 'guilty') verdictTimeline[monthKey].guilty++;
              else if (v.verdict_type === 'dismissed') verdictTimeline[monthKey].dismissed++;
              else if (v.verdict_type === 'reduced_fine') verdictTimeline[monthKey].reduced++;
              else if (v.verdict_type === 'not_guilty') verdictTimeline[monthKey].not_guilty++;
            });
          }
        }

        // Get complaints against officer
        const complaints = await Complaint.find({
          against_officer_id: officerId,
          submitted_at: { $gte: startDate, $lte: endDate },
        }).lean();

        const totalComplaints = complaints.length;
        const resolvedComplaints = complaints.filter(
          (c) => c.status === 'resolved' || c.status === 'dismissed'
        ).length;
        const complaintResolutionRate =
          totalComplaints > 0 ? (resolvedComplaints / totalComplaints) * 100 : 0;

        // Average days to resolve
        let avgDaysToResolve = 0;
        const resolvedComplaintsList = complaints.filter((c) => c.resolved_at);
        if (resolvedComplaintsList.length > 0) {
          const totalDays = resolvedComplaintsList.reduce((sum, c) => {
            const submittedDate = new Date(c.submitted_at);
            const resolvedDate = new Date(c.resolved_at);
            const days = Math.floor((resolvedDate.getTime() - submittedDate.getTime()) / (1000 * 60 * 60 * 24));
            return sum + days;
          }, 0);
          avgDaysToResolve = Math.round(totalDays / resolvedComplaintsList.length);
        }

        // Complaints by type
        const complaintsByType: Record<string, number> = {
          misconduct: 0,
          wrongful_fine: 0,
          evidence_tampering: 0,
          procedural_violation: 0,
          corruption: 0,
          other: 0,
        };
        complaints.forEach((c) => {
          if (complaintsByType[c.complaint_type] !== undefined) {
            complaintsByType[c.complaint_type]++;
          }
        });

        // Calculate metrics
        const accuracyRate =
          verdictStats.total > 0 ? (verdictStats.upheld / verdictStats.total) * 100 : 0;
        const falseFinRate =
          totalFlines > 0 ? ((totalComplaints + verdictStats.dismissed) / totalFlines) * 100 : 0;
        const complaintRate = totalFlines > 0 ? (totalComplaints / totalFlines) * 100 : 0;

        // Violations specialization
        const violationCounts: Record<string, { name: string; count: number }> = {};
        fines.forEach((fine) => {
          const code = fine.violation_code;
          if (!code) return;
          if (!violationCounts[code]) {
            violationCounts[code] = {
              name: fine.violation_name || 'Unknown',
              count: 0,
            };
          }
          violationCounts[code].count++;
        });

        const topViolations = Object.entries(violationCounts)
          .sort((a, b) => b[1].count - a[1].count)
          .slice(0, 5)
          .map(([code, { name, count }]) => ({
            violation_code: code,
            violation_name: name,
            count,
            percentage: totalFlines > 0 ? (count / totalFlines) * 100 : 0,
          }));

        // Build fines by month
        const finesByMonth: Record<string, any> = {};
        fines.forEach((fine) => {
          const fineDate = new Date(fine.recorded_at);
          const monthKey = fineDate.toISOString().substring(0, 7); // YYYY-MM

          if (!finesByMonth[monthKey]) {
            finesByMonth[monthKey] = {
              month: monthKey,
              count: 0,
              amount: 0,
            };
          }

          finesByMonth[monthKey].count++;
          finesByMonth[monthKey].amount += fine.fine_amount || 0;
        });

        // Build complaints by month
        const complaintsByMonth: Record<string, any> = {};
        complaints.forEach((complaint) => {
          const complaintDate = new Date(complaint.submitted_at);
          const monthKey = complaintDate.toISOString().substring(0, 7); // YYYY-MM

          if (!complaintsByMonth[monthKey]) {
            complaintsByMonth[monthKey] = {
              month: monthKey,
              count: 0,
            };
          }

          complaintsByMonth[monthKey].count++;
        });

        // Trend analysis (compare last 3 months)
        const trendAccuracy = calculateTrend(
          Object.values(verdictTimeline).slice(-3),
          'accuracy'
        );

        return {
          officer_id: officer._id,
          officer_name: officer.name,
          department: officer.department || 'N/A',
          total_fines_issued: totalFlines,
          total_fine_amount: Math.round(totalFineAmount),
          average_fine_amount: Math.round(avgFineAmount),
          cases_escalated_to_court: casesEscalated,
          cases_resolved_in_court: verdictStats.total,
          verdicts_against_officer: verdictStats.dismissed + verdictStats.not_guilty,
          verdicts_for_officer: verdictStats.upheld,
          accuracy_rate: Math.round(accuracyRate * 100) / 100,
          false_fine_rate: Math.round(falseFinRate * 100) / 100,
          complaint_rate: Math.round(complaintRate * 100) / 100,
          total_complaints: totalComplaints,
          complaints_by_type: complaintsByType,
          complaint_resolution_rate: Math.round(complaintResolutionRate * 100) / 100,
          average_days_to_resolve: avgDaysToResolve,
          fines_by_month: Object.values(finesByMonth),
          complaints_by_month: Object.values(complaintsByMonth),
          verdict_timeline: Object.values(verdictTimeline),
          trend: trendAccuracy,
          top_violations: topViolations,
        };
      })
    );

    // Cache the result
    analyticsCache.set(cacheKey, {
      data: analyticsData,
      timestamp: Date.now(),
    });

    // Log access
    await new AuditLog({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      action: 'read',
      resource_type: 'user',
      resource_id: new mongoose.Types.ObjectId(decoded.userId),
      description: `Officer analytics accessed: period=${period}, officer_id=${officer_id || 'all'}`,
    }).save();

    return NextResponse.json(
      { success: true, data: analyticsData },
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/analytics/officers error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to fetch officer analytics',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// Helper function to calculate trend
function calculateTrend(
  verdictMonths: any[],
  metric: string
): 'improving' | 'stable' | 'declining' {
  if (verdictMonths.length < 2) return 'stable';

  const accuracies = verdictMonths.map((month) => {
    const total = month.guilty + month.dismissed + month.reduced + month.not_guilty;
    if (total === 0) return 0;
    return ((month.guilty + month.reduced) / total) * 100;
  });

  const firstHalf = accuracies.slice(0, Math.floor(accuracies.length / 2));
  const secondHalf = accuracies.slice(Math.floor(accuracies.length / 2));

  const firstAvg = firstHalf.reduce((a, b) => a + b, 0) / (firstHalf.length || 1);
  const secondAvg = secondHalf.reduce((a, b) => a + b, 0) / (secondHalf.length || 1);

  const diff = secondAvg - firstAvg;

  if (diff > 5) return 'improving';
  if (diff < -5) return 'declining';
  return 'stable';
}
