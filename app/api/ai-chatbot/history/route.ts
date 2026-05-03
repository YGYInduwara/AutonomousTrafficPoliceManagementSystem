import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import ChatHistory from '@/models/ChatHistory';

type ChatMessage = {
  role: 'user' | 'bot';
  content: string;
  timestamp: string | Date;
};

type ChatHistoryDoc = {
  sessionId?: string;
  messages?: ChatMessage[];
  createdAt?: string | Date;
};

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const sessionId = searchParams.get('sessionId');
    const userId = searchParams.get('userId');

    await connectDB();

    if (sessionId) {
      const historyResult = await ChatHistory.findOne({ sessionId }).lean();
      const history = Array.isArray(historyResult) ? historyResult[0] : historyResult;
      return NextResponse.json({ messages: history?.messages || [] });
    }

    // Filter by userId if provided, otherwise return empty or handle based on policy
    const query = userId ? { userId } : {};

    // Return all sessions with their first user message as title
    const histories = (await ChatHistory.find(query)
      .sort({ createdAt: -1 })
      .limit(30)
      .lean()) as unknown as ChatHistoryDoc[];

    const sessions = histories.map((h) => {
      const firstUserMsg = h.messages?.find((m) => m.role === 'user');
      return {
        sessionId: h.sessionId || '',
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
