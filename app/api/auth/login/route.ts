import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { comparePasswords, generateToken } from '@/lib/auth';

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const { email, password } = await req.json();

    if (!email || !password) {
      return NextResponse.json(
        { error: 'Please provide email and password' },
        { status: 400 }
      );
    }

<<<<<<< HEAD
    const user = await User.findOne({ email: email.toLowerCase(), isActive: true }).select(
      '+password'
    );
=======
    const user = await User.findOne({ email: email.toLowerCase() }).select('+password');
>>>>>>> origin/development

    if (!user) {
      return NextResponse.json(
        { error: 'Invalid credentials' },
        { status: 401 }
      );
    }

    const passwordMatch = await comparePasswords(password, user.password);
    if (!passwordMatch) {
      return NextResponse.json(
        { error: 'Invalid credentials' },
        { status: 401 }
      );
    }

<<<<<<< HEAD
    // Update last login
    user.lastLogin = new Date();
    await user.save();

    const token = generateToken(user._id.toString(), user.role);

    // Map role to route
    const roleRoutes: Record<string, string> = {
      police: '/police/dashboard',
      court: '/court/dashboard',
      victim: '/user/dashboard',
      user: '/user/dashboard',
      admin: '/admin/dashboard',
    };

    const redirectRoute = roleRoutes[user.role] || '/dashboard';

=======
    const token = generateToken(user._id.toString(), user.role);

>>>>>>> origin/development
    return NextResponse.json(
      {
        success: true,
        token,
        user: {
          id: user._id,
<<<<<<< HEAD
          userId: user.userId,
=======
>>>>>>> origin/development
          name: user.name,
          email: user.email,
          role: user.role,
        },
<<<<<<< HEAD
        redirectRoute,
=======
>>>>>>> origin/development
      },
      { status: 200 }
    );
  } catch (error: any) {
    console.error('Login error:', error);
<<<<<<< HEAD
    // Return detailed error for debugging
    return NextResponse.json(
      { 
        error: error.message || 'Login failed',
        details: process.env.NODE_ENV === 'development' ? error.toString() : undefined
      },
=======
    return NextResponse.json(
      { error: error.message || 'Login failed' },
>>>>>>> origin/development
      { status: 500 }
    );
  }
}
