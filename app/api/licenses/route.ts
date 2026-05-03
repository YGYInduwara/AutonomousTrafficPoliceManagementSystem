import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Fine from '@/models/Fine';
import { verifyToken } from '@/lib/auth';

// GET /api/licenses — derive license access records from fine history
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json({ success: false, message: 'Admins only' }, { status: 403 });
    }

    const fines = await Fine.find({ is_deleted: { $ne: true } })
      .sort({ recorded_at: -1 })
      .lean();

    // Group by NIC to build one license record per unique driver
    const byNic: Record<string, any> = {};
    for (const fine of fines as any[]) {
      const key = fine.nic;
      if (!byNic[key]) {
        byNic[key] = {
          id: fine._id.toString(),
          nic: fine.nic,
          name: fine.driver_name,
          license_number: fine.vehicle_number,
          license_class: 'B',
          expiry_date: new Date(
            new Date(fine.recorded_at).getFullYear() + 5,
            new Date(fine.recorded_at).getMonth(),
            new Date(fine.recorded_at).getDate()
          ).toISOString().split('T')[0],
          status: deriveStatus(fine.status),
          access_level: 'full',
          last_accessed: fine.recorded_at,
          access_count: 1,
        };
      } else {
        byNic[key].access_count += 1;
        // Keep the most recent accessed date
        if (new Date(fine.recorded_at) > new Date(byNic[key].last_accessed)) {
          byNic[key].last_accessed = fine.recorded_at;
        }
        // Escalate status if any fine is serious
        if (fine.status === 'appealed') byNic[key].status = 'suspended';
      }
    }

    const licenses = Object.values(byNic);

    return NextResponse.json({ success: true, licenses }, { status: 200 });
  } catch (error) {
    console.error('GET /api/licenses error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to fetch license data', error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

function deriveStatus(fineStatus: string): 'active' | 'expired' | 'suspended' | 'revoked' {
  switch (fineStatus) {
    case 'paid':
      return 'active';
    case 'appealed':
      return 'suspended';
    case 'cancelled':
      return 'expired';
    default:
      return 'active';
  }
}
