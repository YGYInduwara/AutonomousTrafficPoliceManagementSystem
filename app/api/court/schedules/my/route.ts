import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import CourtSchedule from '@/models/CourtSchedule';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

// GET /api/court/schedules/my — citizen fetches their own hearings
// Query: vault_id (optional, filter by vault string id)
export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const token = request.headers.get('authorization')?.replace('Bearer ', '') ?? null;
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const vaultIdStr = searchParams.get('vault_id');

    const query: any = {};

    // Citizens can only see their own; court staff/admin can filter by vault
    if (decoded.role === 'user') {
      query.citizen_id = new mongoose.Types.ObjectId(decoded.userId);
    } else if (!['court_staff', 'admin', 'judge'].includes(decoded.role)) {
      return NextResponse.json({ success: false, message: 'Access denied' }, { status: 403 });
    }

    if (vaultIdStr) {
      // vault_id here is the Vault string id (e.g. "VLT-..."), need to resolve to ObjectId
      const Vault = (await import('@/models/Vault')).default;
      const vault = await Vault.findOne({ vault_id: vaultIdStr }).lean();
      if (vault) query.vault_id = (vault as any)._id;
    }

    const schedules = await CourtSchedule.find(query)
      .populate('vault_id', 'vault_id status')
      .populate('fine_id', 'violation_name fine_amount driver_name vehicle_number')
      .populate('citizen_id', 'name email phone')
      .populate('judge_id', 'name email')
      .populate('availability_id')
      .sort({ hearing_date: -1 })
      .lean();

    return NextResponse.json({ success: true, data: schedules }, { status: 200 });
  } catch (error) {
    console.error('GET /api/court/schedules/my error:', error);
    return NextResponse.json({ success: false, message: 'Failed to fetch hearings' }, { status: 500 });
  }
}
