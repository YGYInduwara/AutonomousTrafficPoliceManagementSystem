import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Fine from '@/models/Fine';
import { verifyToken } from '@/lib/auth';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ fineId: string }> }
) {
  const { fineId } = await params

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


    if (!fineId) {
      return NextResponse.json(
        { success: false, message: 'Fine ID is required' },
        { status: 400 }
      );
    }

    const fine = await Fine.findById(fineId);

    if (!fine) {
      return NextResponse.json(
        { success: false, message: 'Fine not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: true, fine },
      { status: 200 }
    );
  } catch (error) {
    console.error(`GET /api/police/fines/[fineId] error:`, error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to fetch fine',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ fineId: string }> }
) {
  const { fineId } = await params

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

    const body = await request.json();

    if (!fineId) {
      return NextResponse.json(
        { success: false, message: 'Fine ID is required' },
        { status: 400 }
      );
    }

    let updateData: any = { ...body };

    if (body.status === 'paid') {
      updateData.paid_at = new Date();
    }

    const fine = await Fine.findByIdAndUpdate(fineId, updateData, {
      new: true,
    });

    if (!fine) {
      return NextResponse.json(
        { success: false, message: 'Fine not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Fine updated successfully',
        fine,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(`PUT /api/police/fines/[fineId] error:`, error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to update fine',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ fineId: string }> }
) {
  const { fineId } = await params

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
    if (!decoded || (decoded.role !== 'admin' && decoded.role !== 'police')) {
      return NextResponse.json(
        { success: false, message: 'Permission denied' },
        { status: 403 }
      );
    }

    if (!fineId) {
      return NextResponse.json(
        { success: false, message: 'Fine ID is required' },
        { status: 400 }
      );
    }

    const result = await Fine.deleteOne({ _id: fineId });

    if (result.deletedCount === 0) {
      return NextResponse.json(
        { success: false, message: 'Fine not found' },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Fine deleted successfully',
      },
      { status: 200 }
    );
  } catch (error) {
    console.error(`DELETE /api/police/fines/[fineId] error:`, error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to delete fine',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
