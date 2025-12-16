import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { hashPassword, generateToken } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const { email, password, name, phone, role } = await req.json();

    if (!email || !password || !name) {
      return NextResponse.json(
        { error: 'Email, password, and name required' },
        { status: 400 }
      );
    }

    const validRoles = ['user', 'police', 'admin'];
    const userRole = validRoles.includes(role) ? role : 'user';

    const hashedPassword = await hashPassword(password);

    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      return NextResponse.json(
        { error: 'Email already exists' },
        { status: 400 }
      );
    }

    const user = new User({
      email: email.toLowerCase(),
      password: hashedPassword,
      name,
      phone: phone || undefined,
      role: userRole,
    });

    await user.save();

    const token = generateToken(user._id.toString(), userRole);

    return NextResponse.json(
      {
        success: true,
        token,
        user: {
          id: user._id,
          email: user.email,
          name: user.name,
          role: user.role,
        },
      },
      { status: 201 }
    );
  } catch (error: any) {
    console.error(error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
