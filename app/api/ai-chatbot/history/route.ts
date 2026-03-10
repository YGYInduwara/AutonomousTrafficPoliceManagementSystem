import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import ChatHistory from '@/models/ChatHistory';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('sessionId');

    await connectDB();

    if (sessionId) {
      const history = await ChatHistory.findOne({ sessionId }).lean();
      return NextResponse.json({ messages: history?.messages || [] });
    }

    // Return all sessions with their first user message as title
    const histories = await ChatHistory.find()
      .sort({ createdAt: -1 })
      .limit(30)
      .lean();

    const sessions = histories.map((h: any) => {
      const firstUserMsg = h.messages?.find((m: any) => m.role === 'user');
      return {
        sessionId: h.sessionId,
        title: firstUserMsg?.content?.substring(0, 50) || 'New Chat',
        messageCount: h.messages?.length || 0,
        createdAt: h.createdAt,
      };
    });

    return NextResponse.json({ histories: sessions });
  } catch (error: any) {
    console.error('Chat history error:', error);
    return NextResponse.json({ error: 'Failed to fetch history' }, { status: 500 });
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('sessionId');

    if (!sessionId) {
      return NextResponse.json({ error: 'sessionId is required' }, { status: 400 });
    }

    await connectDB();
    await ChatHistory.deleteOne({ sessionId });
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Delete chat history error:', error);
    return NextResponse.json({ error: 'Failed to delete' }, { status: 500 });
  }
}
