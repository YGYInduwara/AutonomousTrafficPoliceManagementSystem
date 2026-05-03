import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { verifyToken, hashPassword } from '@/lib/auth';
import { sendSMS } from '@/lib/sms';

export async function PATCH(req: NextRequest) {
    try {
        await connectDB();

        // ── Authenticate — admin only ──
        const token = req.headers.get('authorization')?.replace('Bearer ', '');
        if (!token) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized' },
                { status: 401 }
            );
        }

        const decoded = verifyToken(token);
        if (!decoded || decoded.role !== 'admin') {
            return NextResponse.json(
                { success: false, error: 'Only admins can approve officers.' },
                { status: 403 }
            );
        }

        // ── Get officer ID from request body ──
        const { _id } = await req.json();
        if (!_id) {
            return NextResponse.json(
                { success: false, error: 'Officer _id is required.' },
                { status: 400 }
            );
        }

        const officer = await User.findById(_id);
        if (!officer) {
            return NextResponse.json(
                { success: false, error: 'Officer not found.' },
                { status: 404 }
            );
        }

        if (officer.status === 'active') {
            return NextResponse.json(
                { success: false, error: 'This officer is already approved.' },
                { status: 400 }
            );
        }

        // ── Generate Badge ID & PIN ──
        const nicSuffix = (officer.nic || 'XXXX').slice(-4).toUpperCase();
        const randomSuffix = Math.floor(10 + Math.random() * 90);
        const badgeId = `POL-${nicSuffix}-${randomSuffix}`;

        const plainPin = Math.floor(1000 + Math.random() * 9000).toString();
        const hashedPin = await hashPassword(plainPin);

        // ── Update officer document ──
        officer.status = 'active';
        officer.badgeNumber = badgeId;
        officer.pin = hashedPin;
        officer.isVerified = true;
        await officer.save();

        // ── Send SMS with credentials ──
        const phone = officer.mobileNumber || officer.phone;
        let smsSent = false;

        if (phone) {
            const smsMessage =
                `ATPMS - Your account has been approved!\n` +
                `Badge ID: ${badgeId}\n` +
                `PIN: ${plainPin}\n` +
                `Use these to log in at the ATPMS portal.`;

            smsSent = await sendSMS(phone, smsMessage);
        }

        return NextResponse.json(
            {
                success: true,
                message: 'Officer approved successfully.',
                officer: {
                    _id: officer._id,
                    name: officer.name,
                    nic: officer.nic,
                    badgeNumber: badgeId,
                    status: 'active',
                },
                smsSent,
                // Include plain PIN in response so admin can relay it manually if SMS fails
                ...(smsSent ? {} : { generatedPin: plainPin, generatedBadge: badgeId }),
            },
            { status: 200 }
        );
    } catch (error: any) {
        console.error('Approve-officer error:', error);
        return NextResponse.json(
            { success: false, error: error.message || 'Approval failed.' },
            { status: 500 }
        );
    }
}
