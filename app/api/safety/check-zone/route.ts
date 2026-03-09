import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Fine from '@/models/Fine';
import DutyAssignment from '@/models/DutyAssignment';
import { verifyToken } from '@/lib/auth';

// Haversine formula — returns distance in km between two lat/lng points
function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// GET /api/safety/check-zone?lat=...&lng=...
// Returns risk level for a given location based on:
//   1. Fine density within 500 m radius (last 90 days)
//   2. Active duty-assignments flagged as high_risk_area within 1 km
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded) return NextResponse.json({ success: false, message: 'Invalid token' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const lat = parseFloat(searchParams.get('lat') ?? '');
    const lng = parseFloat(searchParams.get('lng') ?? '');

    if (isNaN(lat) || isNaN(lng)) {
      return NextResponse.json({ success: false, message: 'lat and lng query parameters are required' }, { status: 400 });
    }

    // --- Fine density check (500 m, last 90 days) ---
    const since90 = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
    const recentFines = await Fine.find({
      latitude: { $exists: true, $ne: null },
      longitude: { $exists: true, $ne: null },
      recorded_at: { $gte: since90 },
      is_deleted: { $ne: true },
    })
      .select('latitude longitude violation_name location_address')
      .lean();

    const nearbyFines = recentFines.filter((f) => {
      const fLat = parseFloat(f.latitude as string);
      const fLng = parseFloat(f.longitude as string);
      if (isNaN(fLat) || isNaN(fLng)) return false;
      return haversineKm(lat, lng, fLat, fLng) <= 0.5;
    });

    // --- High-risk duty assignments (1 km, currently on duty) ---
    const now = new Date();
    const dutyAssignments = await DutyAssignment.find({
      high_risk_area: true,
      latitude: { $exists: true, $ne: null },
      longitude: { $exists: true, $ne: null },
      duty_start_time: { $lte: now },
      duty_end_time:   { $gte: now },
    })
      .select('duty_location latitude longitude officer_name')
      .lean();

    const nearbyHighRiskDuty = dutyAssignments.filter((d) => {
      const dLat = parseFloat(d.latitude as string);
      const dLng = parseFloat(d.longitude as string);
      if (isNaN(dLat) || isNaN(dLng)) return false;
      return haversineKm(lat, lng, dLat, dLng) <= 1.0;
    });

    // --- Risk level determination ---
    // danger  : ≥5 fines nearby OR in active high-risk duty zone
    // caution : 2–4 fines nearby
    // safe    : 0–1 fines nearby, no high-risk flag
    let riskLevel: 'safe' | 'caution' | 'danger' = 'safe';
    const fineCount = nearbyFines.length;

    if (fineCount >= 5 || nearbyHighRiskDuty.length > 0) {
      riskLevel = 'danger';
    } else if (fineCount >= 2) {
      riskLevel = 'caution';
    }

    // Build a human-readable zone description
    const zoneLabels = [
      ...nearbyHighRiskDuty.map((d) => d.duty_location as string),
    ].filter(Boolean);

    const message =
      riskLevel === 'danger'
        ? `You are in a high-risk area. ${fineCount} violations recorded nearby recently.${nearbyHighRiskDuty.length ? ` Officers patrolling: ${zoneLabels.slice(0, 2).join(', ')}.` : ''}`
        : riskLevel === 'caution'
        ? `Caution: ${fineCount} violations recorded within 500 m in the last 90 days.`
        : 'Area looks safe. No unusual violation activity detected nearby.';

    return NextResponse.json({
      success: true,
      data: {
        risk_level: riskLevel,
        message,
        fine_count_nearby: fineCount,
        high_risk_duty_zones: nearbyHighRiskDuty.length,
        zone_labels: zoneLabels,
      },
    });
  } catch (error) {
    console.error('GET /api/safety/check-zone error:', error);
    return NextResponse.json({ success: false, message: 'Failed to check zone safety' }, { status: 500 });
  }
}
