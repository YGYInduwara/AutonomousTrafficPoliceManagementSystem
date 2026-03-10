import mongoose, { Schema, Document } from 'mongoose';

export type NotificationType =
  | 'hearing_scheduled'
  | 'hearing_declined'
  | 'hearing_extended'
  | 'hearing_rescheduled'
  | 'reminder_week'
  | 'reminder_day'
  | 'zone_warning'           // citizen entered a high-risk area
  | 'sos_received'           // police officer received a citizen SOS
  | 'emergency_dispatched'   // citizen informed their SOS was accepted
  | 'duty_assigned';         // officer notified of a new duty assignment

export interface INotification extends Document {
  user_id: mongoose.Types.ObjectId;
  type: NotificationType;
  title: string;
  body: string;
  schedule_id?: mongoose.Types.ObjectId;
  emergency_alert_id?: mongoose.Types.ObjectId;
  is_read: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    user_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: [
        'hearing_scheduled',
        'hearing_declined',
        'hearing_extended',
        'hearing_rescheduled',
        'reminder_week',
        'reminder_day',
        'zone_warning',
        'sos_received',
        'emergency_dispatched',
        'duty_assigned',
      ],
      required: true,
    },
    title: { type: String, required: true },
    body: { type: String, required: true },
    schedule_id: {
      type: Schema.Types.ObjectId,
      ref: 'CourtSchedule',
      default: undefined,
    },
    emergency_alert_id: {
      type: Schema.Types.ObjectId,
      ref: 'EmergencyAlert',
      default: undefined,
    },
    is_read: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

// Compound index for user notification listing and cron dedup checks
NotificationSchema.index({ user_id: 1, is_read: 1, createdAt: -1 });
NotificationSchema.index({ schedule_id: 1, type: 1 });

// Delete the cached model so schema changes (new enum values) are always picked up
// after a hot-reload or cold start. Safe in both dev and serverless production.
if (mongoose.models.Notification) {
  delete (mongoose.models as Record<string, unknown>).Notification;
}

const Notification = mongoose.model<INotification>('Notification', NotificationSchema);

export default Notification;
