import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { verifyToken, hashPassword } from '@/lib/auth';

// GET single policeman
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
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
      _id: id,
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

// PUT update policeman
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const token = req.headers.get('authorization')?.replace('Bearer ', '');

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await connectDB();
    const data = await req.json();

    // Hash password if provided, otherwise remove it from the update
    if (data.password && data.password.trim().length > 0) {
      data.password = await hashPassword(data.password);
    } else {
      delete data.password;
    }

    const policeman = await User.findByIdAndUpdate(id, data, {
      new: true,
    }).select('-password');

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
      { error: error.message || 'Failed to update policeman' },
      { status: 500 }
    );
  }
}

// DELETE policeman
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params
    const token = req.headers.get('authorization')?.replace('Bearer ', '');

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await connectDB();
    const result = await User.findByIdAndDelete(id);

    if (!result) {
      return NextResponse.json(
        { error: 'Policeman not found' },
        { status: 404 }
      );
    }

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
