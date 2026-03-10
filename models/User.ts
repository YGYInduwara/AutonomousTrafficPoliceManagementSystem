import mongoose, { Schema, Document } from 'mongoose';

export interface IUser extends Document {
  name: string;
  email: string;
  password: string;
  phone?: string;
  nic?: string;
  gender?: 'male' | 'female' | 'other';
  role: 'user' | 'police' | 'admin' | 'court_staff' | 'judge' | 'lawyer';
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
      required: [true, 'Please provide an email'],
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: [254, 'Email must not exceed 254 characters'],
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/, 'Please provide a valid email address'],
    },
    password: {
      type: String,
      required: [true, 'Please provide a password'],
      minlength: [8, 'Password must be at least 8 characters'],
      maxlength: [128, 'Password must not exceed 128 characters'],
      select: false,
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
      enum: ['user', 'police', 'admin', 'court_staff', 'judge', 'lawyer'],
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
  },
  {
    timestamps: true,
  }
);

export default mongoose.models.User || mongoose.model<IUser>('User', UserSchema);
