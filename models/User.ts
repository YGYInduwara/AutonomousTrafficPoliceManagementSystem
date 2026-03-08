import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  name: string;
  email?: string;
  password?: string;
  phone?: string;
  mobileNumber?: string;
  nic?: string;
  gender?: 'male' | 'female' | 'other';
  role: 'user' | 'police' | 'officer' | 'admin' | 'court_staff' | 'judge' | 'lawyer';
  officerId?: string;
  badgeNumber?: string;
  pin?: string;
  status?: 'pending' | 'active';
  department?: string;
  courtId?: string;
  barCouncilId?: string;
  specialization?: string;
  rating?: number;
  hourlyRate?: number;
  isVerified: boolean;
  mustResetPassword?: boolean;
  isAutoCreated?: boolean;
  language_preference?: 'en' | 'si' | 'ta';
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: [true, 'Please provide a name'],
      trim: true,
    },
    email: {
      type: String,
      unique: true,
      sparse: true,
      lowercase: true,
      default: undefined,
      match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email'],
    },
    password: {
      type: String,
      default: undefined,
      select: false,
    },
    phone: {
      type: String,
      trim: true,
    },
    mobileNumber: {
      type: String,
      trim: true,
      default: undefined,
    },
    nic: {
      type: String,
      trim: true,
      unique: true,
      sparse: true,
      default: undefined,
    },
    gender: {
      type: String,
      enum: ['male', 'female', 'other'],
      default: undefined,
    },
    role: {
      type: String,
      enum: ['user', 'police', 'officer', 'admin', 'court_staff', 'judge', 'lawyer'],
      default: 'user',
      required: true,
    },
    officerId: {
      type: String,
      default: undefined,
      index: true,
    },
    badgeNumber: {
      type: String,
      unique: true,
      sparse: true,
      default: undefined,
      index: true,
    },
    pin: {
      type: String,
      default: undefined,
      select: false,
    },
    status: {
      type: String,
      enum: ['pending', 'active'],
      default: 'pending',
    },
    department: {
      type: String,
      default: undefined,
    },
    courtId: {
      type: String,
      default: undefined,
    },
    barCouncilId: {
      type: String,
      default: undefined,
    },
    specialization: {
      type: String,
      default: undefined,
    },
    rating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    hourlyRate: {
      type: Number,
      default: undefined,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    mustResetPassword: {
      type: Boolean,
      default: false,
    },
    isAutoCreated: {
      type: Boolean,
      default: false,
    },
    language_preference: {
      type: String,
      enum: ['en', 'si', 'ta'],
      default: 'en',
    },
  },
  {
    timestamps: true,
  }
);

export default mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
