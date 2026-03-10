import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import DutyAssignment from '@/models/DutyAssignment';
import { verifyToken } from '@/lib/auth';

/* ═══════════════════════════════════════════════════════════════════════
   GET /api/police/my-duties

   Returns ONLY current or upcoming DutyAssignment records for the
   currently logged-in police officer.  Past duties (assignedDate < today)
   are automatically hidden from the officer's view (auto-clear).
   Since DutyAssignment stores officers as { name, phone } (Buddy System),
   we look up the officer's name and phone from the User collection and
   match against both fields for maximum accuracy.
   ═══════════════════════════════════════════════════════════════════════ */

export async function GET(req: NextRequest) {
    try {
        // ── Auth ─────────────────────────────────────────────────────
        const token = req.headers.get('authorization')?.replace('Bearer ', '');
        if (!token) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized — no token provided.' },
                { status: 401 }
            );
        }

        const decoded = verifyToken(token);
        if (!decoded || !decoded.userId) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized — invalid or expired token.' },
                { status: 401 }
            );
        }

        await connectDB();

        // ── Find the logged-in officer ───────────────────────────────
        const officer = await User.findById(decoded.userId)
            .select('name phone mobileNumber badgeNumber role')
            .lean() as any;

        if (!officer) {
            return NextResponse.json(
                { success: false, error: 'Officer account not found.' },
                { status: 404 }
            );
        }

        // Verify the user is actually a police officer
        if (!['police', 'officer'].includes(officer.role)) {
            return NextResponse.json(
                { success: false, error: 'Forbidden — this endpoint is for police officers only.' },
                { status: 403 }
            );
        }

        // ── Build query to match this officer in the officers array ──
        // DutyAssignment stores officers as { name, phone }.
        // Match by name, and also by phone/mobileNumber for extra safety.
        const phoneNumber = officer.mobileNumber || officer.phone || '';

        const matchConditions: any[] = [];

        // Always match by name
        if (officer.name) {
            matchConditions.push({ 'officers.name': officer.name });
        }

        // Also match by phone if available
        if (phoneNumber) {
            matchConditions.push({ 'officers.phone': phoneNumber });
        }

        if (matchConditions.length === 0) {
            return NextResponse.json(
                { success: false, error: 'Cannot identify officer — missing name and phone.' },
                { status: 400 }
            );
        }

        // ── Query ALL DutyAssignments for this officer ─────────────
        const allDuties = await DutyAssignment.find({ $or: matchConditions })
            .sort({ assignedDate: 1, time: 1 })
            .lean();

        // ── Auto-Clear: Strictly hide past duties ────────────────────
        // Officers should ONLY see current or future duties.
        // Past duties remain in the Admin panel but disappear here.
        const today = new Date().toISOString().split('T')[0]; // e.g. "2026-03-10"

        const upcomingDuties = allDuties.filter((duty: any) => {
            // If duty has an assignedDate, only keep it if >= today
            if (duty.assignedDate && duty.assignedDate.length > 0) {
                return duty.assignedDate >= today;
            }
            // Legacy records without assignedDate are old history — hide them
            return false;
        });

        // ── Enrich each duty with buddy info ─────────────────────────
        const enrichedDuties = upcomingDuties.map((duty: any) => {
            // Find the buddy (the OTHER officer in the pair)
            const buddy = duty.officers?.find(
                (o: any) => o.name !== officer.name
            ) || null;

            return {
                _id: duty._id,
                locationName: duty.locationName,
                centroidLat: duty.centroidLat,
                centroidLng: duty.centroidLng,
                patrolRadius: duty.patrolRadius,
                timeWindow: duty.timeWindow,
                assignedDate: duty.assignedDate || '',
                time: duty.time || '',
                officers: duty.officers,
                buddy: buddy
                    ? { name: buddy.name, phone: buddy.phone }
                    : null,
                createdAt: duty.createdAt,
            };
        });

        return NextResponse.json(
            {
                success: true,
                officer: {
                    name: officer.name,
                    badgeNumber: officer.badgeNumber || 'N/A',
                },
                totalDuties: enrichedDuties.length,
                duties: enrichedDuties,
            },
            { status: 200 }
        );
    } catch (error: any) {
        console.error('[my-duties] Error:', error);
        return NextResponse.json(
            { success: false, error: error.message || 'Failed to fetch duties.' },
            { status: 500 }
        );
    }
}
