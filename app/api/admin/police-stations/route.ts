import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { verifyToken, hashPassword } from '@/lib/auth';
import { sanitizeStr } from '@/lib/validate';

// GET all police stations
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
    const stations = await User.find({ role: 'police_station' }, '-password').sort({
      createdAt: -1,
    });

    return NextResponse.json({
      success: true,
      stations,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch police stations' },
      { status: 500 }
    );
  }
}

// POST create a new police station
export async function POST(req: NextRequest) {
  try {
    const token = req.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    await connectDB();
    const body = await req.json();

    const name = sanitizeStr(body.name);
    const username = sanitizeStr(body.username);
    const branch = sanitizeStr(body.branch); // Using branch as Location
    const rawPassword = body.password;

    if (!name || !username || !rawPassword) {
      return NextResponse.json({ error: 'Name, username, and password are required' }, { status: 400 });
    }

    const existingUser = await User.findOne({ username });
    if (existingUser) {
      return NextResponse.json({ error: 'Username is already taken' }, { status: 400 });
    }

    const hashedPassword = await hashPassword(rawPassword);

    const newStation = await User.create({
      name,
      username,
      branch,
      password: hashedPassword,
      role: 'police_station',
      status: 'active',
      isVerified: true
    });

    // Remove password from response
    const stationData = newStation.toObject();
    delete stationData.password;

    return NextResponse.json({ success: true, station: stationData });
  } catch (error: any) {
    console.error('Error creating police station:', error);
    return NextResponse.json({ error: error.message || 'Failed to create police station' }, { status: 500 });
  }
}
