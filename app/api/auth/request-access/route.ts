import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';

export async function POST(req: NextRequest) {
    try {
        await connectDB();

        const { name, nic, mobileNumber } = await req.json();

        // ── Validate required fields ──
        if (!name || !nic || !mobileNumber) {
            return NextResponse.json(
                { success: false, error: 'Name, NIC, and mobile number are required.' },
                { status: 400 }
            );
        }

        // ── Check for duplicate NIC ──
        const existing = await User.findOne({ nic: nic.trim().toUpperCase() });
        if (existing) {
            return NextResponse.json(
                { success: false, error: 'An account with this NIC already exists.' },
                { status: 409 }
            );
        }

        // ── Create pending officer ──
        const officer = new User({
            name: name.trim(),
            nic: nic.trim().toUpperCase(),
            mobileNumber: mobileNumber.trim(),
            role: 'police',
            status: 'pending',
            isVerified: false,
        });

        await officer.save();

        return NextResponse.json(
            {
                success: true,
                message:
                    'Access request submitted. You will receive your Badge ID and PIN via SMS once an administrator approves your account.',
                officerId: officer._id,
            },
            { status: 201 }
        );
    } catch (error: any) {
        console.error('Request-access error:', error);

        // Handle Mongoose duplicate-key error gracefully
        if (error.code === 11000) {
            return NextResponse.json(
                { success: false, error: 'An account with this NIC already exists.' },
                { status: 409 }
            );
        }

        return NextResponse.json(
            { success: false, error: error.message || 'Registration failed.' },
            { status: 500 }
        );
    }
}
