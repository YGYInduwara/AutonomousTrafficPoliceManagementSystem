import mongoose, { Schema, Document } from 'mongoose';

export interface IDutyAssignment extends Document {
  officer_id: mongoose.Types.ObjectId;
  officer_name: string;
  officer_phone: string;
  buddy_officer_id?: mongoose.Types.ObjectId;
  buddy_officer_name?: string;
  buddy_officer_phone?: string;
  duty_location: string;
  latitude?: number;
  longitude?: number;
  duty_start_time: Date;
  duty_end_time: Date;
  high_risk_area: boolean;
  fines_in_area: number;
  sos_in_area: number;
  session_number: number;
  notification_sent: boolean;
  sms_sent: boolean;
  sms_sent_at?: Date;
  sms_message?: string;
  sms_response?: string;
  createdAt: Date;
  updatedAt: Date;
}

const DutyAssignmentSchema = new Schema<IDutyAssignment>(
  {
    officer_id: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    officer_name:  { type: String, required: true },
    officer_phone: { type: String, required: true },
    buddy_officer_id:    { type: Schema.Types.ObjectId, ref: 'User', default: undefined },
    buddy_officer_name:  { type: String, default: undefined },
    buddy_officer_phone: { type: String, default: undefined },
    duty_location: { type: String, required: true },
    latitude:  { type: Number, default: undefined, min: [-90,  'Invalid latitude'],  max: [90,  'Invalid latitude']  },
    longitude: { type: Number, default: undefined, min: [-180, 'Invalid longitude'], max: [180, 'Invalid longitude'] },
    duty_start_time: { type: Date, required: true, index: true },
    duty_end_time:   { type: Date, required: true },
    high_risk_area: { type: Boolean, default: false, index: true },
    fines_in_area:  { type: Number, default: 0 },
    sos_in_area:    { type: Number, default: 0 },
    session_number: { type: Number, default: 1 },
    notification_sent: { type: Boolean, default: false },
    sms_sent:    { type: Boolean, default: false, index: true },
    sms_sent_at: { type: Date, default: undefined },
    sms_message: { type: String, default: undefined },
    sms_response:{ type: String, default: undefined },
  },
  { timestamps: true }
);

const DutyAssignment =
  mongoose.models.DutyAssignment ||
  mongoose.model<IDutyAssignment>('DutyAssignment', DutyAssignmentSchema);

export default DutyAssignment;
