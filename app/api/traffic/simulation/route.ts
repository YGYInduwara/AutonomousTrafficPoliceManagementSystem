import { NextResponse } from 'next/server';
import { getJunctionModel } from '@/models/Junction';
import { getVehicleCountModel } from '@/models/VehicleCount';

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
        simulationMode: junction.mode === 'SIMULATION',
        status: junction.status
      }
    });

  } catch (error) {
    console.error('GET simulation error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to get simulation status',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { junctionId, action, duration = 60 } = body; // duration in minutes

    if (!junctionId || !action) {
      return NextResponse.json({
        success: false,
        error: 'junctionId and action are required'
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

    if (action === 'start') {
      // Switch to simulation mode
      await Junction.findOneAndUpdate(
        { junctionId },
        { mode: 'SIMULATION', status: 'ACTIVE' }
      );

      // Generate simulated vehicle counts for the next duration minutes
      const VehicleCount = await getVehicleCountModel();
      const simulatedCounts: any[] = [];

      for (let i = 0; i < duration; i++) {
        const timestamp = new Date(Date.now() + i * 60 * 1000);

        // Generate random but realistic vehicle counts
        const directions: ('NORTH' | 'SOUTH' | 'EAST' | 'WEST')[] = ['NORTH', 'SOUTH', 'EAST', 'WEST'];

        directions.forEach(direction => {
          const baseCount = Math.floor(Math.random() * 50) + 10; // 10-60 vehicles
          const intervalStart = new Date(timestamp);
          intervalStart.setSeconds(0, 0);
          intervalStart.setMinutes(timestamp.getMinutes() < 30 ? 0 : 30);
          const intervalEnd = new Date(intervalStart);
          intervalEnd.setMinutes(intervalEnd.getMinutes() + 30);

          simulatedCounts.push({
            junctionId,
            direction,
            count: baseCount,
            vehicleTypes: {
              car: Math.floor(baseCount * 0.45),
              bus: Math.floor(baseCount * 0.10),
              truck: Math.floor(baseCount * 0.05),
              motorcycle: Math.floor(baseCount * 0.20),
              bicycle: Math.floor(baseCount * 0.03),
              van: Math.floor(baseCount * 0.08),
              threeWheeler: Math.floor(baseCount * 0.07),
              other: Math.floor(baseCount * 0.02)
            },
            timestamp,
            intervalStart,
            intervalEnd,
            dayOfWeek: timestamp.toLocaleDateString('en-US', { weekday: 'long' }),
            hour: timestamp.getHours(),
            minute: timestamp.getMinutes() < 30 ? 0 : 30,
            date: timestamp.toISOString().split('T')[0],
            week: Math.ceil(((timestamp.getTime() - new Date(timestamp.getFullYear(), 0, 1).getTime()) / 86400000 + 1) / 7),
            month: timestamp.getMonth() + 1,
            year: timestamp.getFullYear(),
            source: 'SIMULATION'
          });
        });
      }

      await VehicleCount.insertMany(simulatedCounts);

      return NextResponse.json({
        success: true,
        data: {
          junctionId,
          action: 'started',
          simulationMode: true,
          generatedCounts: simulatedCounts.length,
          duration
        }
      });

    } else if (action === 'stop') {
      // Switch back to auto mode
      await Junction.findOneAndUpdate(
        { junctionId },
        { mode: 'AUTO', status: 'ACTIVE' }
      );

      return NextResponse.json({
        success: true,
        data: {
          junctionId,
          action: 'stopped',
          simulationMode: false
        }
      });

    } else {
      return NextResponse.json({
        success: false,
        error: 'Invalid action. Use "start" or "stop"'
      }, { status: 400 });
    }

  } catch (error) {
    console.error('POST simulation error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to control simulation',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
