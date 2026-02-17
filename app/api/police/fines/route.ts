import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Fine from '@/models/Fine';
import { verifyToken } from '@/lib/auth';
import { isValidViolationCode, getViolationName, getViolationAmount } from '@/lib/violationMapping';
import { checkAndSendIncidentWarning } from '@/lib/incidentWarningService';
import mongoose from 'mongoose';

export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json(
        { success: false, message: 'Invalid token' },
        { status: 401 }
      );
    }

    const searchParams = request.nextUrl.searchParams;
    const type = searchParams.get('type');
    const search = searchParams.get('search');

    let query: any = {};
    let fines;

    if (decoded.role === 'police') {
      // Convert userId string to ObjectId for querying
      const officerId = new mongoose.Types.ObjectId(decoded.userId);
      query.officer_id = officerId;
    } else if (decoded.role !== 'admin') {
      return NextResponse.json(
        { success: false, message: 'Permission denied' },
        { status: 403 }
      );
    }

    // Add search filter if provided
    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), 'i');
      query.$or = [
        { driver_name: searchRegex },
        { vehicle_number: searchRegex },
        { nic: searchRegex },
      ];
    }

    fines = await Fine.find(query)
      .sort({ recorded_at: -1 });

    return NextResponse.json({ success: true, fines }, { status: 200 });
  } catch (error) {
    console.error('GET /api/police/fines error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to fetch fines',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'police') {
      return NextResponse.json(
        { success: false, message: 'Only police officers can record fines' },
        { status: 403 }
      );
    }

    const body = await request.json();

    const {
      nic,
      driver_name,
      phone,
      vehicle_number,
      violation_id,
      fine_amount,
      latitude,
      longitude,
      location_address,
      description,
    } = body;

    // Validate required fields
    if (!nic || !driver_name || !phone || !vehicle_number) {
      return NextResponse.json(
        {
          success: false,
          message: 'Missing required fields: nic, driver_name, phone, vehicle_number',
        },
        { status: 400 }
      );
    }

    // Validate violation code
    if (!violation_id || !isValidViolationCode(violation_id)) {
      return NextResponse.json(
        {
          success: false,
          message: `Invalid or missing violation code: ${violation_id}`,
        },
        { status: 400 }
      );
    }

    // Get violation details from mapping
    const violationName = getViolationName(violation_id);
    const calculatedFineAmount = fine_amount || getViolationAmount(violation_id);

    // Convert userId string to ObjectId
    const officerId = new mongoose.Types.ObjectId(decoded.userId);

    const fine = new Fine({
      officer_id: officerId,
      nic,
      driver_name,
      phone,
      vehicle_number,
      violation_code: violation_id,
      violation_name: violationName,
      fine_amount: calculatedFineAmount,
      latitude: latitude || undefined,
      longitude: longitude || undefined,
      location_address: location_address || undefined,
      description: description || undefined,
    });

    await fine.save();

    // Check for incident warning (3 incidents in same month)
    const warningResult = await checkAndSendIncidentWarning(
      nic,
      phone,
      driver_name,
      violationName,
      vehicle_number
    );

    return NextResponse.json(
      {
        success: true,
        fine_id: fine._id,
        message: 'Fine recorded successfully',
        fine: fine,
        warning: warningResult.warned
          ? {
              triggered: true,
              incidentCount: warningResult.count,
              message:
                'Warning SMS sent to driver for 3rd incident this month',
            }
          : {
              triggered: false,
              incidentCount: warningResult.count,
            },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/police/fines error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to create fine',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
