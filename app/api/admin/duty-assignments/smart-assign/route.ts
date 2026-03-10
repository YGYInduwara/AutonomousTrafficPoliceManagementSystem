import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Fine from '@/models/Fine';
import EmergencyAlert from '@/models/EmergencyAlert';
import User from '@/models/User';
import DutyAssignment from '@/models/DutyAssignment';
import Notification from '@/models/Notification';
import { verifyToken } from '@/lib/auth';

// ── Geometry helpers ────────────────────────────────────────────────────────
interface GeoPoint { lat: number; lng: number }

function haversineKm(a: GeoPoint, b: GeoPoint): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((a.lat * Math.PI) / 180) *
      Math.cos((b.lat * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

// ── K-Means++ ───────────────────────────────────────────────────────────────
function kMeans(
  points: GeoPoint[],
  k: number,
  maxIter = 200
): { assignments: number[]; centroids: GeoPoint[] } {
  k = Math.min(k, points.length);
  if (k === 0) return { assignments: [], centroids: [] };

  // K-Means++ initialisation
  const centroids: GeoPoint[] = [{ ...points[Math.floor(Math.random() * points.length)] }];
  while (centroids.length < k) {
    const dists = points.map(p => Math.min(...centroids.map(c => haversineKm(p, c))));
    const total = dists.reduce((s, d) => s + d * d, 0);
    let r = Math.random() * total;
    let pushed = false;
    for (let i = 0; i < points.length; i++) {
      r -= dists[i] * dists[i];
      if (r <= 0) { centroids.push({ ...points[i] }); pushed = true; break; }
    }
    if (!pushed) centroids.push({ ...points[points.length - 1] });
  }

  let assignments = new Array(points.length).fill(0);
  for (let iter = 0; iter < maxIter; iter++) {
    const next = points.map(p => {
      let minD = Infinity, minI = 0;
      centroids.forEach((c, i) => { const d = haversineKm(p, c); if (d < minD) { minD = d; minI = i; } });
      return minI;
    });
    const converged = next.every((a, i) => a === assignments[i]);
    assignments = next;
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

// ── Overlap check ────────────────────────────────────────────────────────────
function overlaps(s1: Date, e1: Date, s2: Date, e2: Date) { return s1 < e2 && s2 < e1; }

// ── SMS helper (calls send.lk directly) ─────────────────────────────────────
async function sendSMSDirect(phone: string, message: string) {
  const apiToken = process.env.SEND_LK_API_TOKEN;
  const senderId = process.env.SEND_LK_SENDER_ID;
  if (!apiToken || !senderId) return { success: false, reason: 'missing_env' };

  let recipient = phone.replace(/\s|-/g, '');
  if (recipient.startsWith('0')) recipient = '94' + recipient.slice(1);
  else if (!recipient.startsWith('94')) recipient = '94' + recipient;

  try {
    const res = await fetch('https://sms.send.lk/api/v3/sms/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ recipient, sender_id: senderId, message }),
    });
    const data = await res.json().catch(() => ({}));
    return { success: data?.status === 'success', data };
  } catch (e: any) {
    return { success: false, reason: e.message };
  }
}

// ── Main handler ─────────────────────────────────────────────────────────────
export async function POST(req: NextRequest) {
  try {
    const token = req.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await connectDB();

    const body = await req.json().catch(() => ({}));
    const k                 = Math.max(1, Math.min(15, Number(body.k)                  || 5));
    const days              = Math.max(7, Math.min(365, Number(body.days)               || 90));
    const sessionDurationH  = Math.max(1, Math.min(4,  Number(body.session_duration_h)  || 2));
    const MAX_SESSIONS      = 3;   // per officer per day
    const OFFICERS_PER_SESSION = 2;

    const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    // ── Step 1: Collect incident data ─────────────────────────────────────────
    const [fines, sosAlerts] = await Promise.all([
      Fine.find({
        is_deleted: { $ne: true },
        latitude:  { $exists: true, $nin: ['', null] },
        longitude: { $exists: true, $nin: ['', null] },
        createdAt: { $gte: since },
      }).select('latitude longitude createdAt').lean(),
      EmergencyAlert.find({ createdAt: { $gte: since } })
        .select('latitude longitude createdAt').lean(),
    ]);

    if (fines.length === 0 && sosAlerts.length === 0) {
      return NextResponse.json({ success: false, message: 'No incident data found in the selected period.' });
    }

    // ── Step 2: Build geo+time incident points ────────────────────────────────
    interface IncidentPoint { lat: number; lng: number; hour: number; weight: number; source: 'fine' | 'sos' }
    const allPoints: IncidentPoint[] = [];

    for (const f of fines) {
      const lat = parseFloat(f.latitude as string);
      const lng = parseFloat(f.longitude as string);
      if (isNaN(lat) || isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
      allPoints.push({ lat, lng, hour: new Date(f.createdAt).getHours(), weight: 1, source: 'fine' });
    }
    for (const s of sosAlerts) {
      const lat = Number(s.latitude);
      const lng = Number(s.longitude);
      if (isNaN(lat) || isNaN(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
      allPoints.push({ lat, lng, hour: new Date(s.createdAt).getHours(), weight: 2, source: 'sos' });
    }

    if (allPoints.length === 0) {
      return NextResponse.json({ success: false, message: 'No valid geographic coordinates found in incident records.' });
    }

    // ── Step 3: K-Means clustering ────────────────────────────────────────────
    const effectiveK = Math.min(k, allPoints.length);
    const { assignments, centroids } = kMeans(
      allPoints.map(p => ({ lat: p.lat, lng: p.lng })),
      effectiveK
    );

    interface ClusterInfo {
      centroid: GeoPoint;
      points: IncidentPoint[];
      peakHours: number[];   // top-3 hours by weighted count
      riskScore: number;
      finesCount: number;
      sosCount: number;
    }

    const clusters: ClusterInfo[] = centroids.map((centroid, ci) => {
      const pts = allPoints.filter((_, j) => assignments[j] === ci);
      const hourMap = new Map<number, number>();
      for (const p of pts) hourMap.set(p.hour, (hourMap.get(p.hour) || 0) + p.weight);
      const peakHours = Array.from(hourMap.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, MAX_SESSIONS)
        .map(([h]) => h);
      const finesCount = pts.filter(p => p.source === 'fine').length;
      const sosCount   = pts.filter(p => p.source === 'sos').length;
      return { centroid, points: pts, peakHours, riskScore: finesCount + sosCount * 2, finesCount, sosCount };
    });

    // Sort by risk descending
    clusters.sort((a, b) => b.riskScore - a.riskScore);

    // ── Step 4: Generate patrol sessions (for TOMORROW) ───────────────────────
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(0, 0, 0, 0);

    interface PatrolSession {
      clusterIdx: number;
      centroid: GeoPoint;
      startTime: Date;
      endTime: Date;
      riskScore: number;
      finesCount: number;
      sosCount: number;
      peakHour: number;
      locationLabel: string;
    }

    const sessions: PatrolSession[] = [];
    clusters.forEach((cluster, ci) => {
      cluster.peakHours.forEach(hour => {
        const startTime = new Date(tomorrow);
        startTime.setHours(hour, 0, 0, 0);
        const endTime = new Date(startTime.getTime() + sessionDurationH * 3_600_000);
        sessions.push({
          clusterIdx: ci,
          centroid: cluster.centroid,
          startTime,
          endTime,
          riskScore: cluster.riskScore,
          finesCount: cluster.finesCount,
          sosCount: cluster.sosCount,
          peakHour: hour,
          locationLabel: `Zone ${ci + 1} — Lat ${cluster.centroid.lat.toFixed(5)}, Lng ${cluster.centroid.lng.toFixed(5)}`,
        });
      });
    });
    sessions.sort((a, b) => b.riskScore - a.riskScore);

    // ── Step 5: Fetch officers ────────────────────────────────────────────────
    const officerDocs = (await User.find({ role: 'police' })
      .select('_id name phone').lean() as unknown) as { _id: any; name: string; phone?: string }[];

    if (officerDocs.length < OFFICERS_PER_SESSION) {
      return NextResponse.json({
        success: false,
        message: `At least ${OFFICERS_PER_SESSION} police officers are required to create buddy assignments.`,
      });
    }

    // ── Step 6: Assign buddy pairs with constraints ───────────────────────────
    // Track per-officer schedule for next day
    const officerSchedule   = new Map<string, { startTime: Date; endTime: Date }[]>();
    const officerSessionCount = new Map<string, number>();
    for (const o of officerDocs) {
      const id = o._id.toString();
      officerSchedule.set(id, []);
      officerSessionCount.set(id, 0);
    }

    interface AssignedSession extends PatrolSession {
      officer1: (typeof officerDocs)[0];
      officer2: (typeof officerDocs)[0];
    }

    const assignedSessions: AssignedSession[] = [];

    for (const session of sessions) {
      const available = officerDocs.filter(o => {
        const id = o._id.toString();
        if ((officerSessionCount.get(id) || 0) >= MAX_SESSIONS) return false;
        return !(officerSchedule.get(id) || []).some(s =>
          overlaps(s.startTime, s.endTime, session.startTime, session.endTime)
        );
      });

      if (available.length < OFFICERS_PER_SESSION) continue;

      // Pick officers with fewest current sessions first
      available.sort((a, b) =>
        (officerSessionCount.get(a._id.toString()) || 0) -
        (officerSessionCount.get(b._id.toString()) || 0)
      );

      const officer1 = available[0];
      const officer2 = available[1];

      for (const o of [officer1, officer2]) {
        const id = o._id.toString();
        officerSchedule.get(id)!.push({ startTime: session.startTime, endTime: session.endTime });
        officerSessionCount.set(id, (officerSessionCount.get(id) || 0) + 1);
      }

      assignedSessions.push({ ...session, officer1, officer2 });
    }

    if (assignedSessions.length === 0) {
      return NextResponse.json({
        success: false,
        message: 'Could not create any duty assignments. Check officer count and session constraints.',
        debug: {
          total_sessions_attempted: sessions.length,
          total_officers: officerDocs.length,
          total_clusters: clusters.length,
        },
      });
    }

    // ── Step 7: Save DutyAssignment records ───────────────────────────────────
    const savedIds: string[] = [];
    const sessionResults = [];

    for (const session of assignedSessions) {
      const { officer1, officer2 } = session;
      const isHighRisk = session.sosCount > 0 || session.riskScore > 5;

      const [doc1, doc2] = await Promise.all([
        new DutyAssignment({
          officer_id:          officer1._id,
          officer_name:        officer1.name,
          officer_phone:       (officer1 as any).phone || '',
          buddy_officer_id:    officer2._id,
          buddy_officer_name:  officer2.name,
          buddy_officer_phone: (officer2 as any).phone || '',
          duty_location:   session.locationLabel,
          latitude:        session.centroid.lat.toFixed(6),
          longitude:       session.centroid.lng.toFixed(6),
          duty_start_time: session.startTime,
          duty_end_time:   session.endTime,
          high_risk_area:  isHighRisk,
          fines_in_area:   session.finesCount,
          sos_in_area:     session.sosCount,
          session_number:  (officerSchedule.get(officer1._id.toString()) || []).length,
          sms_sent: false,
        }).save(),
        new DutyAssignment({
          officer_id:          officer2._id,
          officer_name:        officer2.name,
          officer_phone:       (officer2 as any).phone || '',
          buddy_officer_id:    officer1._id,
          buddy_officer_name:  officer1.name,
          buddy_officer_phone: (officer1 as any).phone || '',
          duty_location:   session.locationLabel,
          latitude:        session.centroid.lat.toFixed(6),
          longitude:       session.centroid.lng.toFixed(6),
          duty_start_time: session.startTime,
          duty_end_time:   session.endTime,
          high_risk_area:  isHighRisk,
          fines_in_area:   session.finesCount,
          sos_in_area:     session.sosCount,
          session_number:  (officerSchedule.get(officer2._id.toString()) || []).length,
          sms_sent: false,
        }).save(),
      ]);

      savedIds.push(doc1._id.toString(), doc2._id.toString());
      sessionResults.push({
        location: session.locationLabel,
        latitude: session.centroid.lat,
        longitude: session.centroid.lng,
        start_time: session.startTime,
        end_time: session.endTime,
        officer1: { id: officer1._id, name: officer1.name, phone: (officer1 as any).phone },
        officer2: { id: officer2._id, name: officer2.name, phone: (officer2 as any).phone },
        risk_score: session.riskScore,
        fines_count: session.finesCount,
        sos_count: session.sosCount,
        high_risk: isHighRisk,
      });
    }

    // ── Step 8: Notifications ─────────────────────────────────────────────────
    const notifDocs = [];
    for (const session of assignedSessions) {
      const dateStr  = session.startTime.toLocaleDateString('en-LK', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      const startStr = session.startTime.toLocaleTimeString('en-LK', { hour: '2-digit', minute: '2-digit' });
      const endStr   = session.endTime.toLocaleTimeString('en-LK', { hour: '2-digit', minute: '2-digit' });

      for (const [officer, buddy] of [[session.officer1, session.officer2], [session.officer2, session.officer1]] as const) {
        notifDocs.push({
          user_id: officer._id,
          type: 'duty_assigned',
          title: 'Patrol Duty Assigned',
          body: `Patrol duty assigned at ${session.locationLabel} on ${dateStr}, ${startStr}–${endStr}. Your partner: ${buddy.name}.`,
          is_read: false,
        });
      }
    }
    if (notifDocs.length > 0) {
      await Notification.insertMany(notifDocs).catch(e => console.error('[smart-assign] notifications error:', e));
    }

    // ── Step 9: SMS ───────────────────────────────────────────────────────────
    const smsResults: { officer: string; success: boolean }[] = [];

    const smsPromises = assignedSessions.flatMap(session => {
      const dateStr  = session.startTime.toLocaleDateString('en-LK', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
      const startStr = session.startTime.toLocaleTimeString('en-LK', { hour: '2-digit', minute: '2-digit' });
      const endStr   = session.endTime.toLocaleTimeString('en-LK', { hour: '2-digit', minute: '2-digit' });
      const riskTag  = session.sosCount > 0 || session.riskScore > 5 ? 'HIGH RISK' : 'NORMAL';

      return [session.officer1, session.officer2].map(async (officer, idx) => {
        const buddy = idx === 0 ? session.officer2 : session.officer1;
        const phone = (officer as any).phone;
        if (!phone) return;

        const msg =
          `ATPMS PATROL DUTY\n` +
          `Date: ${dateStr}\n` +
          `Time: ${startStr} - ${endStr}\n` +
          `Zone: ${session.locationLabel}\n` +
          `Partner: ${buddy.name} | ${(buddy as any).phone || 'N/A'}\n` +
          `Risk: ${riskTag}\n` +
          `Please report on time. Stay safe.`;

        const result = await sendSMSDirect(phone, msg);
        smsResults.push({ officer: officer.name, success: result.success });
      });
    });

    await Promise.allSettled(smsPromises);

    // Mark SMS sent
    await DutyAssignment.updateMany(
      { _id: { $in: savedIds } },
      { sms_sent: true, sms_sent_at: new Date(), notification_sent: true }
    ).catch(() => {});

    // ── Response ─────────────────────────────────────────────────────────────
    return NextResponse.json({
      success: true,
      assignments_created: savedIds.length,
      sessions_created:    assignedSessions.length,
      sessions:            sessionResults,
      algorithm_summary: {
        fines_analysed: fines.length,
        sos_analysed:   sosAlerts.length,
        total_incidents: allPoints.length,
        clusters_found:  clusters.length,
        sessions_generated: sessions.length,
        sessions_assigned:  assignedSessions.length,
        patrol_date:     tomorrow.toDateString(),
        days_of_history: days,
        officers_available: officerDocs.length,
      },
      sms_results: smsResults,
    });
  } catch (error: any) {
    console.error('[smart-assign] error:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
