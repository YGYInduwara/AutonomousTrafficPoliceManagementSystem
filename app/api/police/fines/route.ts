import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Fine from '@/models/Fine';
<<<<<<< HEAD
import Vault from '@/models/Vault';
=======
>>>>>>> origin/development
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

    let fines;

    if (decoded.role === 'police') {
      // Convert userId string to ObjectId for querying
      const officerId = new mongoose.Types.ObjectId(decoded.userId);
      fines = await Fine.find({ officer_id: officerId })
        .sort({ recorded_at: -1 });
    } else if (decoded.role === 'admin') {
      fines = await Fine.find()
        .sort({ recorded_at: -1 });
    } else {
      return NextResponse.json(
        { success: false, message: 'Permission denied' },
        { status: 403 }
      );
    }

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

<<<<<<< HEAD
    // Create evidence vault automatically using centralized logic
    const { createVault } = await import('@/lib/vaultOperations');
    let vault;
    try {
      vault = await createVault(
        fine._id.toString(),
        nic, // victimId
        decoded.userId, // policeId
        violationName || 'Traffic Violation',
        calculatedFineAmount,
        location_address
      );
    } catch (vaultError) {
      console.error('Vault creation failed, rolling back fine:', vaultError);
      await Fine.findByIdAndDelete(fine._id);
      return NextResponse.json(
        { success: false, message: 'Failed to create evidence vault. Fine issuance cancelled.' },
        { status: 500 }
      );
    }
    const vaultId = vault.vaultId;

=======
>>>>>>> origin/development
    // Check for incident warning (3 incidents in same month)
    const warningResult = await checkAndSendIncidentWarning(
      nic,
      phone,
      driver_name,
      violationName,
      vehicle_number
    );

<<<<<<< HEAD
    // Send SMS with vault ID
    const smsMessage = `Your traffic fine (ID: ${fine._id}) has been issued. 
    Fine Amount: LKR ${calculatedFineAmount}
    Violation: ${violationName}
    Evidence Vault ID: ${vaultId}

    Access your vault and evidence at our portal using this vault ID. Reply HELP for assistance.`;

    try {
      const smsResponse = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000'}/api/send-sms`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          to: phone,
          message: smsMessage,
        }),
      });

      console.log('SMS Response:', await smsResponse.json());
    } catch (smsError) {
      console.error('SMS sending failed:', smsError);
      // Don't fail the fine creation if SMS fails
    }

=======
>>>>>>> origin/development
    return NextResponse.json(
      {
        success: true,
        fine_id: fine._id,
<<<<<<< HEAD
        vault_id: vaultId,
        message: 'Fine recorded successfully. Evidence vault created.',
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
=======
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
>>>>>>> origin/development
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
