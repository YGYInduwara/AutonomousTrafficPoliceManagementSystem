import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { verifyToken, hashPassword } from '@/lib/auth';
import { sanitizeStr } from '@/lib/validate';

// PUT update police station
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const token = req.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    await connectDB();
    const body = await req.json();

    const station = await User.findOne({ _id: params.id, role: 'police_station' });
    if (!station) {
      return NextResponse.json({ error: 'Police station not found' }, { status: 404 });
    }

    if (body.name) station.name = sanitizeStr(body.name);
    if (body.username) {
      const existingUser = await User.findOne({ username: sanitizeStr(body.username), _id: { $ne: station._id } });
      if (existingUser) {
        return NextResponse.json({ error: 'Username is already taken' }, { status: 400 });
      }
      station.username = sanitizeStr(body.username);
    }
    if (body.branch) station.branch = sanitizeStr(body.branch);
    if (body.password && body.password.trim() !== '') {
      station.password = await hashPassword(body.password);
    }

    await station.save();

    const stationData = station.toObject();
    delete stationData.password;

    return NextResponse.json({ success: true, station: stationData });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to update police station' }, { status: 500 });
  }
}

// DELETE police station
export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const token = req.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

    await connectDB();
    const deleted = await User.findOneAndDelete({ _id: params.id, role: 'police_station' });
    
    if (!deleted) {
      return NextResponse.json({ error: 'Police station not found' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Police station deleted' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Failed to delete police station' }, { status: 500 });
  }
}
