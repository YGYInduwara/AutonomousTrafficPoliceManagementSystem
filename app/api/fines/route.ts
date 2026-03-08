import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Fine from '@/models/Fine';
import Violation from '@/models/Violation';
import User from '@/models/User';
import { verifyToken, hashPassword } from '@/lib/auth';
import mongoose from 'mongoose';

// Ensure Violation model is registered for populate (prevent tree-shaking)
void Violation;

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const token = req.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'police') {
      return NextResponse.json(
        { error: 'Only police officers can record fines' },
        { status: 403 }
      );
    }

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
    } = await req.json();

    if (!nic || !phone || !vehicle_number || !violation_id || !fine_amount) {
      return NextResponse.json(
        { error: 'Missing required fields' },
        { status: 400 }
      );
    }

    // ── Strict Geospatial Validation (Sri Lankan Bounding Box) ──
    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);

    if (
      !latitude || !longitude ||
      isNaN(lat) || isNaN(lng) ||
      lat < 5.0 || lat > 10.0 ||
      lng < 79.0 || lng > 82.0
    ) {
      return NextResponse.json(
        { success: false, message: 'Invalid location. Coordinates must be within Sri Lanka.' },
        { status: 400 }
      );
    }

    const fine = new Fine({
      officer_id: decoded.userId,
      nic,
      phone,
      vehicle_number,
      violation_id,
      fine_amount,
      latitude: lat,
      longitude: lng,
      location_address: location_address || undefined,
      description: description || undefined,
    });

    await fine.save();

    // Auto-create citizen profile if no account exists for this NIC
    const nicUpper = nic.trim().toUpperCase();
    let citizenAutoCreated = false;
    let citizenEmail = '';
    const existingCitizen = await User.findOne({ nic: nicUpper });
    if (!existingCitizen) {
      const defaultPassword = `ATPMS@${nicUpper}`;
      const hashedPwd = await hashPassword(defaultPassword);
      const autoEmail = `${nicUpper.toLowerCase().replace(/[^a-z0-9]/g, '')}@citizen.atpms.lk`;
      const citizen = new User({
        name: driver_name || 'Citizen',
        email: autoEmail,
        password: hashedPwd,
        phone: phone || undefined,
        nic: nicUpper,
        role: 'user',
        isVerified: true,
        mustResetPassword: true,
        isAutoCreated: true,
      });
      await citizen.save();
      citizenAutoCreated = true;
      citizenEmail = autoEmail;
    }

    return NextResponse.json(
      {
        success: true,
        fine_id: fine._id,
        message: 'Fine recorded successfully',
        citizen_auto_created: citizenAutoCreated,
        ...(citizenAutoCreated && {
          citizen_credentials: {
            email: citizenEmail,
            default_password: `ATPMS@${nicUpper}`,
            note: 'Citizen must reset password on first login',
          },
        }),
      },
      { status: 201 }
    );
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

export async function GET(req: NextRequest) {
  try {
    await connectDB();

    const token = req.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json(
        { error: 'Invalid token' },
        { status: 401 }
      );
    }

    // ── Data Isolation via officerId search param ──
    const officerId = req.nextUrl.searchParams.get('officerId');
    const search = req.nextUrl.searchParams.get('search');
    let query: any = {};

    if (officerId) {
      // Police request – show only this officer's fines
      query.officer_id = new mongoose.Types.ObjectId(officerId);
    } else if (decoded.role === 'police') {
      // Fallback: if no officerId param but token is police, use token's userId
      query.officer_id = new mongoose.Types.ObjectId(decoded.userId);
    } else if (decoded.role !== 'admin') {
      // Neither police nor admin
      return NextResponse.json(
        { error: 'Permission denied' },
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
      .sort({ createdAt: -1 });

    return NextResponse.json({ success: true, fines }, { status: 200 });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
