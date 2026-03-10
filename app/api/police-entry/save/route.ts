import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import PoliceEntry from '@/models/PoliceEntry';

export async function POST(request: NextRequest) {
  try {
    await connectDB();
    const body = await request.json();
    const { sessionId, officerName, caseNumber, location, conversation } = body;

    if (!sessionId || !officerName) {
      return NextResponse.json(
        { error: 'sessionId and officerName are required' },
        { status: 400 }
      );
    }

    const entry = await PoliceEntry.findOneAndUpdate(
      { sessionId },
      {
        sessionId,
        officerName,
        caseNumber,
        location,
        conversation,
        status: 'active',
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );

    return NextResponse.json({ success: true, entryId: entry._id });
  } catch (error: any) {
    console.error('Police entry save error:', error);
    return NextResponse.json({ error: 'Failed to save entry' }, { status: 500 });
  }
}
