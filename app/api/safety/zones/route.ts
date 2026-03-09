import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Fine from '@/models/Fine';
import DutyAssignment from '@/models/DutyAssignment';
import EmergencyAlert from '@/models/EmergencyAlert';
import { verifyToken } from '@/lib/auth';

// GET /api/safety/zones
// Returns all zone data for the Sri Lanka safety map:
//   - fine_clusters: fines grouped into ~1km grid cells with a risk colour
//   - high_risk_zones: active duty assignments flagged as high_risk_area
//   - recent_alerts: unresolved citizen SOS alerts (admin/police only)
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded) return NextResponse.json({ success: false, message: 'Invalid token' }, { status: 401 });

    // ── Fine clusters (last 180 days) ──────────────────────────────────────
    const since = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);
    const fines = await Fine.find({
      latitude:  { $exists: true, $ne: null },
      longitude: { $exists: true, $ne: null },
      recorded_at: { $gte: since },
      is_deleted: { $ne: true },
    })
      .select('latitude longitude violation_name location_address')
      .lean();

    // Group into ~1 km grid cells (2 decimal places ≈ 1.1 km)
    const cellMap = new Map<string, {
      lat: number; lng: number;
      count: number;
      violation_names: Set<string>;
      location?: string;
    }>();

    for (const f of fines) {
      const lat = parseFloat(f.latitude as string);
      const lng = parseFloat(f.longitude as string);
      if (isNaN(lat) || isNaN(lng)) continue;
      const key = `${lat.toFixed(2)}_${lng.toFixed(2)}`;
      if (!cellMap.has(key)) {
        cellMap.set(key, {
          lat: parseFloat(lat.toFixed(4)),
          lng: parseFloat(lng.toFixed(4)),
          count: 0,
          violation_names: new Set(),
          location: (f.location_address as string) || undefined,
        });
      }
      const cell = cellMap.get(key)!;
      cell.count++;
      if (f.violation_name) cell.violation_names.add(f.violation_name as string);
    }

    const fine_clusters = Array.from(cellMap.values()).map((c) => ({
      lat: c.lat,
      lng: c.lng,
      count: c.count,
      location: c.location,
      violation_names: Array.from(c.violation_names).slice(0, 3),
      // danger ≥5, caution 2-4, safe 1
      risk_level: c.count >= 5 ? 'danger' : c.count >= 2 ? 'caution' : 'safe',
    }));

    // ── High-risk duty zones ────────────────────────────────────────────────
    const now = new Date();
    const rawDuty = await DutyAssignment.find({
      high_risk_area: true,
      latitude:  { $exists: true, $ne: null },
      longitude: { $exists: true, $ne: null },
      duty_start_time: { $lte: now },
      duty_end_time:   { $gte: now },
    })
      .select('duty_location latitude longitude officer_name officer_phone fines_in_area')
      .lean();

    const high_risk_zones = rawDuty
      .map((d) => ({
        lat: parseFloat(d.latitude as string),
        lng: parseFloat(d.longitude as string),
        name: d.duty_location as string,
        officer_name: d.officer_name as string,
        fines_in_area: d.fines_in_area as number,
      }))
      .filter((d) => !isNaN(d.lat) && !isNaN(d.lng));

    // ── Recent SOS alerts (non-citizen roles see locations; citizens see own) ─
    let recent_alerts: object[] = [];
    if (['admin', 'police', 'court_staff'].includes(decoded.role)) {
      const raw = await EmergencyAlert.find({
        status: { $in: ['pending', 'dispatched'] },
      })
        .select('latitude longitude status citizen_name citizen_phone createdAt')
        .sort({ createdAt: -1 })
        .limit(50)
        .lean();
      recent_alerts = raw.map((a) => ({
        lat: a.latitude,
        lng: a.longitude,
        status: a.status,
        citizen_name: a.citizen_name,
      }));
    }

    return NextResponse.json({
      success: true,
      data: { fine_clusters, high_risk_zones, recent_alerts },
    });
  } catch (error) {
    console.error('GET /api/safety/zones error:', error);
    return NextResponse.json({ success: false, message: 'Failed to fetch zone data' }, { status: 500 });
  }
}
