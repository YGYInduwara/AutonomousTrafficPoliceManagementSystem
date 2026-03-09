import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import bcrypt from 'bcryptjs';
import { sanitizeStr, validateName, validateEmail, validatePassword, validatePhone, validateAmount, firstError } from '@/lib/validate';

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
    const name         = sanitizeStr(body.name ?? '');
    const email        = sanitizeStr(body.email ?? '').toLowerCase();
    const password: string = body.password ?? '';
    const phone        = sanitizeStr(body.phone ?? '');
    const barCouncilId = sanitizeStr(body.barCouncilId ?? '');
    const specialization = sanitizeStr(body.specialization ?? '') || 'Traffic Law';
    const hourlyRate   = body.hourlyRate;
    const rating       = body.rating;

    const err = firstError([
      validateName(name),
      validateEmail(email),
      validatePassword(password),
      phone ? validatePhone(phone) : null,
      !barCouncilId ? 'Bar Council ID is required.' : null,
      barCouncilId.length > 50 ? 'Bar Council ID must not exceed 50 characters.' : null,
      hourlyRate !== undefined && hourlyRate !== '' ? validateAmount(hourlyRate, 'Hourly rate') : null,
    ]);
    if (err) return NextResponse.json({ success: false, message: err }, { status: 400 });

    const existing = await User.findOne({ email });
    if (existing) {
      return NextResponse.json({ success: false, message: 'A user with this email already exists' }, { status: 409 });
    }

    const existingBar = await User.findOne({ barCouncilId, role: 'lawyer' });
    if (existingBar) {
      return NextResponse.json({ success: false, message: 'A lawyer with this Bar Council ID already exists' }, { status: 409 });
    }

    const hashedPassword = await bcrypt.hash(password, 12);

    const ratingNum = rating ? Math.min(5, Math.max(0, Number(rating))) : 0;

    const lawyer = await User.create({
      name,
      email,
      password: hashedPassword,
      phone: phone || undefined,
      role: 'lawyer',
      barCouncilId,
      specialization,
      hourlyRate: hourlyRate ? Number(hourlyRate) : undefined,
      rating: ratingNum,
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
