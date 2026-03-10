import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import EmergencyAlert from '@/models/EmergencyAlert';
import Notification from '@/models/Notification';
import User from '@/models/User';
import { nearestStation } from '@/lib/policeStations';
import { verifyToken } from '@/lib/auth';
import { sanitizeStr, validateLatLng, validateText } from '@/lib/validate';
import mongoose from 'mongoose';

// POST /api/safety/emergency
// Citizen sends SOS. Finds nearest police station and creates an EmergencyAlert.
// Sends an in-app notification back to the citizen confirming the station.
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
    const { latitude, longitude, incident_type } = body;
    const description = sanitizeStr(body.description ?? '');

    const latLngErr = validateLatLng(latitude, longitude);
    if (latLngErr) return NextResponse.json({ success: false, message: latLngErr }, { status: 400 });

    if (description) {
      const descErr = validateText(description, 'Description', { max: 500 });
      if (descErr) return NextResponse.json({ success: false, message: descErr }, { status: 400 });
    }

    const VALID_INCIDENT_TYPES = ['robbery', 'rape', 'harassment', 'assault', 'traffic_accident', 'kidnapping', 'vandalism', 'other'];
    if (incident_type && !VALID_INCIDENT_TYPES.includes(incident_type)) {
      return NextResponse.json({ success: false, message: `Invalid incident type. Allowed: ${VALID_INCIDENT_TYPES.join(', ')}` }, { status: 400 });
    }
    const resolvedIncidentType = VALID_INCIDENT_TYPES.includes(incident_type) ? incident_type : 'other';

    // Rate-limit: citizen cannot have more than 1 active alert at a time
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

    // Citizen details
    const citizen = await User.findById(decoded.userId).lean() as any;
    const citizenName  = citizen?.name  ?? 'Citizen';
    const citizenPhone = citizen?.phone ?? undefined;

    // Find the nearest police station using haversine
    const station = nearestStation(latitude, longitude);

    // Create the alert — always dispatched since we always have a station
    const alert = await EmergencyAlert.create({
      citizen_id:    new mongoose.Types.ObjectId(decoded.userId),
      citizen_name:  citizenName,
      citizen_phone: citizenPhone,
      latitude,
      longitude,
      description: description || undefined,
      incident_type: resolvedIncidentType,
      status: 'dispatched',
      assigned_station_id:           station.id,
      assigned_station_name:         station.name,
      assigned_station_division:     station.division,
      assigned_station_phone_mobile: station.phone_mobile,
      assigned_station_phone_office: station.phone_office,
      assigned_station_dist_km:      station.distKm,
      dispatched_at: new Date(),
    });

    // Notify citizen with station details
    await Notification.create({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      type: 'emergency_dispatched',
      title: 'Emergency — Nearest Station Notified',
      body: `Your SOS has been routed to ${station.name} Police Station (${station.division} Division), approximately ${station.distKm} km from your location. Call them directly: ${station.phone_mobile}${station.phone_office ? ' / ' + station.phone_office : ''}.`,
      emergency_alert_id: alert._id as mongoose.Types.ObjectId,
    });

    // Notify all police officers assigned to the nearest station
    const stationOfficers = await User.find({ role: 'police', branch: station.name }).select('_id').lean() as any[];
    if (stationOfficers.length > 0) {
      const incidentLabel = resolvedIncidentType.replace(/_/g, ' ');
      await Notification.insertMany(
        stationOfficers.map(o => ({
          user_id: o._id,
          type: 'sos_received',
          title: `🚨 Emergency SOS — ${incidentLabel.toUpperCase()}`,
          body: `${citizenName} needs urgent help. Incident: ${incidentLabel}. ${body.description ? 'Details: ' + body.description : ''} Location approx. ${station.distKm} km from your station.`,
          emergency_alert_id: alert._id as mongoose.Types.ObjectId,
        }))
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: `Emergency alert sent. ${station.name} Police Station (${station.distKm} km away) has been notified.`,
        data: {
          alert_id: alert._id,
          status:   alert.status,
          assigned_station_name:         station.name,
          assigned_station_division:     station.division,
          assigned_station_phone_mobile: station.phone_mobile,
          assigned_station_phone_office: station.phone_office,
          assigned_station_dist_km:      station.distKm,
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
    const limit      = Math.min(parseInt(searchParams.get('limit') ?? '20'), 100);
    const status     = searchParams.get('status');
    const myStation  = searchParams.get('mystation') === 'true';

    let query: Record<string, unknown> = {};

    if (decoded.role === 'user') {
      query.citizen_id = new mongoose.Types.ObjectId(decoded.userId);
    } else if (!['admin', 'police'].includes(decoded.role)) {
      return NextResponse.json({ success: false, message: 'Permission denied' }, { status: 403 });
    }

    // Police officer requesting only their station's active alerts
    if (decoded.role === 'police' && myStation) {
      const officer = await User.findById(decoded.userId).select('branch').lean() as any;
      if (officer?.branch) {
        query.assigned_station_name = officer.branch;
      }
      // Default to active statuses when mystation=true
      if (!status) query.status = { $in: ['dispatched', 'attending'] };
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
