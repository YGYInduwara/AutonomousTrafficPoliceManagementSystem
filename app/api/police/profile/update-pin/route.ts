import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { verifyToken, hashPassword, comparePasswords } from '@/lib/auth';

export async function PATCH(request: NextRequest) {
    try {
        // ── Auth ──
        const authHeader = request.headers.get('authorization');
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return NextResponse.json({ message: 'Unauthorized' }, { status: 401 });
        }

        const token = authHeader.substring(7);
        const decoded = verifyToken(token);

        if (!decoded || !decoded.userId) {
            return NextResponse.json({ message: 'Invalid token' }, { status: 401 });
        }

        await connectDB();

        const { currentPin, newPin } = await request.json();

        // ── Validate inputs ──
        if (!newPin) {
            return NextResponse.json(
                { message: 'New PIN is required.' },
                { status: 400 }
            );
        }

        if (newPin.length < 4) {
            return NextResponse.json(
                { message: 'PIN must be at least 4 digits.' },
                { status: 400 }
            );
        }

        // ── Get officer with PIN ──
        const user = await User.findById(decoded.userId).select('+pin');

        if (!user) {
            return NextResponse.json({ message: 'User not found.' }, { status: 404 });
        }

        if (!['police', 'officer'].includes(user.role)) {
            return NextResponse.json(
                { message: 'Only officers can update their PIN.' },
                { status: 403 }
            );
        }

        // ── Verify current PIN (if officer has one set) ──
        if (currentPin && user.pin) {
            let pinMatch = false;
            if (user.pin.startsWith('$2')) {
                pinMatch = await comparePasswords(currentPin, user.pin);
            } else {
                pinMatch = currentPin === user.pin;
            }

            if (!pinMatch) {
                return NextResponse.json(
                    { message: 'Current PIN is incorrect.' },
                    { status: 401 }
                );
            }
        }

        // ── Hash and save new PIN ──
        const hashedPin = await hashPassword(newPin);
        user.pin = hashedPin;
        await user.save();

        return NextResponse.json({
            success: true,
            message: 'PIN updated successfully.',
        });
    } catch (error) {
        console.error('Update PIN error:', error);
        return NextResponse.json(
            { message: error instanceof Error ? error.message : 'Failed to update PIN.' },
            { status: 500 }
        );
    }
}
