import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Fine from '@/models/Fine';
import { verifyToken } from '@/lib/auth';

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

    const fine = new Fine({
      officer_id: decoded.userId,
      nic,
      phone,
      vehicle_number,
      violation_id,
      fine_amount,
      latitude: latitude || undefined,
      longitude: longitude || undefined,
      location_address: location_address || undefined,
      description: description || undefined,
    });

    await fine.save();

    return NextResponse.json(
      {
        success: true,
        fine_id: fine._id,
        message: 'Fine recorded successfully',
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

    const search = req.nextUrl.searchParams.get('search');
    let query: any = {};
    let fines;

    if (decoded.role === 'police') {
      query.officer_id = decoded.userId;
    } else if (decoded.role !== 'admin') {
      return NextResponse.json(
        { error: 'Permission denied' },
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
    console.error(error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
