import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  name: string;
  email?: string;
  password?: string;
  username?: string;
  otp?: string;
  otpExpiry?: Date;
  status?: 'pending' | 'active' | 'banned';
  phone?: string;
  nic?: string;
  gender?: 'male' | 'female' | 'other';
  role: 'user' | 'police' | 'admin' | 'court_staff' | 'judge' | 'lawyer' | 'police_station';
  officerId?: string;
  department?: string;
  branch?: string;
  bank_account?: {
    bank_name: string;
    account_number: string;
    account_holder: string;
    branch: string;
  };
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
  banExpiresAt?: Date;
  banReason?: string;
}

const UserSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: [true, 'Please provide a name'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name must not exceed 100 characters'],
    },
    email: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true,
      required: false,
      maxlength: [254, 'Email must not exceed 254 characters'],
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Please provide a valid email address'],
      sparse: true,
    },
    password: {
      type: String,
      required: false,
      select: false,
    },
    username: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    otp: {
      type: String,
      select: false,
    },
    otpExpiry: {
      type: Date,
    },
    status: {
      type: String,
      enum: ['pending', 'active', 'banned'],
      default: 'pending',
    },
    phone: {
      type: String,
      trim: true,
      maxlength: [20, 'Phone number must not exceed 20 characters'],
    },
    nic: {
      type: String,
      trim: true,
      uppercase: true,
      maxlength: [12, 'NIC must not exceed 12 characters'],
      sparse: true,
      unique: true,
    },
    gender: {
      type: String,
      enum: ['male', 'female', 'other'],
      default: undefined,
    },
    role: {
      type: String,
      enum: ['user', 'police', 'admin', 'court_staff', 'judge', 'lawyer', 'police_station'],
      default: 'user',
      required: true,
    },
    officerId: {
      type: String,
      default: undefined,
      index: true,
    },
    department: {
      type: String,
      default: undefined,
    },
    branch: {
      type: String,
      default: undefined,
      index: true,
    },
    bank_account: {
      bank_name: { type: String, default: undefined },
      account_number: { type: String, default: undefined },
      account_holder: { type: String, default: undefined },
      branch: { type: String, default: undefined },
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
      min: [0, 'Hourly rate cannot be negative'],
      max: [100000, 'Hourly rate must not exceed 100,000'],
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
    banExpiresAt: {
      type: Date,
      default: null,
    },
    banReason: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

if (process.env.NODE_ENV === 'development') {
  // In development, delete the model from mongoose to ensure schema changes are applied
  if (mongoose.models.User) {
    delete mongoose.models.User;
  }
}

export default mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
