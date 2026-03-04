import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import ActivityLog from '@/models/ActivityLog';
import Vault from '@/models/Vault';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

// GET /api/vaults/[vaultId]/activity — fetch activity log for a vault
// Query params: limit (default 50), action (filter by action slug)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ vaultId: string }> }
) {
  try {
    await connectDB();
    const { vaultId } = await params;

    const token = request.headers.get('authorization')?.replace('Bearer ', '') ?? null;
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const vault = await Vault.findOne({ vault_id: vaultId }).lean();
    if (!vault) return NextResponse.json({ success: false, message: 'Vault not found' }, { status: 404 });

    const userId = new mongoose.Types.ObjectId(decoded.userId);
    const hasAccess =
      (vault as any).allowed_users.some((u: any) => u.toString() === userId.toString()) ||
      decoded.role === 'admin';
    if (!hasAccess) return NextResponse.json({ success: false, message: 'Access denied' }, { status: 403 });

    const limit = Math.min(Number(request.nextUrl.searchParams.get('limit') || '50'), 200);
    const actionFilter = request.nextUrl.searchParams.get('action');

    const filter: any = { vault_id: (vault as any)._id };
    if (actionFilter) filter.action = actionFilter;

    const logs = await ActivityLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit)
      .lean();

    return NextResponse.json({ success: true, data: logs, total: logs.length }, { status: 200 });
  } catch (error) {
    console.error('GET /vaults/activity error:', error);
    return NextResponse.json({ success: false, message: 'Failed to fetch activity log' }, { status: 500 });
  }
}
