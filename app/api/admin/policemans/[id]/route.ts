import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { verifyToken, hashPassword } from '@/lib/auth';

// GET single policeman
export async function GET(req: NextRequest, { params }: { params: { id: string } }) {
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
    const policeman = await User.findOne({
      _id: params.id,
      role: 'police',
    }, '-password');

    if (!policeman) {
      return NextResponse.json(
        { error: 'Policeman not found' },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      policeman,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch policeman' },
      { status: 500 }
    );
  }
}

// UPDATE policeman
export async function PUT(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const token = req.headers.get('authorization')?.replace('Bearer ', '');

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const { name, email, phone, password } = await req.json();

    if (!name || !email) {
      return NextResponse.json(
        { error: 'Name and email are required' },
        { status: 400 }
      );
    }

    await connectDB();

    // Check email uniqueness (if changing email)
    const existingPoliceman = await User.findById(params.id);
    if (!existingPoliceman) {
      return NextResponse.json(
        { error: 'Policeman not found' },
        { status: 404 }
      );
    }

    if (email.toLowerCase() !== existingPoliceman.email) {
      const emailExists = await User.findOne({ email: email.toLowerCase() });
      if (emailExists) {
        return NextResponse.json(
          { error: 'Email already in use' },
          { status: 400 }
        );
      }
    }

    // Update fields
    existingPoliceman.name = name;
    existingPoliceman.email = email.toLowerCase();
    if (phone) existingPoliceman.phone = phone;

    // Update password if provided
    if (password) {
      existingPoliceman.password = await hashPassword(password);
    }

    await existingPoliceman.save();

    return NextResponse.json({
      success: true,
      message: 'Policeman updated successfully',
      policeman: {
        id: existingPoliceman._id,
        name: existingPoliceman.name,
        email: existingPoliceman.email,
        phone: existingPoliceman.phone,
        role: existingPoliceman.role,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to update policeman' },
      { status: 500 }
    );
  }
}

// DELETE policeman
export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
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

    const policeman = await User.findOne({
      _id: params.id,
      role: 'police',
    });

    if (!policeman) {
      return NextResponse.json(
        { error: 'Policeman not found' },
        { status: 404 }
      );
    }

    await User.deleteOne({ _id: params.id });

    return NextResponse.json({
      success: true,
      message: 'Policeman deleted successfully',
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to delete policeman' },
      { status: 500 }
    );
  }
}
