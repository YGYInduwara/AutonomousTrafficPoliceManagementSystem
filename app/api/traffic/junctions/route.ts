import { NextResponse } from 'next/server';
import { getJunctionModel } from '@/models/Junction';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const search = searchParams.get('search');

    const Junction = await getJunctionModel();
    let query: any = {};

    if (status) {
      query.status = status;
    }

    if (search) {
      query.name = { $regex: search, $options: 'i' };
    }

    const junctions = await Junction.find(query).sort({ name: 1 });

    return NextResponse.json({
      success: true,
      data: junctions
    });

  } catch (error) {
    console.error('GET junctions error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch junctions',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { junctionId, name, location } = body;

    if (!junctionId || !name || !location) {
      return NextResponse.json({
        success: false,
        error: 'Missing required fields: junctionId, name, location'
      }, { status: 400 });
    }

    const Junction = await getJunctionModel();

    // Check if junctionId already exists
    const existing = await Junction.findOne({ junctionId });
    if (existing) {
      return NextResponse.json({
        success: false,
        error: 'Junction ID already exists'
      }, { status: 409 });
    }

    const junction = await Junction.create(body);

    return NextResponse.json({
      success: true,
      data: junction
    }, { status: 201 });

  } catch (error) {
    console.error('POST junction error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to create junction',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
