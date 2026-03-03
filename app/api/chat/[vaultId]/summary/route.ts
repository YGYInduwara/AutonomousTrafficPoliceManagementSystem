import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Message from '@/models/Message';
import Vault from '@/models/Vault';
import '@/models/Fine';
import '@/models/User';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

const FLASK_API_URL = process.env.FLASK_API_URL || 'http://localhost:5000';

// GET /api/chat/[vaultId]/summary — summarize the conversation (citizen or lawyer)
export async function GET(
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
    if (!decoded || !['user', 'lawyer'].includes(decoded.role)) {
      return NextResponse.json({ success: false, message: 'Permission denied' }, { status: 403 });
    }

    const userId = new mongoose.Types.ObjectId(decoded.userId);
    const { vaultId } = await params;

    // Verify vault access
    const vault = await Vault.findOne({ vault_id: vaultId })
      .populate('fine_id', 'violation_name fine_amount')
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

    // Fetch all messages
    const messages = await Message.find({ vault_id: (vault as any)._id })
      .populate('sender_id', 'name role')
      .sort({ createdAt: 1 })
      .lean();

    if (messages.length === 0) {
      return NextResponse.json(
        { success: false, message: 'No messages to summarize yet' },
        { status: 400 }
      );
    }

    const conversationText = messages
      .map((m: any) => `${m.sender_role === 'lawyer' ? 'Lawyer' : 'Citizen'}: ${m.content}`)
      .join('\n');

    const fine = (vault as any).fine_id as any;

    const textToSummarize = `Case: ${fine?.violation_name || 'Traffic violation'} — Fine: LKR ${Number(fine?.fine_amount || 0).toLocaleString()}\n\n${conversationText}`;

    const flaskRes = await fetch(`${FLASK_API_URL}/api/summarize`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: textToSummarize }),
      signal: AbortSignal.timeout(30000),
    });

    if (!flaskRes.ok) {
      const errData = await flaskRes.json().catch(() => ({}));
      return NextResponse.json(
        { success: false, message: errData.error || 'Flask summarize failed' },
        { status: 503 }
      );
    }

    const flaskData = await flaskRes.json();
    const summary = flaskData.summary?.trim() || '';

    return NextResponse.json({ success: true, summary, messageCount: messages.length }, { status: 200 });
  } catch (error) {
    console.error('GET /api/chat/summary error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to generate summary', error: error instanceof Error ? error.message : 'Unknown' },
      { status: 500 }
    );
  }
}
