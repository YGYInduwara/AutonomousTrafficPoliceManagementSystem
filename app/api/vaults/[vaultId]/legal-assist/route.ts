import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Vault from '@/models/Vault';
import Message from '@/models/Message';
import ActivityLog from '@/models/ActivityLog';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

const FLASK_API_URL = process.env.FLASK_API_URL || 'http://localhost:5000';

// POST /api/vaults/[vaultId]/legal-assist
// Provides context-aware legal assistance using GPT-2 (no OpenAI key required).
// Body: { question: string }
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ vaultId: string }> }
) {
  try {
    await connectDB();
    const { vaultId } = await params;

    const token = request.headers.get('authorization')?.replace('Bearer ', '') ?? null;
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded || !['user', 'lawyer', 'admin'].includes(decoded.role))
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const vault = await Vault.findOne({ vault_id: vaultId })
      .populate('fine_id', 'violation_name fine_amount status')
      .populate('citizen_id', 'name')
      .lean();
    if (!vault) return NextResponse.json({ success: false, message: 'Vault not found' }, { status: 404 });

    const userId = new mongoose.Types.ObjectId(decoded.userId);
    const hasAccess =
      (vault as any).allowed_users.some((u: any) => u.toString() === userId.toString()) ||
      decoded.role === 'admin';
    if (!hasAccess) return NextResponse.json({ success: false, message: 'Access denied' }, { status: 403 });

    const body = await request.json();
    const { question } = body;

    if (!question?.trim())
      return NextResponse.json({ success: false, message: 'question is required' }, { status: 400 });

    // Build rich case context
    const fine = (vault as any).fine_id as any;
    const citizen = (vault as any).citizen_id as any;

    // Pull last 5 messages for additional context
    const recentMessages = await Message.find({ vault_id: (vault as any)._id })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();
    const msgSnippet = recentMessages
      .reverse()
      .map((m: any) => `${m.sender_role === 'lawyer' ? 'Lawyer' : 'Citizen'}: ${m.content}`)
      .join(' | ');

    const case_context =
      `Citizen: ${citizen?.name || 'Unknown'} | ` +
      `Violation: ${fine?.violation_name || 'Traffic violation'} | ` +
      `Fine: LKR ${Number(fine?.fine_amount || 0).toLocaleString()} | ` +
      `Status: ${(vault as any).status}` +
      (msgSnippet ? ` | Recent chat: ${msgSnippet.slice(0, 150)}` : '');

    // Call Flask legal-assist endpoint
    let flaskData: any;
    try {
      const flaskRes = await fetch(`${FLASK_API_URL}/api/legal-assist`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: question.trim(),
          case_context,
          role: decoded.role,
        }),
        signal: AbortSignal.timeout(35000),
      });

      if (!flaskRes.ok) {
        const errBody = await flaskRes.json().catch(() => ({}));
        return NextResponse.json(
          { success: false, message: errBody.error || 'Legal assistance service unavailable' },
          { status: 503 }
        );
      }
      flaskData = await flaskRes.json();
    } catch (fetchErr) {
      console.error('[legal-assist] Flask unreachable:', fetchErr instanceof Error ? fetchErr.message : fetchErr);
      return NextResponse.json(
        { success: false, message: 'Legal assistance service offline. Ensure Flask server is running.' },
        { status: 503 }
      );
    }

    // Activity log
    const user = await User.findById(userId).select('name').lean();
    await ActivityLog.create({
      vault_id: (vault as any)._id,
      actor_id: userId,
      actor_role: decoded.role,
      actor_name: (user as any)?.name ?? decoded.role,
      action: 'used_legal_assist',
      metadata: { question: question.trim().slice(0, 100) },
    });

    return NextResponse.json({ success: true, response: flaskData.response }, { status: 200 });
  } catch (error) {
    console.error('POST /legal-assist error:', error);
    return NextResponse.json({ success: false, message: 'Legal assistance request failed' }, { status: 500 });
  }
}
