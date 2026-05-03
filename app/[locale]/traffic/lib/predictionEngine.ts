import { getVehicleCountModel } from '../models/VehicleCount';
import { getPredictionModel } from '../models/Prediction';
import { TRAFFIC_CONSTANTS, PREDICTION_ALGORITHMS } from './constants';

export class PredictionEngine {
  /**
   * Generate predictions for a junction using historical data
   */
  static async generatePredictions(junctionId: string, hours: number = 24) {
    const VehicleCount = await getVehicleCountModel();
    const Prediction = await getPredictionModel();

    // Get historical data (last 30 days)
    const historicalData = await VehicleCount.find({
      junctionId,
      timestamp: {
        $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
      }
    }).sort({ timestamp: -1 });

    const predictions = [];

    for (let i = 1; i <= hours; i++) {
      const predictedTime = new Date(Date.now() + i * 60 * 60 * 1000);

      // Use multiple algorithms and average results
      const algorithms = [
        this.hourlyAveragePrediction(historicalData, predictedTime),
        this.weeklyPatternPrediction(historicalData, predictedTime),
        this.linearRegressionPrediction(historicalData, predictedTime)
      ];

      // Average the predictions
      const avgCounts = {
        north: Math.round(algorithms.reduce((sum, alg) => sum + alg.north, 0) / algorithms.length),
        south: Math.round(algorithms.reduce((sum, alg) => sum + alg.south, 0) / algorithms.length),
        east: Math.round(algorithms.reduce((sum, alg) => sum + alg.east, 0) / algorithms.length),
        west: Math.round(algorithms.reduce((sum, alg) => sum + alg.west, 0) / algorithms.length)
      };

      // Calculate confidence based on data availability
      const confidence = this.calculateConfidence(historicalData, predictedTime);

      predictions.push({
        junctionId,
        predictedFor: predictedTime,
        predictedCounts: avgCounts,
        confidence,
        algorithm: 'ensemble', // Combined algorithm
        metadata: {
          algorithms: algorithms.length,
          historicalDataPoints: historicalData.length
        }
      });
    }

    // Save predictions
    const savedPredictions = await Prediction.insertMany(predictions);
    return savedPredictions;
  }

  /**
   * Simple hourly average prediction
   */
  private static hourlyAveragePrediction(historicalData: any[], targetTime: Date) {
    const targetHour = targetTime.getHours();
    const targetDay = targetTime.getDay();

    const relevantData = historicalData.filter(data => {
      const dataHour = data.timestamp.getHours();
      const dataDay = data.timestamp.getDay();
      return dataHour === targetHour && Math.abs(dataDay - targetDay) <= 1; // Same hour, similar day
    });

    const avgCounts = { north: 0, south: 0, east: 0, west: 0 };
    let count = 0;

    relevantData.forEach(data => {
      if (data.direction === 'NORTH') avgCounts.north += data.count;
      else if (data.direction === 'SOUTH') avgCounts.south += data.count;
      else if (data.direction === 'EAST') avgCounts.east += data.count;
      else if (data.direction === 'WEST') avgCounts.west += data.count;
      count++;
    });

    if (count > 0) {
      avgCounts.north = Math.round(avgCounts.north / count);
      avgCounts.south = Math.round(avgCounts.south / count);
      avgCounts.east = Math.round(avgCounts.east / count);
      avgCounts.west = Math.round(avgCounts.west / count);
    }

    return avgCounts;
  }

  /**
   * Weekly pattern prediction
   */
  private static weeklyPatternPrediction(historicalData: any[], targetTime: Date) {
    const targetHour = targetTime.getHours();
    const targetDay = targetTime.getDay();

    // Look for same day of week and hour from previous weeks
    const relevantData = historicalData.filter(data => {
      const dataHour = data.timestamp.getHours();
      const dataDay = data.timestamp.getDay();
      return dataHour === targetHour && dataDay === targetDay;
    });

    return this.hourlyAveragePrediction(relevantData, targetTime);
  }

