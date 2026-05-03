import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { hashPassword, verifyToken } from '@/lib/auth';
import { sanitizeStr, validateName, validateEmail, validatePassword, validatePhone, firstError } from '@/lib/validate';

export async function POST(req: NextRequest) {
  try {
    const token = req.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json({ error: 'Only admins can create police accounts' }, { status: 403 });
    }

    await connectDB();

    const body = await req.json();
    const name  = sanitizeStr(body.name ?? '');
    const email = sanitizeStr(body.email ?? '').toLowerCase();
    const password: string = body.password ?? '';
    const phone = sanitizeStr(body.phone ?? '');

    const err = firstError([
      validateName(name),
      validateEmail(email),
      validatePassword(password),
      phone ? validatePhone(phone) : null,
    ]);
    if (err) return NextResponse.json({ error: err }, { status: 400 });

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return NextResponse.json({ error: 'An account with this email already exists.' }, { status: 400 });
    }

    const hashedPassword = await hashPassword(password);

    const user = new User({
      name,
      email,
      password: hashedPassword,
      phone: phone || undefined,
      role: 'police',
    });

    await user.save();

    return NextResponse.json(
      { success: true, user: { id: user._id, name: user.name, email: user.email, role: user.role } },
      { status: 201 }
    );
  } catch (error: any) {
    console.error('Police creation error:', error);
    return NextResponse.json({ error: error.message || 'Failed to create police account' }, { status: 500 });
  }
}
