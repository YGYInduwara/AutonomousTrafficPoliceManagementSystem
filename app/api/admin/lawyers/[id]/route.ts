import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import bcrypt from 'bcryptjs';

// PUT /api/admin/lawyers/[id] — update lawyer details (admin only)
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Admin access required' }, { status: 403 });
    }

    const { id } = await params;
    const body = await request.json();
    const { name, email, phone, barCouncilId, specialization, hourlyRate, rating, password } = body;

    const lawyer = await User.findOne({ _id: id, role: 'lawyer' });
    if (!lawyer) {
      return NextResponse.json({ success: false, message: 'Lawyer not found' }, { status: 404 });
    }

    // Check email uniqueness if changed
    if (email && email.toLowerCase().trim() !== lawyer.email) {
      const emailExists = await User.findOne({ email: email.toLowerCase().trim(), _id: { $ne: id } });
      if (emailExists) {
        return NextResponse.json({ success: false, message: 'Email already in use' }, { status: 409 });
      }
    }

    // Check barCouncilId uniqueness if changed
    if (barCouncilId && barCouncilId.trim() !== lawyer.barCouncilId) {
      const barExists = await User.findOne({ barCouncilId: barCouncilId.trim(), role: 'lawyer', _id: { $ne: id } });
      if (barExists) {
        return NextResponse.json({ success: false, message: 'Bar Council ID already in use' }, { status: 409 });
      }
    }

    if (name?.trim()) lawyer.name = name.trim();
    if (email?.trim()) lawyer.email = email.toLowerCase().trim();
    if (phone !== undefined) lawyer.phone = phone?.trim() || undefined;
    if (barCouncilId?.trim()) lawyer.barCouncilId = barCouncilId.trim();
    if (specialization?.trim()) lawyer.specialization = specialization.trim();
    if (hourlyRate !== undefined) lawyer.hourlyRate = hourlyRate ? Number(hourlyRate) : undefined;
    if (rating !== undefined) lawyer.rating = Math.min(5, Math.max(0, Number(rating)));
    if (password?.trim()) {
      lawyer.password = await bcrypt.hash(password.trim(), 12);
    }

    await lawyer.save();

    return NextResponse.json(
      { success: true, message: 'Lawyer updated successfully', data: { _id: lawyer._id, name: lawyer.name } },
      { status: 200 }
    );
  } catch (error) {
    console.error('PUT /api/admin/lawyers/[id] error:', error);
    return NextResponse.json({ success: false, message: 'Failed to update lawyer' }, { status: 500 });
  }
}

// DELETE /api/admin/lawyers/[id] — remove lawyer from marketplace (admin only)
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Admin access required' }, { status: 403 });
    }

    const { id } = await params;

    const lawyer = await User.findOne({ _id: id, role: 'lawyer' });
    if (!lawyer) {
      return NextResponse.json({ success: false, message: 'Lawyer not found' }, { status: 404 });
    }

    await User.deleteOne({ _id: id });

    return NextResponse.json(
      { success: true, message: `Lawyer ${lawyer.name} removed from marketplace` },
      { status: 200 }
    );
  } catch (error) {
    console.error('DELETE /api/admin/lawyers/[id] error:', error);
    return NextResponse.json({ success: false, message: 'Failed to delete lawyer' }, { status: 500 });
  }
}
