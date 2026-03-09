import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import DutyAssignment from '@/models/DutyAssignment';
import EmergencyAlert from '@/models/EmergencyAlert';
import { POLICE_STATIONS } from '@/lib/policeStations';
import { verifyToken } from '@/lib/auth';

// Incident severity weight — higher = more dangerous
const INCIDENT_WEIGHT: Record<string, number> = {
  rape:             10,
  robbery:           8,
  kidnapping:        8,
  assault:           6,
  harassment:        5,
  traffic_accident:  3,
  vandalism:         2,
  other:             1,
};

// GET /api/safety/zones
// Returns all zone data for the Sri Lanka safety map:
//   - sos_clusters: SOS alerts grouped into ~1km grid cells with a risk colour
//   - high_risk_zones: active duty assignments flagged as high_risk_area
//   - recent_alerts: unresolved citizen SOS alerts (admin/police only)
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded) return NextResponse.json({ success: false, message: 'Invalid token' }, { status: 401 });

    // ── SOS clusters (last 180 days) ───────────────────────────────────────
    const since = new Date(Date.now() - 180 * 24 * 60 * 60 * 1000);
    const alerts = await EmergencyAlert.find({
      latitude:  { $exists: true, $ne: null },
      longitude: { $exists: true, $ne: null },
      createdAt: { $gte: since },
    })
      .select('latitude longitude incident_type')
      .lean();

    // Group into ~1 km grid cells (2 decimal places ≈ 1.1 km)
    const cellMap = new Map<string, {
      lat: number; lng: number;
      count: number;
      weight: number;
      incident_types: Set<string>;
    }>();

    for (const a of alerts) {
      const lat = typeof a.latitude === 'number' ? a.latitude : parseFloat(a.latitude as string);
      const lng = typeof a.longitude === 'number' ? a.longitude : parseFloat(a.longitude as string);
      if (isNaN(lat) || isNaN(lng)) continue;
      const key = `${lat.toFixed(2)}_${lng.toFixed(2)}`;
      if (!cellMap.has(key)) {
        cellMap.set(key, {
          lat: parseFloat(lat.toFixed(4)),
          lng: parseFloat(lng.toFixed(4)),
          count: 0,
          weight: 0,
          incident_types: new Set(),
        });
      }
      const cell = cellMap.get(key)!;
      cell.count++;
      const incidentType = (a.incident_type as string) || 'other';
      cell.weight += INCIDENT_WEIGHT[incidentType] ?? 1;
      cell.incident_types.add(incidentType);
    }

    const sos_clusters = Array.from(cellMap.values()).map((c) => ({
      lat: c.lat,
      lng: c.lng,
      count: c.count,
      weight: c.weight,
      incident_types: Array.from(c.incident_types),
      // danger: weight≥15 or count≥5, caution: weight≥5 or count≥2, safe otherwise
      risk_level: (c.weight >= 15 || c.count >= 5) ? 'danger'
                : (c.weight >= 5  || c.count >= 2) ? 'caution'
                : 'safe',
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

    // ── Police stations (always returned, for all authenticated roles) ───────
    const police_stations = POLICE_STATIONS.map((ps) => ({
      id: ps.id,
      name: ps.name,
      division: ps.division,
      lat: ps.lat,
      lng: ps.lng,
      phone_mobile: ps.phone_mobile,
      phone_office: ps.phone_office,
    }));

    return NextResponse.json({
      success: true,
      data: { sos_clusters, high_risk_zones, recent_alerts, police_stations },
    });
  } catch (error) {
    console.error('GET /api/safety/zones error:', error);
    return NextResponse.json({ success: false, message: 'Failed to fetch zone data' }, { status: 500 });
  }
}
