import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Fine from '@/models/Fine';
import Vault from '@/models/Vault';
import AuditLog from '@/models/AuditLog';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import { isValidViolationCode, getViolationName, getViolationAmount } from '@/lib/violationMapping';
import { checkAndSendIncidentWarning } from '@/lib/incidentWarningService';
import {
  sanitizeStr, validateName, validatePhone, validateNIC,
  validateVehicleNumber, validateLicenceNo, validateAmount, validateLatLng,
  validateText, normalizeNIC, firstError,
} from '@/lib/validate';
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

    // Add search filter if provided — escape special regex chars to prevent ReDoS
    if (search && search.trim()) {
      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const searchRegex = new RegExp(escaped, 'i');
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

    // ── Sanitise inputs ────────────────────────────────────────────────────────
    const nic            = sanitizeStr(body.nic ?? '').toUpperCase();
    const driver_name    = sanitizeStr(body.driver_name ?? '');
    const phone          = sanitizeStr(body.phone ?? '');
    const vehicle_number = sanitizeStr(body.vehicle_number ?? '').toUpperCase();
    const violation_id   = sanitizeStr(body.violation_id ?? '');
    const fine_amount    = body.fine_amount;
    const latitude       = body.latitude;
    const longitude      = body.longitude;
    const location_address = sanitizeStr(body.location_address ?? '');
    const description      = sanitizeStr(body.description ?? '');
    const licence_no       = sanitizeStr(body.licence_no ?? '');

    // ── Validate required fields ───────────────────────────────────────────────
    const err = firstError([
      validateNIC(nic),
      validateName(driver_name),
      validatePhone(phone),
      validateVehicleNumber(vehicle_number),
    ]);
    if (err) return NextResponse.json({ success: false, message: err }, { status: 400 });

    // ── Validate optional location ─────────────────────────────────────────────
    if (latitude !== undefined && longitude !== undefined) {
      const latLngErr = validateLatLng(latitude, longitude);
      if (latLngErr) return NextResponse.json({ success: false, message: latLngErr }, { status: 400 });
    }

    if (location_address) {
      const addrErr = validateText(location_address, 'Location address', { max: 300 });
      if (addrErr) return NextResponse.json({ success: false, message: addrErr }, { status: 400 });
    }

    if (description) {
      const descErr = validateText(description, 'Description', { max: 1000 });
      if (descErr) return NextResponse.json({ success: false, message: descErr }, { status: 400 });
    }

    // ── Validate optional licence number ───────────────────────────────────────
    if (licence_no) {
      const licErr = validateLicenceNo(licence_no);
      if (licErr) return NextResponse.json({ success: false, message: licErr }, { status: 400 });
    }

    // ── Validate violation code ────────────────────────────────────────────────
    if (!violation_id || !isValidViolationCode(violation_id)) {
      return NextResponse.json(
        { success: false, message: `Invalid or missing violation code: ${violation_id}` },
        { status: 400 }
      );
    }

    // ── Validate custom fine amount if provided ───────────────────────────────
    if (fine_amount !== undefined && fine_amount !== null && fine_amount !== '') {
      const amtErr = validateAmount(fine_amount, 'Fine amount');
      if (amtErr) return NextResponse.json({ success: false, message: amtErr }, { status: 400 });
    }

    // Get violation details from mapping
    const violationName = getViolationName(violation_id);
    const calculatedFineAmount = fine_amount || getViolationAmount(violation_id);

    // Convert userId string to ObjectId
    const officerId = new mongoose.Types.ObjectId(decoded.userId);

    const fine = new Fine({
      officer_id: officerId,
      nic: normalizeNIC(nic),
      driver_name,
      phone,
      vehicle_number,
      violation_code: violation_id,
      violation_name: violationName,
      fine_amount: calculatedFineAmount,
      latitude:  latitude  !== undefined ? Number(latitude)  : undefined,
      longitude: longitude !== undefined ? Number(longitude) : undefined,
      location_address: location_address || undefined,
      description:      description || undefined,
      licence_no:       licence_no   || undefined,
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

    // Send fine-issued SMS notification + repeat-offender warning if needed
    const smsResult = await checkAndSendIncidentWarning(
      normalizeNIC(nic),
      phone,
      driver_name,
      violationName,
      vehicle_number,
      String(fine._id),
      Number(calculatedFineAmount),
    );

    return NextResponse.json(
      {
        success: true,
        fine_id: fine._id,
        message: 'Fine recorded successfully',
        fine: fine,
        vault: vaultData,
        sms: {
          notificationSent: smsResult.notificationSent,
          warningSent:      smsResult.warningSent,
          totalFines:       smsResult.totalFines,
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
