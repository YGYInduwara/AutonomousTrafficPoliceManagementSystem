import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Fine from '@/models/Fine';
import mongoose from 'mongoose';

export async function GET(request: NextRequest) {
  try {
    await connectDB();

    // ── 1. Extract officerId ──
    const { searchParams } = new URL(request.url);
    const officerId = searchParams.get('officerId');

    if (!officerId || officerId === 'undefined') {
      return NextResponse.json(
        { success: false, error: 'Officer ID is required' },
        { status: 400 },
      );
    }

    const officerObjectId = new mongoose.Types.ObjectId(officerId);

    // ── 2. Date Boundaries ──
    const now = new Date();

    // Start of today: 00:00:00.000
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    // Start of week (Monday 00:00:00.000)
    const dayOfWeek = now.getDay(); // 0 = Sunday, 1 = Monday …
    const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const startOfWeek = new Date(now);
    startOfWeek.setDate(now.getDate() + diffToMonday);
    startOfWeek.setHours(0, 0, 0, 0);

    // ── 3. Build base filter (only non-deleted fines for this officer) ──
    const baseFilter = {
      officer_id: officerObjectId,
      $or: [{ is_deleted: false }, { is_deleted: { $exists: false } }],
    };

    // ── 4. Run all queries in parallel ──
    const [todayCount, thisWeekCount, revenueResult, pendingCount, recentFines] =
      await Promise.all([
        // Today's fines count
        Fine.countDocuments({
          ...baseFilter,
          createdAt: { $gte: startOfToday },
        }),

        // This week's fines count
        Fine.countDocuments({
          ...baseFilter,
          createdAt: { $gte: startOfWeek },
        }),

        // Total revenue (sum of fine_amount for this officer)
        Fine.aggregate([
          { $match: baseFilter },
          {
            $group: {
              _id: null,
              totalRevenue: { $sum: '$fine_amount' },
            },
          },
        ]),

        // Pending fines count (status is 'pending' or 'issued')
        Fine.countDocuments({
          ...baseFilter,
          status: { $in: ['pending', 'issued'] },
        }),

        // Recent 5 fines
        Fine.find(baseFilter)
          .select('vehicle_number violation_name fine_amount createdAt status')
          .sort({ createdAt: -1 })
          .limit(5)
          .lean(),
      ]);

    const totalRevenue =
      revenueResult.length > 0 ? revenueResult[0].totalRevenue : 0;

    // ── 5. Map recent fines to the shape the frontend expects ──
    const mappedRecentFines = recentFines.map((fine: any) => ({
      _id: fine._id,
      vehicleNumber: fine.vehicle_number,
      violationType: fine.violation_name ?? 'N/A',
      amount: fine.fine_amount,
      createdAt: fine.createdAt,
      status: fine.status,
    }));

    // ── 6. Return the exact JSON structure the frontend expects ──
    return NextResponse.json(
      {
        success: true,
        stats: {
          today: todayCount,
          thisWeek: thisWeekCount,
          totalRevenue,
          pending: pendingCount,
        },
        recentFines: mappedRecentFines,
      },
      { status: 200 },
    );
  } catch (error: any) {
    console.error('Dashboard API error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to fetch dashboard data' },
      { status: 500 },
    );
  }
}
