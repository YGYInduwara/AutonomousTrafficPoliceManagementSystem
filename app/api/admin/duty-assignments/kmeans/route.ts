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

function clusterRadius(points: Point[], center: Point): number {
  if (points.length === 0) return 0;
  return Math.max(...points.map((p) => haversine(p, center)));
}

// Suggest how many officers a zone needs based on fine density and risk
function suggestOfficerCount(fineCount: number, highRisk: boolean): number {
  let base: number;
  if (fineCount <= 5)       base = 1;
  else if (fineCount <= 15) base = 2;
  else if (fineCount <= 30) base = 3;
  else if (fineCount <= 50) base = 4;
  else                      base = 5;
  return Math.min(base + (highRisk ? 1 : 0), 6);
}

// GET /api/admin/duty-assignments/kmeans?k=5&days=90
export async function GET(req: NextRequest) {
  try {
    const token = req.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { searchParams } = new URL(req.url);
    const k    = Math.max(1, Math.min(20, parseInt(searchParams.get('k')    || '5',  10)));
    const days = Math.max(1, Math.min(365, parseInt(searchParams.get('days') || '90', 10)));

    await connectDB();

    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    // ── 1. Fine locations ────────────────────────────────────────────────────
    const fines = await Fine.find({
      is_deleted:  { $ne: true },
      latitude:    { $exists: true, $ne: '' },
      longitude:   { $exists: true, $ne: '' },
      recorded_at: { $gte: since },
    })
      .select('latitude longitude')
      .lean();

    if (fines.length === 0) {
      return NextResponse.json({
        success: true, clusters: [], all_officers: [],
        total_fines_analyzed: 0, k, days_analyzed: days,
        message: 'No fine location data available for the selected period.',
      });
    }

    const points: Point[] = [];
    for (const f of fines) {
      const lat = parseFloat(f.latitude as string);
      const lng = parseFloat(f.longitude as string);
      if (!isNaN(lat) && !isNaN(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180) {
        points.push({ lat, lng });
      }
    }

    if (points.length === 0) {
      return NextResponse.json({
        success: true, clusters: [], all_officers: [],
        total_fines_analyzed: 0, k, days_analyzed: days,
        message: 'No valid coordinates found in fine records.',
      });
    }

    // ── 2. Officers + their historical duty centroids ────────────────────────
    const officers = await User.find({ role: 'police' })
      .select('_id name phone branch')
      .lean();

    // Past assignments with coordinates → compute per-officer centroid
    const pastDuties = await DutyAssignment.find({
      latitude:  { $exists: true, $ne: '' },
      longitude: { $exists: true, $ne: '' },
    })
      .select('officer_id latitude longitude')
      .lean();

    // Map: officerId → accumulated lat/lng sum + count
    const officerHistory = new Map<
      string,
      { latSum: number; lngSum: number; count: number }
    >();
    for (const d of pastDuties) {
      const lat = parseFloat(d.latitude as string);
      const lng = parseFloat(d.longitude as string);
      if (isNaN(lat) || isNaN(lng)) continue;
      const key = d.officer_id.toString();
      const prev = officerHistory.get(key) ?? { latSum: 0, lngSum: 0, count: 0 };
      officerHistory.set(key, {
        latSum: prev.latSum + lat,
        lngSum: prev.lngSum + lng,
        count: prev.count + 1,
      });
    }

    // Officer centroid (average past duty location)
    const officerCentroid = new Map<string, Point>();
    for (const [id, h] of officerHistory) {
      officerCentroid.set(id, { lat: h.latSum / h.count, lng: h.lngSum / h.count });
    }

    // ── 3. Run K-Means ───────────────────────────────────────────────────────
    const effectiveK = Math.min(k, points.length);
    const { assignments, centroids } = kMeans(points, effectiveK);

    const clusterPoints: Point[][] = Array.from({ length: effectiveK }, () => []);
    assignments.forEach((ci, i) => clusterPoints[ci].push(points[i]));

    const HIGH_RISK_THRESHOLD = 5;

    const clusters = centroids
      .map((center, i) => {
        const pts = clusterPoints[i];
        if (pts.length === 0) return null;

        const fineCount = pts.length;
        const highRisk  = fineCount > HIGH_RISK_THRESHOLD;
        const radius    = clusterRadius(pts, center);

        // Rank officers by distance from their duty centroid to this cluster center
        const rankedOfficers = officers
          .map((o) => {
            const oc = officerCentroid.get(o._id.toString());
            const distKm = oc ? haversine(center, oc) : null;
            return {
              _id:      o._id.toString(),
              name:     o.name,
              phone:    o.phone || '',
              branch:   (o as any).branch || 'Unassigned',
              distance_km: distKm !== null ? Math.round(distKm * 10) / 10 : null,
              has_history: distKm !== null,
            };
          })
          .sort((a, b) => {
            // Officers with history sort by distance ascending; rest alphabetically at end
            if (a.has_history && b.has_history) return (a.distance_km ?? 0) - (b.distance_km ?? 0);
            if (a.has_history) return -1;
            if (b.has_history) return  1;
            return a.name.localeCompare(b.name);
          });

        return {
          cluster_id:             i,
          center_lat:             Math.round(center.lat * 1e6) / 1e6,
          center_lng:             Math.round(center.lng * 1e6) / 1e6,
          fine_count:             fineCount,
          high_risk:              highRisk,
          radius_km:              Math.round(radius * 100) / 100,
          location_label:         `Zone ${i + 1} (${center.lat.toFixed(4)}°N, ${center.lng.toFixed(4)}°E)`,
          suggested_officer_count: suggestOfficerCount(fineCount, highRisk),
          nearest_officers:        rankedOfficers,
        };
      })
      .filter(Boolean)
      .sort((a, b) => b!.fine_count - a!.fine_count);

    // Re-label after sort
    clusters.forEach((c, i) => {
      c!.cluster_id     = i;
      c!.location_label = `Zone ${i + 1} (${c!.center_lat.toFixed(4)}°N, ${c!.center_lng.toFixed(4)}°E)`;
    });

    // All officers (for manual override fallback)
    const allOfficers = officers.map((o) => ({
      _id:    o._id.toString(),
      name:   o.name,
      phone:  o.phone || '',
      branch: (o as any).branch || 'Unassigned',
    }));

    return NextResponse.json({
      success: true,
      clusters,
      all_officers: allOfficers,
      total_fines_analyzed: points.length,
      k: effectiveK,
      days_analyzed: days,
    });
  } catch (error: any) {
    console.error('[kmeans] error:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
