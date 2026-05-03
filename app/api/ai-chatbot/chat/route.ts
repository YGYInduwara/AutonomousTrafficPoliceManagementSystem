import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import ChatHistory from '@/models/ChatHistory';
import { getChatbotReply } from '@/lib/chatbot-client';

export async function POST(request: NextRequest) {
  try {
    const { message, sessionId, responseLanguage, userId } = await request.json();

    if (!message) {
      return NextResponse.json({ error: 'Message is required' }, { status: 400 });
    }

    // Forward to Python chatbot API
    const reply = await getChatbotReply(message, responseLanguage);

    // Save to chat history if sessionId provided
    if (sessionId) {
      try {
        await connectDB();
        await ChatHistory.findOneAndUpdate(
          { sessionId },
          {
            userId,
            $push: {
              messages: {
                $each: [
                  { role: 'user', content: message, timestamp: new Date() },
                  { role: 'bot', content: reply, timestamp: new Date() },
                ],
              },
            },
          },
          { upsert: true, new: true }
        );
      } catch (dbError) {
        console.error('Failed to save chat history:', dbError);
      }
    }

    return NextResponse.json({ reply });
  } catch (error: any) {
    console.error('Chatbot API error:', error);
    return NextResponse.json(
      { reply: 'Sorry, an error occurred. Please try again.' },
      { status: 500 }
    );
  }
}