  /**
   * Simple linear regression prediction
   */
  private static linearRegressionPrediction(historicalData: any[], targetTime: Date) {
    // Sort data by time
    const sortedData = historicalData.sort((a, b) => a.timestamp - b.timestamp);

    // Simple trend analysis (last 24 hours vs previous 24 hours)
    const last24h = sortedData.filter(data =>
      data.timestamp > new Date(Date.now() - 24 * 60 * 60 * 1000)
    );
    const previous24h = sortedData.filter(data =>
      data.timestamp > new Date(Date.now() - 48 * 60 * 60 * 1000) &&
      data.timestamp <= new Date(Date.now() - 24 * 60 * 60 * 1000)
    );

    const calculateTrend = (direction: string) => {
      const lastAvg = last24h
        .filter(d => d.direction === direction)
        .reduce((sum, d) => sum + d.count, 0) / Math.max(1, last24h.filter(d => d.direction === direction).length);

      const prevAvg = previous24h
        .filter(d => d.direction === direction)
        .reduce((sum, d) => sum + d.count, 0) / Math.max(1, previous24h.filter(d => d.direction === direction).length);

      const trend = lastAvg - prevAvg;
      return Math.max(0, lastAvg + trend); // Apply trend but don't go negative
    };

    return {
      north: Math.round(calculateTrend('NORTH')),
      south: Math.round(calculateTrend('SOUTH')),
      east: Math.round(calculateTrend('EAST')),
      west: Math.round(calculateTrend('WEST'))
    };
  }

  /**
   * Calculate prediction confidence based on data availability
   */
  private static calculateConfidence(historicalData: any[], targetTime: Date): number {
    const targetHour = targetTime.getHours();
    const targetDay = targetTime.getDay();

    // Count similar historical data points
    const similarDataPoints = historicalData.filter(data => {
      const dataHour = data.timestamp.getHours();
      const dataDay = data.timestamp.getDay();
      return dataHour === targetHour && Math.abs(dataDay - targetDay) <= 1;
    }).length;

    // Base confidence on data availability
    if (similarDataPoints >= 20) return 0.9;
    if (similarDataPoints >= 10) return 0.7;
    if (similarDataPoints >= 5) return 0.5;
    if (similarDataPoints >= 2) return 0.3;
    return 0.1;
  }

  /**
   * Get prediction accuracy metrics
   */
  static async getPredictionAccuracy(junctionId: string, days: number = 7) {
    const Prediction = await getPredictionModel();
    const VehicleCount = await getVehicleCountModel();

    const startDate = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

    // Get predictions created in the past N days
    const predictions = await Prediction.find({
      junctionId,
      createdAt: { $gte: startDate, $lte: new Date() }
    });

    const accuracyMetrics = {
      totalPredictions: predictions.length,
      directions: {
        north: { predictions: 0, totalError: 0, avgError: 0 },
        south: { predictions: 0, totalError: 0, avgError: 0 },
        east: { predictions: 0, totalError: 0, avgError: 0 },
        west: { predictions: 0, totalError: 0, avgError: 0 }
      }
    };

    for (const prediction of predictions) {
      // Get actual counts around the target time (±30 minutes)
      const predictionTime = new Date(prediction.targetDate);
      predictionTime.setHours(prediction.targetHour, prediction.targetMinute, 0, 0);
      
      const actualCounts = await VehicleCount.find({
        junctionId,
        direction: prediction.direction,
        timestamp: {
          $gte: new Date(predictionTime.getTime() - 30 * 60 * 1000), // 30 min window before
          $lte: new Date(predictionTime.getTime() + 30 * 60 * 1000)  // 30 min window after
        }
      });

      // Calculate error
      if (actualCounts.length > 0) {
        const actual = actualCounts.reduce((sum, ac) => sum + (ac.count || 0), 0);
        if (actual > 0) {
          const error = Math.abs(prediction.predictedCount - actual) / actual; // Percentage error
          const dirKey = prediction.direction.toLowerCase() as 'north' | 'south' | 'east' | 'west';
          
          if (dirKey in accuracyMetrics.directions) {
            accuracyMetrics.directions[dirKey].predictions++;
            accuracyMetrics.directions[dirKey].totalError += error;
          }
        }
      }
    }

    // Calculate average errors
    (Object.keys(accuracyMetrics.directions) as ('north' | 'south' | 'east' | 'west')[]).forEach(dir => {
      const dirData = accuracyMetrics.directions[dir];
      if (dirData.predictions > 0) {
        dirData.avgError = dirData.totalError / dirData.predictions;
      }
    });

    return accuracyMetrics;
  }
}