import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import PoliceEntry from '@/models/PoliceEntry';

export async function GET(request: NextRequest) {
  try {
    await connectDB();
    const entries = await PoliceEntry.find()
      .sort({ createdAt: -1 })
      .limit(50)
      .lean();

    return NextResponse.json({ entries });
  } catch (error: any) {
    console.error('Police entry history error:', error);
    return NextResponse.json({ error: 'Failed to fetch history' }, { status: 500 });
  }
}
