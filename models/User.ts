import mongoose from 'mongoose';

export interface IUser extends mongoose.Document {
  userId: string;
  name: string;
  email: string;
  password: string;
  phone?: string;
  nic?: string;
  badgeNumber?: string;
  role: 'user' | 'police' | 'court' | 'victim' | 'admin';
  isActive: boolean;
  lastLogin?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: [true, 'Please provide a userId'],
      unique: true,
      trim: true,
    },
    name: {
      type: String,
      required: [true, 'Please provide a name'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Please provide an email'],
      unique: true,
      lowercase: true,
      match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email'],
    },
    password: {
      type: String,
      required: [true, 'Please provide a password'],
      minlength: 6,
      select: false,
    },
    phone: {
      type: String,
      trim: true,
    },
    nic: {
      type: String,
      trim: true,
    },
    badgeNumber: {
      type: String,
      trim: true,
    },
    role: {
      type: String,
      enum: ['user', 'police', 'court', 'victim', 'admin'],
      default: 'user',
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    lastLogin: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

// Indices are already created by unique: true constraints

export default mongoose.models.User || mongoose.model('User', UserSchema);
