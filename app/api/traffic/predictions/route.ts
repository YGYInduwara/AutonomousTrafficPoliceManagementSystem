import { NextResponse } from 'next/server';
import { getPredictionModel } from '@/models/Prediction';
import { getVehicleCountModel } from '@/models/VehicleCount';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const junctionId = searchParams.get('junctionId');
    const hours = parseInt(searchParams.get('hours') || '24');

    if (!junctionId) {
      return NextResponse.json({
        success: false,
        error: 'junctionId is required'
      }, { status: 400 });
    }

    const Prediction = await getPredictionModel();
    const today = new Date().toISOString().split('T')[0];
    const predictions = await Prediction.find({
      junctionId,
      targetDate: { $gte: today }
    })
    .sort({ targetDate: 1, targetHour: 1, targetMinute: 1 })
    .limit(hours * 4);

    return NextResponse.json({
      success: true,
      data: predictions
    });

  } catch (error) {
    console.error('GET predictions error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch predictions',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { junctionId, hours = 24 } = body;

    if (!junctionId) {
      return NextResponse.json({
        success: false,
        error: 'junctionId is required'
      }, { status: 400 });
    }

    // Get historical data for prediction
    const VehicleCount = await getVehicleCountModel();
    const historicalData = await VehicleCount.find({
      junctionId,
      timestamp: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } // Last 7 days
    }).sort({ timestamp: -1 }).limit(1000);

    if (historicalData.length === 0) {
      return NextResponse.json({
        success: false,
        error: 'Insufficient historical data',
        message: 'Predictions require real vehicle-count history for the selected junction.'
      }, { status: 409 });
    }

    // Simple prediction algorithm using historical patterns
    const predictions: any[] = [];
    const now = new Date();
    const directions = ['NORTH', 'SOUTH', 'EAST', 'WEST'] as const;
    const directionalBaseline = Object.fromEntries(
      directions.map((direction) => {
        const entries = historicalData.filter((data: any) => data.direction === direction);
        const average = entries.length > 0
          ? Math.round(entries.reduce((sum: number, data: any) => sum + data.count, 0) / entries.length)
          : 0;
        return [direction, average];
      })
    ) as Record<typeof directions[number], number>;

    for (let i = 1; i <= hours; i++) {
      const predictedTime = new Date(now.getTime() + i * 60 * 60 * 1000);
      const targetHour = predictedTime.getHours();
      const targetDayOfWeek = predictedTime.toLocaleDateString('en-US', { weekday: 'long' });

      for (const direction of directions) {
        // Get historical data matching same hour and direction
        const matchingData = historicalData.filter((data: any) =>
          data.timestamp.getHours() === targetHour && data.direction === direction
        );

        const avgCount = matchingData.length > 0
          ? Math.round(matchingData.reduce((sum: number, d: any) => sum + d.count, 0) / matchingData.length)
          : directionalBaseline[direction];

        const confidence = matchingData.length >= 10
          ? 0.85
          : matchingData.length >= 5
            ? 0.65
            : directionalBaseline[direction] > 0
              ? 0.35
              : 0.15;

        predictions.push({
          junctionId,
          direction,
          predictedCount: avgCount,
          predictionType: 'WEEKLY_PATTERN',
          confidence,
          basedOn: {
            lastWeekSameDay: matchingData.length > 0 ? matchingData[0].count : null,
            recentTrend: (matchingData.length > 0 ? matchingData : historicalData.filter((data: any) => data.direction === direction)).slice(0, 5).map((d: any) => d.count)
          },
          targetDate: predictedTime.toISOString().split('T')[0],
          targetDayOfWeek,
          targetHour,
          targetMinute: 0
        });
      }
    }

    // Save predictions
    const Prediction = await getPredictionModel();
    await Prediction.deleteMany({
      junctionId,
      targetDate: { $gte: now.toISOString().split('T')[0] }
    });
    const savedPredictions = await Prediction.insertMany(predictions);

    return NextResponse.json({
      success: true,
      data: savedPredictions
    });

  } catch (error) {
    console.error('POST predictions error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to generate predictions',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
