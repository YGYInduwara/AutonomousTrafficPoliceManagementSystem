import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import bcrypt from 'bcryptjs';

// GET /api/admin/lawyers — list all lawyers (admin only)
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Admin access required' }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || '';

    const query: any = { role: 'lawyer' };
    if (search.trim()) {
      query.$or = [
        { name: { $regex: search.trim(), $options: 'i' } },
        { email: { $regex: search.trim(), $options: 'i' } },
        { barCouncilId: { $regex: search.trim(), $options: 'i' } },
      ];
    }

    const lawyers = await User.find(query)
      .select('_id name email phone barCouncilId specialization rating hourlyRate isVerified createdAt')
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({ success: true, data: lawyers }, { status: 200 });
  } catch (error) {
    console.error('GET /api/admin/lawyers error:', error);
    return NextResponse.json({ success: false, message: 'Failed to fetch lawyers' }, { status: 500 });
  }
}

// POST /api/admin/lawyers — create a new lawyer (admin only)
export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Admin access required' }, { status: 403 });
    }

    const body = await request.json();
    const { name, email, phone, password, barCouncilId, specialization, hourlyRate, rating } = body;

    if (!name?.trim() || !email?.trim() || !password?.trim() || !barCouncilId?.trim()) {
      return NextResponse.json(
        { success: false, message: 'Name, email, password, and Bar Council ID are required' },
        { status: 400 }
      );
    }

    const existing = await User.findOne({ email: email.toLowerCase().trim() });
    if (existing) {
      return NextResponse.json({ success: false, message: 'A user with this email already exists' }, { status: 409 });
    }

    const existingBar = await User.findOne({ barCouncilId: barCouncilId.trim(), role: 'lawyer' });
    if (existingBar) {
      return NextResponse.json({ success: false, message: 'A lawyer with this Bar Council ID already exists' }, { status: 409 });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const lawyer = await User.create({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password: hashedPassword,
      phone: phone?.trim() || undefined,
      role: 'lawyer',
      barCouncilId: barCouncilId.trim(),
      specialization: specialization?.trim() || 'Traffic Law',
      hourlyRate: hourlyRate ? Number(hourlyRate) : undefined,
      rating: rating ? Math.min(5, Math.max(0, Number(rating))) : 0,
      isVerified: true,
    });

    return NextResponse.json(
      {
        success: true,
        message: `Lawyer ${lawyer.name} added to marketplace`,
        data: {
          _id: lawyer._id,
          name: lawyer.name,
          email: lawyer.email,
          barCouncilId: lawyer.barCouncilId,
          specialization: lawyer.specialization,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/admin/lawyers error:', error);
    return NextResponse.json({ success: false, message: 'Failed to create lawyer' }, { status: 500 });
  }
}
