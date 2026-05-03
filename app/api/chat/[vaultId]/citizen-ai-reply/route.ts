import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Message from '@/models/Message';
import Vault from '@/models/Vault';
import '@/models/Fine';
import '@/models/User';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

const FLASK_API_URL = process.env.FLASK_API_URL || 'http://localhost:5000';

// POST /api/chat/[vaultId]/citizen-ai-reply
// Citizens can ask the AI Legal Assistant a question and get an instant reply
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
    if (!decoded || decoded.role !== 'user') {
      return NextResponse.json({ success: false, message: 'Only citizens can use the AI assistant' }, { status: 403 });
    }

    const citizenId = new mongoose.Types.ObjectId(decoded.userId);
    const { vaultId } = await params;
    const { question } = await request.json();

    if (!question || !question.trim()) {
      return NextResponse.json({ success: false, message: 'Question is required' }, { status: 400 });
    }

    // Verify vault access
    const vault = await Vault.findOne({ vault_id: vaultId })
      .populate('fine_id', 'violation_name fine_amount status vehicle_number')
      .lean();

    if (!vault) {
      return NextResponse.json({ success: false, message: 'Vault not found' }, { status: 404 });
    }

    const isAllowed = (vault as any).allowed_users.some(
      (u: any) => u.toString() === citizenId.toString()
    );
    if (!isAllowed) {
      return NextResponse.json({ success: false, message: 'Access denied' }, { status: 403 });
    }

    const fine = (vault as any).fine_id as any;

    // Save the citizen's question as a message first
    const citizenMsg = new Message({
      vault_id: (vault as any)._id,
      sender_id: citizenId,
      sender_role: 'user',
      content: question.trim(),
      message_type: 'text',
      read_by: [citizenId],
    });
    await citizenMsg.save();
    await citizenMsg.populate('sender_id', 'name role');

    // Build context for the AI
    const caseContext = fine
      ? `Traffic violation: ${fine.violation_name || 'Speeding'} | Fine: LKR ${Number(fine.fine_amount || 0).toLocaleString()} | Vehicle: ${fine.vehicle_number || 'N/A'} | Status: ${fine.status || 'issued'}`
      : 'Traffic fine case';

    // Call AttorneyWise Flask GPT-2 legal-assist endpoint (no OpenAI key required)
    let aiReply = 'I was unable to generate a response. Please consult a lawyer for advice.';
    try {
      const flaskRes = await fetch(`${FLASK_API_URL}/api/legal-assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: question.trim(), case_context: caseContext, role: 'user' }),
        signal: AbortSignal.timeout(35000),
      });
      if (flaskRes.ok) {
        const flaskData = await flaskRes.json();
        if (flaskData.response) aiReply = flaskData.response;
      }
    } catch (flaskErr) {
      console.warn('[citizen-ai-reply] Flask unavailable:', flaskErr instanceof Error ? flaskErr.message : flaskErr);
    }

    // Save the AI reply as a message
    const aiMsg = new Message({
      vault_id: (vault as any)._id,
      sender_id: undefined,
      sender_role: 'ai',
      content: aiReply,
      message_type: 'ai_generated',
      read_by: [citizenId],
    });
    await aiMsg.save();

    return NextResponse.json(
      {
        success: true,
        citizenMessage: citizenMsg,
        aiReply: {
          _id: aiMsg._id,
          sender_role: 'ai',
          content: aiReply,
          message_type: 'ai_generated',
          createdAt: aiMsg.createdAt,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/chat/citizen-ai-reply error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to get AI response', error: error instanceof Error ? error.message : 'Unknown' },
      { status: 500 }
    );
  }
}
