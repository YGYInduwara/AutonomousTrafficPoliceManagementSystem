import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Message from '@/models/Message';
import Vault from '@/models/Vault';
import '@/models/Fine';
import '@/models/User';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

const FLASK_API_URL = process.env.FLASK_API_URL || 'http://localhost:5000';

// POST /api/chat/[vaultId]/ai-reply — lawyer-only: generate reply via AttorneyWise GPT-2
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

    const conversationHistory = recentMessages
      .reverse()
      .map((m: any) => `${m.sender_role === 'lawyer' ? 'Lawyer' : 'Citizen'}: ${m.content}`)
      .join('\n');

    const fine = (vault as any).fine_id as any;
    const citizen = (vault as any).citizen_id as any;

    const context =
      `Client: ${citizen?.name || 'Unknown'} | Violation: ${fine?.violation_name || 'Traffic violation'} | ` +
      `Fine: LKR ${Number(fine?.fine_amount || 0).toLocaleString()} | Status: ${(vault as any).status}\n` +
      (conversationHistory || '(No prior messages — this is the first reply)');

    // Call AttorneyWise Flask GPT-2 generate-reply endpoint
    const flaskRes = await fetch(`${FLASK_API_URL}/api/generate-reply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ context }),
      signal: AbortSignal.timeout(30000), // GPT-2 can be slow
    });

    const flaskData = await flaskRes.json();

    if (!flaskRes.ok) {
      return NextResponse.json(
        { success: false, message: flaskData.error || 'Flask AI reply service unavailable' },
        { status: flaskRes.status }
      );
    }

    return NextResponse.json({ success: true, suggestion: flaskData.reply }, { status: 200 });
  } catch (error) {
    console.error('POST /api/chat/ai-reply error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to generate AI reply', error: error instanceof Error ? error.message : 'Unknown' },
      { status: 500 }
    );
  }
}
