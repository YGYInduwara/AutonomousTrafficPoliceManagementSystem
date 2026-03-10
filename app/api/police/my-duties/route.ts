import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import DutyAssignment from '@/models/DutyAssignment';
import { verifyToken } from '@/lib/auth';

/**
 * GET /api/police/my-duties
 *
 * Buddy inference strategy (works for both old and new records):
 *   1. Fetch this officer's own DutyAssignment records.
 *   2. For any record that is missing buddy_officer_name, query the DB for
 *      another record that shares the exact same duty_location + duty_start_time
 *      + duty_end_time but belongs to a different officer — that officer IS the buddy.
 *   3. Merge the buddy name/phone into the record before returning.
 *
 * Returns { duties: active[], archived[] } both server-side deduplicated.
 */
export async function GET(req: NextRequest) {
  try {
    const token = req.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'police') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await connectDB();

    const now           = new Date();
    const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

    // ── Step 1: Fetch this officer's own records ──────────────────────────────
    const ownRecords = await DutyAssignment.find({
      officer_id:      decoded.userId,
      duty_start_time: { $gte: thirtyDaysAgo },
    })
      .sort({ duty_start_time: 1 })
      .lean();

    // ── Step 2: For records without buddy data, look up the paired record ─────
    const missingBuddy = ownRecords.filter(d => !d.buddy_officer_name);

    let pairedMap = new Map<string, { name: string; phone: string }>();

    if (missingBuddy.length > 0) {
      // Query for records in the same session slots but belonging to another officer.
      // This works even if buddy_officer_id was never saved (old data).
      const orConditions = missingBuddy.map(d => ({
        duty_location:   d.duty_location,
        duty_start_time: d.duty_start_time,
        duty_end_time:   d.duty_end_time,
        officer_id:      { $ne: decoded.userId },
      }));

      const pairedRecords = await DutyAssignment.find({ $or: orConditions })
        .select('duty_location duty_start_time duty_end_time officer_name officer_phone')
        .lean();

      for (const p of pairedRecords) {
        const key = `${p.duty_location}|${p.duty_start_time}|${p.duty_end_time}`;
        if (!pairedMap.has(key) && p.officer_name) {
          pairedMap.set(key, {
            name:  String(p.officer_name),
            phone: String(p.officer_phone || ''),
          });
        }
      }
    }

    // ── Step 3: Merge buddy data into own records ─────────────────────────────
    const merged = ownRecords.map(d => {
      if (!d.buddy_officer_name) {
        const key    = `${d.duty_location}|${d.duty_start_time}|${d.duty_end_time}`;
        const paired = pairedMap.get(key);
        if (paired) {
          return { ...d, buddy_officer_name: paired.name, buddy_officer_phone: paired.phone };
        }
      }
      return d;
    });

    // ── Step 4: Deduplicate (same session assigned twice — shouldn't happen) ──
    const seen   = new Set<string>();
    const unique = merged.filter(d => {
      const key = `${d.duty_location}|${d.duty_start_time}|${d.duty_end_time}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });

    // ── Step 5: Split active vs archived ─────────────────────────────────────
    const active   = unique.filter(d => new Date(d.duty_end_time as string) >= now);
    const archived = unique.filter(d => new Date(d.duty_end_time as string) <  now);

    return NextResponse.json({ success: true, duties: active, archived });
  } catch (error: any) {
    console.error('[police/my-duties]', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
