import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Message from '@/models/Message';
import Vault from '@/models/Vault';
import '@/models/Fine';
import '@/models/User';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';
import Anthropic from '@anthropic-ai/sdk';

const FLASK_API_URL = process.env.FLASK_API_URL || 'http://localhost:5000';
const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

// POST /api/chat/[vaultId]/ai-reply — lawyer-only: generate reply via Claude
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ vaultId: string }> }
) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'lawyer') {
      return NextResponse.json({ success: false, message: 'Only lawyers can use AI reply' }, { status: 403 });
    }

    const userId = new mongoose.Types.ObjectId(decoded.userId);
    const { vaultId } = await params;

    // Verify vault access
    const vault = await Vault.findOne({ vault_id: vaultId })
      .populate('fine_id', 'violation_name fine_amount status')
      .populate('citizen_id', 'name')
      .lean();

    if (!vault) {
      return NextResponse.json({ success: false, message: 'Vault not found' }, { status: 404 });
    }

    const isAllowed = (vault as any).allowed_users.some(
      (u: any) => u.toString() === userId.toString()
    );
    if (!isAllowed) {
      return NextResponse.json({ success: false, message: 'Access denied' }, { status: 403 });
    }

    // Fetch last 10 messages for context
    const recentMessages = await Message.find({ vault_id: (vault as any)._id })
      .populate('sender_id', 'name role')
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    const fine = (vault as any).fine_id as any;
    const citizen = (vault as any).citizen_id as any;

    // Build conversation history for Claude
    const history = recentMessages.reverse().map((m: any) => ({
      role: (m.sender_role === 'lawyer' ? 'assistant' : 'user') as 'user' | 'assistant',
      content: m.content as string,
    }));

    // Ensure conversation starts with a user message (Claude requirement)
    const filteredHistory = history.length > 0 && history[0].role === 'assistant'
      ? history.slice(1)
      : history;

    const systemPrompt =
      `You are an expert Sri Lankan traffic law lawyer assistant helping draft professional replies to a client.
Case details:
- Client: ${citizen?.name || 'Unknown'}
- Violation: ${fine?.violation_name || 'Traffic violation'}
- Fine amount: LKR ${Number(fine?.fine_amount || 0).toLocaleString()}
- Case status: ${(vault as any).status}

Write a concise, professional lawyer reply in plain English. Be empathetic, factual, and focused on Sri Lankan traffic law. Do not use legalese jargon. Keep the reply under 150 words.`;

    const response = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 300,
      system: systemPrompt,
      messages: filteredHistory.length > 0
        ? filteredHistory
        : [{ role: 'user', content: 'Please introduce yourself and ask about my legal issue.' }],
    });

    const reply = (response.content[0] as any).text?.trim() || '';

    return NextResponse.json({ success: true, suggestion: reply }, { status: 200 });
  } catch (error) {
    console.error('POST /api/chat/ai-reply error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to generate AI reply', error: error instanceof Error ? error.message : 'Unknown' },
      { status: 500 }
    );
  }
}
