import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import Fine from '@/models/Fine';
import DutyAssignment from '@/models/DutyAssignment';
import { verifyToken } from '@/lib/auth';
import { sanitizeStr, validateLatLng, validateText } from '@/lib/validate';

// GET all duty assignments
export async function GET(req: NextRequest) {
  try {
    const token = req.headers.get('authorization')?.replace('Bearer ', '');

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await connectDB();

    const assignments = await DutyAssignment.find()
      .populate('officer_id', 'name email phone')
      .sort({ createdAt: -1 });

    return NextResponse.json({
      success: true,
      assignments,
    });
  } catch (error: any) {
    console.error('Error fetching duty assignments:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to fetch assignments' },
      { status: 500 }
    );
  }
}

// POST - Create new duty assignment and send SMS
export async function POST(req: NextRequest) {
  try {
    const token = req.headers.get('authorization')?.replace('Bearer ', '');

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const body = await req.json();
    const {
      officer_id,
      duty_location,
      latitude,
      longitude,
      duty_start_time,
      duty_end_time,
    } = body;

    const duty_location_clean   = sanitizeStr(duty_location ?? '');
    const duty_start_time_clean = sanitizeStr(duty_start_time ?? '');
    const duty_end_time_clean   = sanitizeStr(duty_end_time ?? '');

    if (!officer_id || !duty_location_clean || !duty_start_time_clean || !duty_end_time_clean) {
      return NextResponse.json({ error: 'Officer, duty location, start time, and end time are required.' }, { status: 400 });
    }

    const locErr = validateText(duty_location_clean, 'Duty location', { min: 3, max: 300 });
    if (locErr) return NextResponse.json({ error: locErr }, { status: 400 });

    if (latitude !== undefined && longitude !== undefined) {
      const llErr = validateLatLng(latitude, longitude);
      if (llErr) return NextResponse.json({ error: llErr }, { status: 400 });
    }

    await connectDB();

    // Get officer details
    const officer = await User.findById(officer_id);
    if (!officer || officer.role !== 'police') {
      return NextResponse.json({ error: 'Officer not found' }, { status: 404 });
    }

    // Parse and validate dates
    const startDate = new Date(duty_start_time_clean);
    const endDate   = new Date(duty_end_time_clean);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
      return NextResponse.json({ error: 'Invalid date format for start or end time.' }, { status: 400 });
    }
    if (startDate >= endDate) {
      return NextResponse.json({ error: 'Duty start time must be before end time.' }, { status: 400 });
    }

    // Count fines in the area (using location_address for now)
    const finesInArea = await Fine.countDocuments({ location_address: duty_location_clean });

    // Determine if it's a high-risk area (more than 5 fines)
    const isHighRiskArea = finesInArea > 5;

    // Create SMS message
    const dutyStartFormatted = startDate.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    const dutyEndFormatted = endDate.toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });

    const smsMessage = `DUTY ASSIGNMENT:\nLocation: ${duty_location_clean}\nStart: ${dutyStartFormatted}\nEnd: ${dutyEndFormatted}${
      isHighRiskArea ? `\nHIGH-RISK AREA (${finesInArea} fines recorded)` : ''
    }`;

    // Create duty assignment
    const assignment = new DutyAssignment({
      officer_id,
      officer_name: officer.name,
      officer_phone: officer.phone,
      duty_location: duty_location_clean,
      latitude,
      longitude,
      duty_start_time: startDate,
      duty_end_time: endDate,
      high_risk_area: isHighRiskArea,
      fines_in_area: finesInArea,
      sms_message: smsMessage,
    });

    // Save assignment first
    const savedAssignment = await assignment.save();

    // Send SMS
    let smsSent = false;
    let smsResponse = '';

    if (officer.phone) {
      try {
        const smsResponse_data = await fetch(
          `${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/api/send-sms`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${token}`,
            },
            body: JSON.stringify({
              to: officer.phone,
              message: smsMessage,
            }),
          }
        );

        const smsData = await smsResponse_data.json();

        if (smsData.success) {
          smsSent = true;
          smsResponse = 'SMS sent successfully';

          // Update assignment with SMS status
          savedAssignment.sms_sent = true;
          savedAssignment.sms_sent_at = new Date();
          savedAssignment.sms_response = smsResponse;
          await savedAssignment.save();
        } else {
          smsResponse = smsData.message || 'Failed to send SMS';
        }
      } catch (smsError: any) {
        smsResponse = smsError.message || 'SMS service error';
        console.error('SMS Error:', smsResponse);
      }
    } else {
      smsResponse = 'Officer phone number not available';
    }

    return NextResponse.json({
      success: true,
      assignment: savedAssignment,
      sms: {
        sent: smsSent,
        message: smsMessage,
        response: smsResponse,
      },
    });
  } catch (error: any) {
    console.error('Error creating duty assignment:', error);
    return NextResponse.json(
      { error: error.message || 'Failed to create assignment' },
      { status: 500 }
    );
  }
}
