import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import EmergencyAlert from '@/models/EmergencyAlert';
import DutyAssignment from '@/models/DutyAssignment';
import Notification from '@/models/Notification';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

// Haversine — km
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

// POST /api/safety/emergency
// Citizen sends SOS. Finds nearest on-duty officer and creates an EmergencyAlert.
// Also pushes in-app notifications to both the citizen and the officer.
export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded) return NextResponse.json({ success: false, message: 'Invalid token' }, { status: 401 });

    if (decoded.role !== 'user') {
      return NextResponse.json({ success: false, message: 'Only citizens can send emergency alerts' }, { status: 403 });
    }

    const body = await request.json();
    const { latitude, longitude, description } = body;

    if (typeof latitude !== 'number' || typeof longitude !== 'number') {
      return NextResponse.json({ success: false, message: 'latitude and longitude are required numbers' }, { status: 400 });
    }

    // Rate-limit: citizen cannot have more than 1 pending/dispatched alert at a time
    const existing = await EmergencyAlert.findOne({
      citizen_id: new mongoose.Types.ObjectId(decoded.userId),
      status: { $in: ['pending', 'dispatched'] },
    });
    if (existing) {
      return NextResponse.json(
        { success: false, message: 'You already have an active emergency alert. Please wait for it to be resolved.' },
        { status: 429 }
      );
    }

    // Fetch actor details
    const citizen = await User.findById(decoded.userId).lean() as any;
    const citizenName  = citizen?.name ?? 'Citizen';
    const citizenPhone = citizen?.phone ?? undefined;

    // --- Find nearest on-duty officer ---
    const now = new Date();
    const onDutyAssignments = await DutyAssignment.find({
      duty_start_time: { $lte: now },
      duty_end_time:   { $gte: now },
      latitude:  { $exists: true, $ne: null },
      longitude: { $exists: true, $ne: null },
    }).lean();

    // Sort by distance to citizen
    const sorted = onDutyAssignments
      .map((d) => ({
        ...d,
        distKm: haversineKm(
          latitude,
          longitude,
          parseFloat(d.latitude as string),
          parseFloat(d.longitude as string)
        ),
      }))
      .filter((d) => !isNaN(d.distKm))
      .sort((a, b) => a.distKm - b.distKm);

    const nearest = sorted[0] ?? null;

    // Create the alert
    const alert = await EmergencyAlert.create({
      citizen_id:    new mongoose.Types.ObjectId(decoded.userId),
      citizen_name:  citizenName,
      citizen_phone: citizenPhone,
      latitude,
      longitude,
      description: description || undefined,
      status: nearest ? 'dispatched' : 'pending',
      assigned_officer_id:   nearest ? nearest.officer_id : undefined,
      assigned_officer_name: nearest ? nearest.officer_name : undefined,
      assigned_officer_phone: nearest ? nearest.officer_phone : undefined,
      dispatched_at: nearest ? new Date() : undefined,
    });

    // Notify citizen
    await Notification.create({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      type: 'emergency_dispatched',
      title: nearest ? 'Emergency — Officer Dispatched' : 'Emergency — Alert Pending',
      body: nearest
        ? `Your SOS has been received. Officer ${nearest.officer_name} has been notified and is nearest to you (${nearest.distKm.toFixed(1)} km away).`
        : 'Your SOS alert has been logged. No on-duty officer with a known location was found at this moment. Please call 119.',
      emergency_alert_id: alert._id as mongoose.Types.ObjectId,
    });

    // Notify the officer if found
    if (nearest) {
      await Notification.create({
        user_id: nearest.officer_id,
        type: 'sos_received',
        title: 'EMERGENCY — Citizen SOS',
        body: `Citizen ${citizenName} has sent an SOS at coordinates (${latitude.toFixed(5)}, ${longitude.toFixed(5)})${description ? ': ' + description : ''}. Please respond immediately.`,
        emergency_alert_id: alert._id as mongoose.Types.ObjectId,
      });
    }

    return NextResponse.json(
      {
        success: true,
        message: nearest
          ? `Emergency alert sent. Officer ${nearest.officer_name} has been notified.`
          : 'Emergency alert logged. No nearby on-duty officer found. Please call 119.',
        data: {
          alert_id: alert._id,
          status: alert.status,
          assigned_officer_name: alert.assigned_officer_name,
          assigned_officer_phone: alert.assigned_officer_phone,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/safety/emergency error:', error);
    return NextResponse.json({ success: false, message: 'Failed to send emergency alert' }, { status: 500 });
  }
}

// GET /api/safety/emergency — list citizen's own alerts (or all alerts for police/admin)
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded) return NextResponse.json({ success: false, message: 'Invalid token' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const limit  = Math.min(parseInt(searchParams.get('limit') ?? '20'), 100);
    const status = searchParams.get('status');

    let query: Record<string, unknown> = {};

    if (decoded.role === 'user') {
      // Citizens see only their own alerts
      query.citizen_id = new mongoose.Types.ObjectId(decoded.userId);
    } else if (decoded.role === 'police') {
      // Officers see alerts assigned to them
      query.assigned_officer_id = new mongoose.Types.ObjectId(decoded.userId);
    } else if (!['admin', 'court_staff'].includes(decoded.role)) {
      return NextResponse.json({ success: false, message: 'Permission denied' }, { status: 403 });
    }

    if (status) query.status = status;

    const alerts = await EmergencyAlert.find(query)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return NextResponse.json({ success: true, data: alerts });
  } catch (error) {
    console.error('GET /api/safety/emergency error:', error);
    return NextResponse.json({ success: false, message: 'Failed to fetch alerts' }, { status: 500 });
  }
}
