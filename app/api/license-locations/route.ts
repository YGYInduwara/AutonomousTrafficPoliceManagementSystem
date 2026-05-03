import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Fine from '@/models/Fine';
import { verifyToken } from '@/lib/auth';

// GET /api/license-locations — return fine records with coordinates as license check locations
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

    const fines = await Fine.find({
      is_deleted: { $ne: true },
      latitude: { $exists: true, $ne: '' },
      longitude: { $exists: true, $ne: '' },
    })
      .sort({ recorded_at: -1 })
      .lean();

    const locations = fines.map((fine: any) => ({
      id: fine._id.toString(),
      nic: fine.nic,
      name: fine.driver_name,
      license_number: fine.vehicle_number,
      latitude: parseFloat(fine.latitude as string),
      longitude: parseFloat(fine.longitude as string),
      location_address: fine.location_address || 'Unknown location',
      check_date: fine.recorded_at,
      check_type: deriveCheckType(fine.violation_code),
      status: deriveStatus(fine.status),
    }));

    return NextResponse.json({ success: true, locations }, { status: 200 });
  } catch (error) {
    console.error('GET /api/license-locations error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to fetch location data', error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
}

function deriveCheckType(
  violationCode?: string
): 'renewal' | 'verification' | 'suspension' | 'inspection' {
  if (!violationCode) return 'verification';
  const code = violationCode.toUpperCase();
  if (code.startsWith('SP') || code.startsWith('OV')) return 'inspection';
  if (code.startsWith('LI') || code.startsWith('DL')) return 'renewal';
  if (code.startsWith('SU') || code.startsWith('RE')) return 'suspension';
  return 'verification';
}

function deriveStatus(fineStatus: string): 'completed' | 'pending' | 'failed' {
  switch (fineStatus) {
    case 'paid':
      return 'completed';
    case 'issued':
    case 'pending':
      return 'pending';
    case 'appealed':
    case 'cancelled':
      return 'failed';
    default:
      return 'pending';
  }
}
