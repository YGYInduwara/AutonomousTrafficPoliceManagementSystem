import { NextResponse } from 'next/server';
import { getPredictionModel } from '@/models/Prediction';
import { getVehicleCountModel } from '@/models/VehicleCount';
import { getJunctionModel } from '@/models/Junction';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { junctionId, hours = 24 } = body;

    const Junction = await getJunctionModel();
    const VehicleCount = await getVehicleCountModel();
    const Prediction = await getPredictionModel();

    // Get junctions to generate predictions for
    let junctions;
    if (junctionId) {
      junctions = await Junction.find({ junctionId });
    } else {
      junctions = await Junction.find({ status: 'ACTIVE' });
    }

    if (junctions.length === 0) {
      return NextResponse.json({ success: false, error: 'No junctions found' }, { status: 404 });
    }

    const allPredictions: any[] = [];
    const now = new Date();
    const directions = ['NORTH', 'SOUTH', 'EAST', 'WEST'] as const;

    for (const junction of junctions) {
      // Get historical data (last 30 days)
      const historicalData = await VehicleCount.find({
        junctionId: junction.junctionId,
        timestamp: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) }
      }).sort({ timestamp: -1 });

      if (historicalData.length === 0) {
        continue;
      }

      const directionalBaseline = Object.fromEntries(
        directions.map((direction) => {
          const entries = historicalData.filter((d: any) => d.direction === direction);
          const average = entries.length > 0
            ? Math.round(entries.reduce((sum: number, d: any) => sum + d.count, 0) / entries.length)
            : 0;
          return [direction, average];
        })
      ) as Record<typeof directions[number], number>;

      for (let i = 1; i <= hours; i++) {
        const predictedTime = new Date(now.getTime() + i * 60 * 60 * 1000);
        const targetHour = predictedTime.getHours();
        const targetDayOfWeek = predictedTime.toLocaleDateString('en-US', { weekday: 'long' });

        for (const direction of directions) {
          // Weekly pattern: match same day of week + same hour
          const weeklyMatches = historicalData.filter((d: any) =>
            d.direction === direction &&
            d.dayOfWeek === targetDayOfWeek &&
            d.hour === targetHour
          );

          // Hourly pattern: match same hour any day
          const hourlyMatches = historicalData.filter((d: any) =>
            d.direction === direction && d.hour === targetHour
          );

          const weeklyAvg = weeklyMatches.length > 0
            ? Math.round(weeklyMatches.reduce((s: number, d: any) => s + d.count, 0) / weeklyMatches.length)
            : 0;

          const hourlyAvg = hourlyMatches.length > 0
            ? Math.round(hourlyMatches.reduce((s: number, d: any) => s + d.count, 0) / hourlyMatches.length)
            : 0;

          // Weighted ensemble: 60% weekly pattern, 40% hourly
          const predicted = weeklyMatches.length > 0
            ? Math.round(weeklyAvg * 0.6 + hourlyAvg * 0.4)
            : hourlyAvg || directionalBaseline[direction];

          const confidence = weeklyMatches.length >= 8 ? 0.9 :
            weeklyMatches.length >= 4 ? 0.75 :
            hourlyMatches.length >= 10 ? 0.6 :
            directionalBaseline[direction] > 0 ? 0.35 : 0.15;

          allPredictions.push({
            junctionId: junction.junctionId,
            direction,
            predictedCount: predicted,
            predictionType: weeklyMatches.length > 0 ? 'WEEKLY_PATTERN' : 'REALTIME_TREND',
            confidence,
            basedOn: {
              lastWeekSameDay: weeklyMatches.length > 0 ? weeklyMatches[0].count : null,
              recentTrend: (hourlyMatches.length > 0 ? hourlyMatches : historicalData.filter((d: any) => d.direction === direction)).slice(0, 5).map((d: any) => d.count)
            },
            targetDate: predictedTime.toISOString().split('T')[0],
            targetDayOfWeek,
            targetHour,
            targetMinute: 0
          });
        }
      }
    }

    if (allPredictions.length === 0) {
      return NextResponse.json({
        success: false,
        error: 'Insufficient historical data',
        message: 'No active junction has enough real vehicle-count history to generate predictions.'
      }, { status: 409 });
    }

    // Clear old predictions and save new ones
    const targetDates = [...new Set(allPredictions.map(p => p.targetDate))];
    if (junctionId) {
      await Prediction.deleteMany({ junctionId, targetDate: { $in: targetDates } });
    } else {
      await Prediction.deleteMany({ targetDate: { $in: targetDates } });
    }

    // Insert in batches
    const batchSize = 500;
    for (let i = 0; i < allPredictions.length; i += batchSize) {
      await Prediction.insertMany(allPredictions.slice(i, i + batchSize));
    }

    return NextResponse.json({
      success: true,
      data: {
        totalPredictions: allPredictions.length,
        junctions: junctions.length,
        hours,
        message: 'Predictions generated successfully'
      }
    });

  } catch (error) {
    console.error('POST generate predictions error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to generate predictions',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
