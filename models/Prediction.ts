import mongoose, { Schema, Document } from 'mongoose';
import { getTrafficDB } from '@/lib/traffic-db';
import { IPrediction, Direction, PredictionType } from '@/lib/traffic-types';

const PredictionSchema = new Schema<IPrediction>(
  {
    junctionId: { type: String, required: true },
    direction: { type: String, enum: ['NORTH', 'SOUTH', 'EAST', 'WEST'], required: true },
    predictedCount: { type: Number, required: true },
    actualCount: { type: Number },
    predictionType: { type: String, enum: ['WEEKLY_PATTERN', 'YEARLY_PATTERN', 'REALTIME_TREND', 'NEIGHBOR_BASED'], required: true },
    confidence: { type: Number, required: true, min: 0, max: 1 },
    basedOn: {
      lastWeekSameDay: { type: Number },
      lastYearSameDate: { type: Number },
      neighborJunctionData: { type: Schema.Types.Mixed },
      recentTrend: [{ type: Number }],
    },
    targetDate: { type: String, required: true },
    targetDayOfWeek: { type: String, required: true },
    targetHour: { type: Number, required: true },
    targetMinute: { type: Number, required: true },
  },
  { timestamps: true }
);

PredictionSchema.index({ junctionId: 1, targetDate: 1 });

let cachedModel: mongoose.Model<IPrediction> | null = null;

export async function getPredictionModel() {
  if (cachedModel) return cachedModel;
  const conn = await getTrafficDB();
  cachedModel = conn.models.Prediction || conn.model<IPrediction>('Prediction', PredictionSchema, 'traffic_predictions');
  return cachedModel;
}
