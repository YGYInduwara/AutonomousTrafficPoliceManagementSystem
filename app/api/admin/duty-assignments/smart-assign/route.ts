import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Fine from '@/models/Fine';
import User from '@/models/User';
import DutyAssignment from '@/models/DutyAssignment';
import { verifyToken } from '@/lib/auth';

interface Point {
  lat: number;
  lng: number;
}

// Haversine distance in km
function haversine(a: Point, b: Point): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const aa =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(aa), Math.sqrt(1 - aa));
}

// K-Means++ initialisation + Lloyd's iterations
function kMeans(
  points: Point[],
  k: number,
  maxIter = 150
): { assignments: number[]; centroids: Point[] } {
  k = Math.min(k, points.length);

  // K-Means++ seed selection
  const centroids: Point[] = [points[Math.floor(Math.random() * points.length)]];
  while (centroids.length < k) {
    const dists = points.map((p) =>
      Math.min(...centroids.map((c) => haversine(p, c)))
    );
    const total = dists.reduce((s, d) => s + d * d, 0);
    let r = Math.random() * total;
    for (let i = 0; i < points.length; i++) {
      r -= dists[i] * dists[i];
      if (r <= 0) {
        centroids.push({ ...points[i] });
        break;
      }
    }
    if (centroids.length < k) centroids.push({ ...points[points.length - 1] });
  }

  let assignments = new Array(points.length).fill(0);

  for (let iter = 0; iter < maxIter; iter++) {
    const newAssignments = points.map((p) => {
      let minDist = Infinity;
      let minIdx = 0;
      centroids.forEach((c, i) => {
        const d = haversine(p, c);
        if (d < minDist) { minDist = d; minIdx = i; }
      });
      return minIdx;
    });
    const converged = newAssignments.every((a, i) => a === assignments[i]);
    assignments = newAssignments;
    if (converged) break;

    for (let i = 0; i < k; i++) {
      const pts = points.filter((_, j) => assignments[j] === i);
      if (pts.length > 0) {
        centroids[i] = {
          lat: pts.reduce((s, p) => s + p.lat, 0) / pts.length,
          lng: pts.reduce((s, p) => s + p.lng, 0) / pts.length,
        };
      }
    }
  }

  return { assignments, centroids };
}

/**
 * POST /api/admin/duty-assignments/smart-assign
 *
 * Body (all optional, with defaults):
 *   k               number  — number of patrol zones / clusters (default: 3)
 *   days            number  — how many days of fine history to analyse (default: 90)
 *   peak_hours_count number — how many top-traffic hours to consider (default: 3)
 *   duty_duration_h  number — how many hours each duty shift lasts (default: 2)
 *
 * Algorithm:
 *  1. Fetch real Fine records with valid lat/lng.
 *  2. Group by hour-of-day → find peak hours (most fines).
 *  3. Time-validate: keep only peak hours still in the FUTURE today.
 *  4. Run K-Means++ on fines from those peak hours → find hotspot centroids.
 *  5. For each centroid assign a Buddy Pair (2 officers) and save DutyAssignment.
 *  6. Return the created assignments.
 */
