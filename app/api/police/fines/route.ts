import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Fine from '@/models/Fine';
import Vault from '@/models/Vault';
import AuditLog from '@/models/AuditLog';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import { isValidViolationCode, getViolationName, getViolationAmount } from '@/lib/violationMapping';
import { checkAndSendIncidentWarning } from '@/lib/incidentWarningService';
import mongoose from 'mongoose';
import { v4 as uuidv4 } from 'uuid';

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
    const officerIdParam = searchParams.get('officerId');

    let query: any = {};

    if (officerIdParam) {
      // Explicit officerId from URL → show only that officer's fines
      query.officer_id = new mongoose.Types.ObjectId(officerIdParam);
    } else if (decoded.role === 'police') {
      // Fallback: no officerId param but token is police → use token's userId
      query.officer_id = new mongoose.Types.ObjectId(decoded.userId);
    } else if (decoded.role !== 'admin') {
      return NextResponse.json(
        { success: false, message: 'Permission denied' },
        { status: 403 }
      );
    }
    // Admin without officerId → query stays {}, fetches ALL fines

    // Add search filter if provided
    if (search && search.trim()) {
      const searchRegex = new RegExp(search.trim(), 'i');
      query.$or = [
        { driver_name: searchRegex },
        { vehicle_number: searchRegex },
        { nic: searchRegex },
      ];
    }

    const fines = await Fine.find(query)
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
      evidencePhoto,
      gpsMetadata,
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

    // ── GATEKEEPER: Strict Geospatial Validation (Sri Lankan Bounding Box) ──
    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);

    if (isNaN(lat) || isNaN(lng) || lat < 5.0 || lat > 10.0 || lng < 79.0 || lng > 82.0) {
      return NextResponse.json(
        { success: false, message: 'CRITICAL: Invalid location. Coordinates must be within Sri Lanka.' },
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
      latitude: lat,
      longitude: lng,
      location_address: location_address || undefined,
      description: description || undefined,
      evidencePhoto: evidencePhoto || undefined,
      gpsMetadata: gpsMetadata || undefined,
    });

    await fine.save();

    // Auto-create evidence vault for this fine
    let vaultData = null;
    try {
      // Generate unique vault ID: VLT-YYYYMMDD-XXXXX
      const now = new Date();
      const dateStr =
        now.getFullYear().toString() +
        (now.getMonth() + 1).toString().padStart(2, '0') +
        now.getDate().toString().padStart(2, '0');
      const shortUuid = uuidv4().replace(/-/g, '').substring(0, 5).toUpperCase();
      const vaultId = `VLT-${dateStr}-${shortUuid}`;

      // Look up citizen by NIC to link their account
      const citizen = await User.findOne({ nic });

      const allowedUsers: mongoose.Types.ObjectId[] = [officerId];
      if (citizen) {
        allowedUsers.push(citizen._id as mongoose.Types.ObjectId);
      }

      const vault = new Vault({
        vault_id: vaultId,
        fine_id: fine._id,
        citizen_id: citizen ? citizen._id : officerId, // fallback to officer if citizen not registered
        officer_id: officerId,
        title: `Traffic Violation - ${violationName} - ${vehicle_number}`,
        description: `Evidence vault for fine issued to ${driver_name} (${nic}) for ${violationName}`,
        access_level: 'restricted',
        allowed_users: allowedUsers,
        tags: [violationName, vehicle_number, nic],
      });

      await vault.save();

      // Create audit log for vault creation
      await new AuditLog({
        user_id: officerId,
        action: 'create',
        resource_type: 'vault',
        resource_id: vault._id,
        description: `Vault ${vaultId} auto-created for fine ${fine._id}`,
      }).save();

      vaultData = {
        vault_id: vaultId,
        _id: vault._id,
        status: vault.status,
        citizen_linked: !!citizen,
        citizen_access_link: `/citizen/vault/${vaultId}`,
      };
    } catch (vaultError) {
      console.error('Auto-create vault error:', vaultError);
      // Don't fail the fine creation if vault creation fails
    }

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
        vault: vaultData,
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
