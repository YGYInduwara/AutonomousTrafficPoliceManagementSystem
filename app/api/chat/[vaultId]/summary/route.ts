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

    const roleLabel = (role: string) =>
      role === 'lawyer' ? 'Lawyer' : role === 'ai' ? 'AI Assistant' : 'Citizen';

    const conversationText = messages
      .map((m: any) => `${roleLabel(m.sender_role)}: ${m.content}`)
      .join('\n');

    const fine = (vault as any).fine_id as any;

    // Split messages by role
    const citizenMsgs = messages.filter((m: any) => m.sender_role === 'user');
    const lawyerMsgs  = messages.filter((m: any) => m.sender_role === 'lawyer');
    const aiMsgs      = messages.filter((m: any) => m.sender_role === 'ai');

    // Deduplicate messages by content (case-insensitive, trimmed)
    const dedupe = (msgs: any[]): any[] => {
      const seen = new Set<string>();
      return msgs.filter((m: any) => {
        const key = m.content.trim().toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    };

    // Remove greetings/filler that add no legal value
    const FILLER = /^(hi+|hello+|hey+|ok|okay|thanks?|thank you|yes|no|sure|great|good)\W*$/i;
    const meaningful = (msgs: any[]): any[] =>
      dedupe(msgs).filter((m: any) => !FILLER.test(m.content.trim()));

    const citizenUnique = meaningful(citizenMsgs);
    const lawyerUnique  = meaningful(lawyerMsgs);

    // Build per-role text for Flask (unique messages only)
    const joinMsgs = (msgs: any[]) => msgs.map((m: any) => m.content).join('\n');
    const citizenText = joinMsgs(citizenUnique);
    const lawyerText  = joinMsgs(lawyerUnique);

    // Full numbered transcript for each role — deduplicated, filler removed
    const fullTranscript = (unique: any[], original: any[], label: string): string => {
      if (original.length === 0) return `No ${label} messages in this conversation.`;
      if (unique.length === 0)   return `${original.length} message(s) from ${label} (greetings/filler only).`;
      const removed = original.length - unique.length;
      const header  = removed > 0 ? `${unique.length} unique message(s) (${removed} duplicate(s) removed):\n` : '';
      return header + unique.map((m: any, i: number) => `[${i + 1}] ${m.content}`).join('\n\n');
    };

    // Helper: try Flask summarize on unique messages; fall back to clean transcript
    const tryFlaskSummarize = async (text: string, unique: any[], original: any[], label: string): Promise<string> => {
      const transcript = fullTranscript(unique, original, label);
      if (!text.trim()) return transcript;
      try {
        console.log(`[model-summarize] Calling /api/model-summarize for role: ${label} (${unique.length} msgs, ${text.length} chars)`);
        const res = await fetch(`${FLASK_API_URL}/api/model-summarize`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ document_text: text }),
          signal: AbortSignal.timeout(20000),
        });
        console.log(`[model-summarize] Response status for ${label}: ${res.status}`);
        if (res.ok) {
          const data = await res.json();
          const out  = (data.summary || '').trim();
          const isExactCopy = unique.some((m: any) => m.content.trim() === out);
          console.log(`[model-summarize] ${label} summary length: ${out.length}, isExactCopy: ${isExactCopy}`);
          if (out.length > 40 && !isExactCopy) return out;
        }
      } catch (err) {
        console.error(`[model-summarize] Flask unavailable for ${label}:`, err);
      }
      return transcript;
    };

    // ── AI section: programmatic summary — never use Flask for AI responses.
    // Flan-T5 cannot reliably summarize AI messages; it reproduces greeting/off-topic text.
    const AI_GREETING_PREFIX  = 'Hello! I am your AI Legal Assistant';
    const AI_OFF_TOPIC_PREFIX = 'I am a traffic law AI assistant and only answer';
    const isAiSystemMsg = (content: string): boolean =>
      content.startsWith(AI_GREETING_PREFIX) || content.startsWith(AI_OFF_TOPIC_PREFIX);

    const buildAiSummary = (allAiMsgs: any[]): string => {
      if (allAiMsgs.length === 0) return 'No AI Legal Assistant messages in this conversation.';
      const unique   = dedupe(allAiMsgs);
      const legal    = unique.filter((m: any) => !isAiSystemMsg(m.content));
      const offCount = allAiMsgs.filter((m: any) => isAiSystemMsg(m.content)).length;
      if (legal.length === 0) {
        return (
          `The AI Legal Assistant replied to ${allAiMsgs.length} message(s), ` +
          `but none were related to Sri Lankan traffic law topics.`
        );
      }
      const lines: string[] = [
        `Replied to ${allAiMsgs.length} message(s) — ${legal.length} legal response(s):`,
      ];
      legal.forEach((m: any, i: number) => {
        const preview = m.content.length > 160 ? m.content.slice(0, 160) + '…' : m.content;
        lines.push(`[${i + 1}] ${preview}`);
      });
      if (offCount > 0) {
        lines.push(`\n${offCount} message(s) were outside traffic law scope and redirected.`);
      }
      return lines.join('\n\n');
    };

    const [citizenSummary, lawyerSummary] = await Promise.all([
      tryFlaskSummarize(citizenText, citizenUnique, citizenMsgs, 'citizen'),
      tryFlaskSummarize(lawyerText,  lawyerUnique,  lawyerMsgs,  'lawyer'),
    ]);
    const aiSummary = buildAiSummary(aiMsgs);

    return NextResponse.json({
      success: true,
      citizenSummary,
      lawyerSummary,
      aiSummary,
      messageCount: messages.length,
    }, { status: 200 });
  } catch (error) {
    console.error('GET /api/chat/summary error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to generate summary', error: error instanceof Error ? error.message : 'Unknown' },
      { status: 500 }
    );
  }
}
