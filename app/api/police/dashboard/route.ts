import { NextRequest, NextResponse } from 'next/server';
import { getDashboardMetrics, getRecentFinesForDashboard } from '@/lib/dashboardStats';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const officerId = searchParams.get('officerId');

    if (!officerId || officerId === 'undefined') {
      console.error('Dashboard API: Missing or undefined officerId');
      return NextResponse.json(
        { error: 'Officer ID is required' },
        { status: 400 }
      );
    }

    // Fetch metrics and recent fines in parallel
    const [metrics, recentFines] = await Promise.all([
      getDashboardMetrics(officerId),
      getRecentFinesForDashboard(5, officerId),
    ]);

    return NextResponse.json(
      {
        success: true,
        metrics,
        recentFines,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('Dashboard API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch dashboard data' },
      { status: 500 }
    );
  }
}
