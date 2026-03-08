import connectDB from './db';
import Fine from '@/models/Fine';
import User from '@/models/User';
import mongoose from 'mongoose';

// Ensure User model is registered before using populate()
User;

// ── Sri Lankan Bounding Box filter (applied to ALL fine queries) ──
const GEO_FILTER = {
  latitude: { $gte: 5.0, $lte: 10.0 },
  longitude: { $gte: 79.0, $lte: 82.0 },
};

/**
 * Get accurate dashboard statistics for the current day
 */
export async function getTodayStats(officerId?: string) {
  try {
    await connectDB();

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);

    const endOfDay = new Date();
    endOfDay.setHours(23, 59, 59, 999);

    const query: any = {
      ...GEO_FILTER,
      recorded_at: {
        $gte: startOfDay,
        $lte: endOfDay,
      },
    };

    if (officerId) {
      query.officer_id = officerId;
    }

    const todayFines = await Fine.find(query).lean();
    const todayCount = todayFines.length;
    const todayAmount = todayFines.reduce((sum, fine) => sum + fine.fine_amount, 0);

    return {
      count: todayCount,
      amount: todayAmount,
    };
  } catch (error) {
    console.error('Error fetching today stats:', error);
    throw error;
  }
}

/**
 * Get accurate dashboard statistics for the current week (Monday to Sunday)
 */
export async function getWeekStats(officerId?: string) {
  try {
    await connectDB();

    // Get start of week (Monday)
    const now = new Date();
    const dayOfWeek = now.getDay();
    const diff = now.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1);
    const startOfWeek = new Date(now);
    startOfWeek.setDate(diff);
    startOfWeek.setHours(0, 0, 0, 0);

    // Get end of week (Sunday)
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(endOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);

    const query: any = {
      ...GEO_FILTER,
      recorded_at: {
        $gte: startOfWeek,
        $lte: endOfWeek,
      },
    };

    if (officerId) {
      query.officer_id = officerId;
    }

    const weekFines = await Fine.find(query).lean();
    const weekCount = weekFines.length;
    const weekAmount = weekFines.reduce((sum, fine) => sum + fine.fine_amount, 0);

    return {
      count: weekCount,
      amount: weekAmount,
    };
  } catch (error) {
    console.error('Error fetching week stats:', error);
    throw error;
  }
}

/**
 * Get total amount from all fines (or filtered by officer)
 */
export async function getTotalAmount(officerId?: string) {
  try {
    await connectDB();

    const query: any = { ...GEO_FILTER };

    if (officerId) {
      query.officer_id = officerId;
    }

    const allFines = await Fine.find(query).lean();
    const totalAmount = allFines.reduce((sum, fine) => sum + fine.fine_amount, 0);

    return {
      amount: totalAmount,
      count: allFines.length,
    };
  } catch (error) {
    console.error('Error fetching total amount:', error);
    throw error;
  }
}

/**
 * Get pending review fines (issued or pending status)
 */
export async function getPendingReviewCount(officerId?: string) {
  try {
    await connectDB();

    const query: any = {
      ...GEO_FILTER,
      $or: [{ status: 'issued' }, { status: 'pending' }],
    };

    if (officerId) {
      query.officer_id = officerId;
    }

    const pendingFines = await Fine.find(query).lean();

    return {
      count: pendingFines.length,
      fines: pendingFines,
    };
  } catch (error) {
    console.error('Error fetching pending review count:', error);
    throw error;
  }
}

/**
 * Get all dashboard metrics in a single call
 */
export async function getDashboardMetrics(officerId?: string) {
  try {
    const [todayStats, weekStats, totalAmount, pendingReview] = await Promise.all([
      getTodayStats(officerId),
      getWeekStats(officerId),
      getTotalAmount(officerId),
      getPendingReviewCount(officerId),
    ]);

    return {
      todayFines: todayStats.count,
      todayAmount: todayStats.amount,
      weekFines: weekStats.count,
      weekAmount: weekStats.amount,
      totalAmount: totalAmount.amount,
      totalFinesCount: totalAmount.count,
      pendingReview: pendingReview.count,
    };
  } catch (error) {
    console.error('Error fetching dashboard metrics:', error);
    throw error;
  }
}

/**
 * Get recent fines for display in dashboard
 */
export async function getRecentFinesForDashboard(limit: number = 5, officerId?: string) {
  try {
    await connectDB();

    const query: any = { ...GEO_FILTER };

    if (officerId) {
      query.officer_id = officerId;
    }

    const recentFines = await Fine.find(query)
      .select('vehicle_number violation_name fine_amount location_address createdAt status')
      .populate('officer_id', 'name badge_number')
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return recentFines;
  } catch (error) {
    console.error('Error fetching recent fines:', error);
    throw error;
  }
}
