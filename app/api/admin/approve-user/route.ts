import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { hashPassword } from '@/lib/auth';
import { sendSMS } from '@/lib/sms';
import crypto from 'crypto';

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const { userId } = await req.json();

    if (!userId) {
      return NextResponse.json({ error: 'User ID is required' }, { status: 400 });
    }

    const user = await User.findById(userId);
    if (!user) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }

    if (user.status === 'active') {
      return NextResponse.json({ error: 'User is already active' }, { status: 400 });
    }

    // Check if the user already has an email and password (legacy registration)
    if (user.email && user.password && user.password.trim() !== '') {
      user.status = 'active';
      user.isVerified = true;
      user.mustResetPassword = false;
      await user.save();

      const message = `ATPMS: Your account has been approved!\nYou can now log in using your registered email and password.\nLogin at: ${process.env.NEXT_PUBLIC_BASE_URL || 'atpms.lk'}`;
      const smsSent = await sendSMS(user.phone, message);

      return NextResponse.json({
        success: true,
        message: 'Legacy user approved successfully.',
        smsSent,
        legacy: true
      });
    }

    // New Flow: Generate Username and Temporary Password
    // Format: ROLE-NIC-PREFIX (e.g., POL-2000123)
    const rolePrefix = user.role.substring(0, 3).toUpperCase();
    const nicPart = user.nic ? user.nic.substring(0, 7) : Math.random().toString(36).substring(2, 7).toUpperCase();
    const username = `${rolePrefix}-${nicPart}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;

    // Generate Temporary Password
    const tempPassword = crypto.randomBytes(4).toString('hex'); // 8 chars
    const hashedPassword = await hashPassword(tempPassword);

    // Generate OTP
    const otp = Math.floor(100000 + Math.random() * 900000).toString(); // 6 digits

    // Update User
    user.username = username;
    user.password = hashedPassword;
    user.otp = otp;
    user.status = 'active';
    user.isVerified = true;
    user.mustResetPassword = true;
    user.otpExpiry = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

    await user.save();

    // Send SMS
    const message = `ATPMS: Your account is approved!\nUser: ${username}\nPass: ${tempPassword}\nOTP: ${otp}\nLogin at: ${process.env.NEXT_PUBLIC_BASE_URL || 'atpms.lk'}`;
    
    const smsSent = await sendSMS(user.phone, message);

    return NextResponse.json({
      success: true,
      message: 'User approved and credentials sent.',
      smsSent,
      credentials: {
        username,
        tempPassword,
        otp
      }
    });

  } catch (error: any) {
    console.error('Approval error:', error);
    return NextResponse.json(
      { error: error.message || 'Approval failed' },
      { status: 500 }
    );
  }
}