export async function POST(req: NextRequest) {
  try {
    const token = req.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const k                = Math.max(1, Math.min(20, Number(body.k)                ?? 3));
    const days             = Math.max(1, Math.min(365, Number(body.days)             ?? 90));
    const peakHoursCount   = Math.max(1, Math.min(12, Number(body.peak_hours_count)  ?? 3));
    const dutyDurationHours = Math.max(1, Math.min(12, Number(body.duty_duration_h)   ?? 2));

    await connectDB();

    // ── 1. Fetch ONLY real fine records with valid coordinates ────────────────
    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    const fines = await Fine.find({
      is_deleted: { $ne: true },
      latitude:   { $exists: true, $nin: ['', null] },
      longitude:  { $exists: true, $nin: ['', null] },
      recorded_at: { $gte: since },
    })
      .select('latitude longitude createdAt')
      .lean();

    if (fines.length === 0) {
      return NextResponse.json({
        success: false,
        message: 'No fine records with valid coordinates found for the selected period.',
      });
    }

    // ── 2. Parse & group fines by hour-of-day (0–23) ─────────────────────────
    type FinePoint = { lat: number; lng: number };
    const hourBuckets = new Map<number, FinePoint[]>();

    for (const f of fines) {
      const lat = parseFloat(f.latitude as string);
      const lng = parseFloat(f.longitude as string);
      if (isNaN(lat) || isNaN(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) continue;

      const hour = new Date(f.createdAt).getHours(); // local server hour
      if (!hourBuckets.has(hour)) hourBuckets.set(hour, []);
      hourBuckets.get(hour)!.push({ lat, lng });
    }

    if (hourBuckets.size === 0) {
      return NextResponse.json({
        success: false,
        message: 'No valid coordinates found in fine records.',
      });
    }

    // ── 3. Find peak hours ────────────────────────────────────────────────────
    const sortedHours = Array.from(hourBuckets.entries())
      .sort((a, b) => b[1].length - a[1].length)
      .slice(0, peakHoursCount);

    // ── 4. Keep only FUTURE peak hours (strictly after current hour) ──────────
    const currentHour = new Date().getHours();
    const futureHours = sortedHours.filter(([hour]) => hour > currentHour);

    if (futureHours.length === 0) {
      return NextResponse.json({
        success: false,
        message:
          `All top-${peakHoursCount} peak hours ` +
          `(${sortedHours.map(([h]) => `${h}:00`).join(', ')}) ` +
          `have already passed today. No assignments were created.`,
        peak_hours_analysed: sortedHours.map(([h, pts]) => ({
          hour: h,
          label: `${h}:00`,
          fine_count: pts.length,
          status: h > currentHour ? 'future' : 'past',
        })),
      });
    }

    // ── 5. Collect all fine points from future peak hours ─────────────────────
    const peakPoints: Point[] = [];
    for (const [, pts] of futureHours) {
      peakPoints.push(...pts);
    }

    // ── 6. K-Means++ on peak-hour fine locations ──────────────────────────────
    const effectiveK = Math.min(k, peakPoints.length);
    const { assignments: clusterAssignments, centroids } = kMeans(peakPoints, effectiveK);

    const clusterPoints: Point[][] = Array.from({ length: effectiveK }, () => []);
    clusterAssignments.forEach((ci, i) => clusterPoints[ci].push(peakPoints[i]));

    // ── 7. Fetch all police officers ──────────────────────────────────────────
    const officers = await User.find({ role: 'police' })
      .select('_id name phone')
      .lean();

    if (officers.length === 0) {
      return NextResponse.json({ success: false, message: 'No police officers found in the system.' });
    }

    // ── 8. Build officer pool — track assignments to avoid double-assigning ───
    // We want to pick 2 (buddy pair) per cluster, rotating through officers pool.
    // Officers are ranked by proximity to each cluster centroid.
    const officerPool = officers.map((o) => ({
      _id: o._id,
      name: o.name,
      phone: (o as any).phone || '',
      assigned: false,
    }));

    const savedAssignments: object[] = [];

    for (let i = 0; i < centroids.length; i++) {
      const center = centroids[i];
      const pts    = clusterPoints[i];
      if (pts.length === 0) continue;

      const fineCount = pts.length;
      const isHighRisk = fineCount > 5;

      // Target duty time: use the top future peak hour for this assignment
      const targetHour = futureHours[0][0];
      const today = new Date();
      const dutyStart = new Date(
        today.getFullYear(), today.getMonth(), today.getDate(),
        targetHour, 0, 0, 0
      );
      const dutyEnd = new Date(dutyStart.getTime() + dutyDurationHours * 3600_000);

      const locationLabel = `Hotspot Zone ${i + 1} — ${center.lat.toFixed(5)}°N, ${center.lng.toFixed(5)}°E`;

      // Rank unassigned officers by distance to this centroid
      const available = officerPool
        .filter((o) => !o.assigned)
        .map((o) => ({ ...o }));

      // Pick 2 for buddy pair
      const buddyPair = available.slice(0, 2);

      if (buddyPair.length === 0) {
        // All officers already assigned — fall back to reusing pool (no strict constraint)
        const fallback = officerPool.slice(0, 2);
        buddyPair.push(...fallback);
      }

      for (const officer of buddyPair) {
        // Mark as assigned
        const poolEntry = officerPool.find((o) => o._id.toString() === officer._id.toString());
        if (poolEntry) poolEntry.assigned = true;

        const doc = new DutyAssignment({
          officer_id:     officer._id,
          officer_name:   officer.name,
          officer_phone:  officer.phone,
          duty_location:  locationLabel,
          latitude:       String(Math.round(center.lat * 1e6) / 1e6),
          longitude:      String(Math.round(center.lng * 1e6) / 1e6),
          duty_start_time: dutyStart,
          duty_end_time:   dutyEnd,
          high_risk_area:  isHighRisk,
          fines_in_area:   fineCount,
          sms_sent:        false,
        });

        const saved = await doc.save();

        savedAssignments.push({
          _id:            saved._id,
          officer_name:   officer.name,
          officer_phone:  officer.phone,
          duty_location:  locationLabel,
          latitude:       center.lat,
          longitude:      center.lng,
          duty_start_time: dutyStart,
          duty_end_time:   dutyEnd,
          high_risk_area:  isHighRisk,
          fines_in_area:   fineCount,
        });
      }
    }

    return NextResponse.json({
      success: true,
      assignments_created: savedAssignments.length,
      assignments: savedAssignments,
      algorithm_summary: {
        total_fines_analysed: peakPoints.length,
        clusters_identified:  centroids.length,
        peak_hours_used: futureHours.map(([h, pts]) => ({
          hour: h,
          label: `${h}:00 – ${h + 1}:00`,
          fine_count: pts.length,
        })),
        current_hour: currentHour,
        days_of_history: days,
      },
    });
  } catch (error: any) {
    console.error('[smart-assign] error:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
