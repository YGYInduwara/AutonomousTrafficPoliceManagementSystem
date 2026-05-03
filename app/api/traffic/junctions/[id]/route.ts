import { NextResponse } from 'next/server';
import { getJunctionModel } from '@/models/Junction';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const Junction = await getJunctionModel();
    const junction = await Junction.findOne({ junctionId: id });

    if (!junction) {
      return NextResponse.json({
        success: false,
        error: 'Junction not found'
      }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: junction
    });

  } catch (error: any) {
    console.error('GET junction error:', error);
    return NextResponse.json({
      success: false,
      error: error.message || 'Failed to fetch junction'
    }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await request.json();

    const Junction = await getJunctionModel();
    const junction = await Junction.findOneAndUpdate(
      { junctionId: id },
      { ...body, updatedAt: new Date() },
      { new: true }
    );

    if (!junction) {
      return NextResponse.json({
        success: false,
        error: 'Junction not found'
      }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: junction
    });

  } catch (error) {
    console.error('PUT junction error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to update junction',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const Junction = await getJunctionModel();
    const junction = await Junction.findOneAndUpdate(
      { junctionId: id },
      { status: 'INACTIVE', updatedAt: new Date() },
      { new: true }
    );

    if (!junction) {
      return NextResponse.json({
        success: false,
        error: 'Junction not found'
      }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: junction
    });

  } catch (error) {
    console.error('DELETE junction error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to delete junction',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
