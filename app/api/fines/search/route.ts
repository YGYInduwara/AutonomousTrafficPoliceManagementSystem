import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Fine from '@/models/Fine';
import Violation from '@/models/Violation';
import { verifyToken } from '@/lib/auth';

// Ensure Mongoose model is registered for populate (prevents tree-shaking)
void Violation;

export async function GET(req: NextRequest) {
  try {
    await connectDB();

    const token = req.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'police') {
      return NextResponse.json(
        { error: 'Only police officers can search fines' },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);
    const nic = searchParams.get('nic');

    if (!nic || nic.trim() === '') {
      return NextResponse.json(
        { error: 'NIC number is required' },
        { status: 400 }
      );
    }

    // Search for fines by NIC
    const fines = await Fine.find({ nic: nic.toUpperCase() })
      .populate('violation_id')
      .sort({ recorded_at: -1 });

    // Enrich with violation data if violation_id is present
    const enrichedFines = fines.map((fine) => {
      const fineObj = fine.toObject();
      
      // If violation_id is populated, extract violation data
      if (fineObj.violation_id && typeof fineObj.violation_id === 'object') {
        const violation = fineObj.violation_id as any;
        return {
          ...fineObj,
          violation_name: fineObj.violation_name || violation.description || 'Unknown Violation',
          violation_code: fineObj.violation_code || violation.code || 'N/A',
        };
      }

      return {
        ...fineObj,
        violation_name: fineObj.violation_name || 'Unknown Violation',
        violation_code: fineObj.violation_code || 'N/A',
      };
    });

    return NextResponse.json(
      { success: true, fines: enrichedFines },
      { status: 200 }
    );
  } catch (error) {
    console.error('Error searching fines:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
