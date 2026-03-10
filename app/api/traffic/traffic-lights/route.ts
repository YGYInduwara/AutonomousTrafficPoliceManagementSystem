import { NextResponse } from 'next/server';
import { getJunctionModel } from '@/models/Junction';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const junctionId = searchParams.get('junctionId');

    if (!junctionId) {
      return NextResponse.json({
        success: false,
        error: 'junctionId is required'
      }, { status: 400 });
    }

    const Junction = await getJunctionModel();
    const junction = await Junction.findOne({ junctionId });

    if (!junction) {
      return NextResponse.json({
        success: false,
        error: 'Junction not found'
      }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: {
        junctionId,
        trafficLights: junction.trafficLights,
        currentPhaseIndex: junction.currentPhaseIndex,
        mode: junction.mode
      }
    });

  } catch (error) {
    console.error('GET traffic lights error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch traffic lights',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { junctionId, trafficLights } = body;

    if (!junctionId || !trafficLights) {
      return NextResponse.json({
        success: false,
        error: 'junctionId and trafficLights are required'
      }, { status: 400 });
    }

    const Junction = await getJunctionModel();
    const junction = await Junction.findOneAndUpdate(
      { junctionId },
      { trafficLights, updatedAt: new Date() },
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
      data: junction.trafficLights
    });

  } catch (error) {
    console.error('POST traffic lights error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to update traffic lights',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
