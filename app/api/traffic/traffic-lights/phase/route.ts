import { NextResponse } from 'next/server';
import { getJunctionModel } from '@/models/Junction';
import { getLightHistoryModel } from '@/models/LightHistory';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { junctionId, phaseIndex, reason } = body;

    if (!junctionId || phaseIndex === undefined) {
      return NextResponse.json({
        success: false,
        error: 'junctionId and phaseIndex are required'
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

    if (phaseIndex < 0 || phaseIndex >= junction.phaseSequence.length) {
      return NextResponse.json({
        success: false,
        error: 'Invalid phase index'
      }, { status: 400 });
    }

    // Update traffic lights based on new phase
    const newPhase = junction.phaseSequence[phaseIndex];
    const updatedTrafficLights = junction.trafficLights.map(light => {
      const isGreen = newPhase.greenDirections.some(gd => gd.direction === light.direction);
      return {
        ...light,
        currentPhase: isGreen ? 'GREEN' : 'RED',
        allowedMovements: isGreen ? newPhase.greenDirections.find(gd => gd.direction === light.direction)?.allowedMovements || [] : [],
        remainingTime: isGreen ? newPhase.duration : 0
      };
    });

    // Update junction
    const updatedJunction = await Junction.findOneAndUpdate(
      { junctionId },
      {
        currentPhaseIndex: phaseIndex,
        trafficLights: updatedTrafficLights,
        updatedAt: new Date()
      },
      { new: true }
    );

    // Log to history
    const LightHistory = await getLightHistoryModel();
    await LightHistory.create({
      junctionId,
      phaseChanges: [{
        fromPhase: junction.phaseSequence[junction.currentPhaseIndex],
        toPhase: newPhase,
        reason: reason || 'Manual override',
        vehicleCounts: {}, // Would populate with current counts
        timestamp: new Date()
      }],
      timestamp: new Date(),
      date: new Date().toISOString().split('T')[0],
      dayOfWeek: new Date().toLocaleDateString('en-US', { weekday: 'long' }),
      hour: new Date().getHours()
    });

    return NextResponse.json({
      success: true,
      data: {
        junctionId,
        currentPhaseIndex: phaseIndex,
        currentPhase: newPhase,
        trafficLights: updatedTrafficLights
      }
    });

  } catch (error) {
    console.error('POST phase change error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to change phase',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
