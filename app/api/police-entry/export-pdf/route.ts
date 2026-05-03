import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import PoliceEntry from '@/models/PoliceEntry';

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const { sessionId } = await request.json();

    if (!sessionId) {
      return NextResponse.json({ error: 'sessionId is required' }, { status: 400 });
    }

    const entry = await PoliceEntry.findOne({ sessionId }).lean();
    if (!entry) {
      return NextResponse.json({ error: 'Entry not found' }, { status: 404 });
    }

    // Return the entry data for client-side PDF generation
    return NextResponse.json({ success: true, entry });
  } catch (error: any) {
    console.error('Police entry export error:', error);
    return NextResponse.json({ error: 'Failed to export entry' }, { status: 500 });
  }
}
