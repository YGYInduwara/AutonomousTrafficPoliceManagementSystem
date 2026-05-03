import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Message from '@/models/Message';
import Vault from '@/models/Vault';
import '@/models/Fine';
import '@/models/User';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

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

    // Fetch all messages in chronological order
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

    // ── Helpers ────────────────────────────────────────────────────────────────
    const FILLER = /^(hi+|hello+|hey+|ok|okay|thanks?|thank you|yes|no|sure|great|good)\W*$/i;

    const AI_SYSTEM_PREFIXES = [
      'Hello! I am your AI Legal Assistant',
      'I am a traffic law AI assistant and only answer',
    ];

    const dedupe = (msgs: any[]): any[] => {
      const seen = new Set<string>();
      return msgs.filter((m: any) => {
        const key = m.content.trim().toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    };

    const meaningful = (msgs: any[]): any[] =>
      dedupe(msgs).filter((m: any) => !FILLER.test(m.content.trim()));

    // ── Per-role buckets ───────────────────────────────────────────────────────
    const citizenMsgs = messages.filter((m: any) => m.sender_role === 'user');
    const lawyerMsgs  = messages.filter((m: any) => m.sender_role === 'lawyer');
    const aiMsgs      = messages.filter((m: any) => m.sender_role === 'ai');

    // ── 1. Build a guaranteed narrative summary (no AI dependency) ─────────────
    const buildNarrativeSummary = (): string => {
      const parts: string[] = [];

      // Opening line
      const participants: string[] = [];
      if (citizenMsgs.length > 0) participants.push('a citizen');
      if (lawyerMsgs.length > 0)  participants.push('a lawyer');
      if (aiMsgs.length > 0)      participants.push('an AI Legal Assistant');

      parts.push(
        `Conversation summary: ${messages.length} message(s) exchanged between ${participants.join(', ')}.`
      );

      // Citizen's questions and statements
      const substantiveCitizen = meaningful(citizenMsgs);
      if (substantiveCitizen.length > 0) {
        const questions  = substantiveCitizen.filter(m => m.content.includes('?'));
        const statements = substantiveCitizen.filter(m => !m.content.includes('?'));

        if (questions.length > 0) {
          const listed = questions
            .slice(0, 4)
            .map((m: any) => `"${m.content.trim()}"`)
            .join('; ');
          parts.push(`The citizen raised ${questions.length} question(s): ${listed}.`);
        }
        if (statements.length > 0) {
          const listed = statements
            .slice(0, 2)
            .map((m: any) => `"${m.content.trim()}"`)
            .join('; ');
          parts.push(`The citizen also stated: ${listed}.`);
        }
      } else if (citizenMsgs.length > 0) {
        parts.push(`The citizen sent ${citizenMsgs.length} message(s) (greetings/acknowledgements).`);
      }

      // Lawyer's messages
      const substantiveLawyer = meaningful(lawyerMsgs);
      if (substantiveLawyer.length > 0) {
        const preview = substantiveLawyer[0].content.length > 120
          ? substantiveLawyer[0].content.slice(0, 120) + '…'
          : substantiveLawyer[0].content;
        parts.push(`The lawyer responded with ${lawyerMsgs.length} message(s). First response: "${preview}".`);
      } else if (lawyerMsgs.length > 0) {
        parts.push(`The lawyer sent ${lawyerMsgs.length} message(s).`);
      } else {
        parts.push('No lawyer messages in this conversation yet.');
      }

      // AI legal responses
      const legalAi = dedupe(aiMsgs).filter(
        (m: any) => !AI_SYSTEM_PREFIXES.some(p => m.content.startsWith(p))
      );
      if (legalAi.length > 0) {
        parts.push(
          `The AI Legal Assistant provided ${legalAi.length} legal response(s) on Sri Lankan traffic law topics.`
        );
      } else if (aiMsgs.length > 0) {
        parts.push(`The AI Legal Assistant sent ${aiMsgs.length} message(s) (introductions only — no legal queries received).`);
      }

      return parts.join(' ');
    };

    // ── 2. Per-role message breakdown ─────────────────────────────────────────
    const buildBreakdown = (msgs: any[], label: string): string => {
      if (msgs.length === 0) return `No ${label} messages in this conversation.`;
      const unique = meaningful(msgs);
      if (unique.length === 0) return `${msgs.length} message(s) from ${label} (greetings/filler only).`;
      const removed = msgs.length - unique.length;
      const header  = removed > 0 ? `${unique.length} message(s) (${removed} duplicate(s) removed):\n` : `${unique.length} message(s):\n`;
      return header + unique.map((m: any, i: number) => `[${i + 1}] ${m.content}`).join('\n\n');
    };

    // AI messages: show legal responses only
    const buildAiBreakdown = (): string => {
      if (aiMsgs.length === 0) return 'No AI Legal Assistant messages in this conversation.';
      const unique = dedupe(aiMsgs);
      const legal  = unique.filter((m: any) =>
        !AI_SYSTEM_PREFIXES.some(p => m.content.startsWith(p))
      );
      if (legal.length === 0) {
        return `The AI Legal Assistant replied to ${aiMsgs.length} message(s), but none were traffic law queries.`;
      }
      const lines = [`Replied to ${aiMsgs.length} message(s) — ${legal.length} legal response(s):`];
      legal.forEach((m: any, i: number) => {
        const preview = m.content.length > 160 ? m.content.slice(0, 160) + '…' : m.content;
        lines.push(`[${i + 1}] ${preview}`);
      });
      return lines.join('\n\n');
    };

    // ── 3. Flan-T5 per-actor summaries (parallel Flask calls) ─────────────────
    // Each actor's messages are sent separately so Flan-T5 stays within its
    // token budget and produces a focused summary for each role.

    const flaskSummarize = async (text: string): Promise<string | null> => {
      try {
        const res = await fetch('http://localhost:5000/api/summarize', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: text.slice(0, 1200) }), // hard cap before Flask truncates
          signal: AbortSignal.timeout(15000),
        });
        if (!res.ok) return null;
        const data = await res.json();
        return data.summary?.trim() || null;
      } catch {
        return null;
      }
    };

    // Build per-actor text blocks (strip filler + AI intros)
    const toText = (msgs: any[]): string =>
      meaningful(msgs)
        .filter((m: any) => !AI_SYSTEM_PREFIXES.some((p: string) => m.content.startsWith(p)))
        .map((m: any) => m.content)
        .join(' | ');

    const citizenText = toText(citizenMsgs);
    const lawyerText  = toText(lawyerMsgs);
    const aiLegalText = toText(
      aiMsgs.filter((m: any) => !AI_SYSTEM_PREFIXES.some((p: string) => m.content.startsWith(p)))
    );

    // Full conversation for the overview summary
    const fullText = [
      citizenText  ? `Citizen questions and statements: ${citizenText}`          : '',
      lawyerText   ? `Lawyer responses: ${lawyerText}`                           : '',
      aiLegalText  ? `AI legal answers: ${aiLegalText}`                          : '',
    ].filter(Boolean).join('. ');

    // Fire all four calls in parallel
    const [fullSummaryAI, citizenSummaryAI, lawyerSummaryAI, aiSummaryAI] = await Promise.all([
      fullText      ? flaskSummarize(fullText)      : Promise.resolve(null),
      citizenText   ? flaskSummarize(citizenText)   : Promise.resolve(null),
      lawyerText    ? flaskSummarize(lawyerText)    : Promise.resolve(null),
      aiLegalText   ? flaskSummarize(aiLegalText)   : Promise.resolve(null),
    ]);

    return NextResponse.json({
      success:         true,
      fullSummary:     fullSummaryAI    ?? buildNarrativeSummary(),
      citizenMessages: citizenSummaryAI ?? buildBreakdown(citizenMsgs, 'Citizen'),
      lawyerMessages:  lawyerSummaryAI  ?? buildBreakdown(lawyerMsgs,  'Lawyer'),
      aiMessages:      aiSummaryAI      ?? buildAiBreakdown(),
      messageCount:    messages.length,
    }, { status: 200 });

  } catch (error) {
    console.error('GET /api/chat/summary error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to generate summary', error: error instanceof Error ? error.message : 'Unknown' },
      { status: 500 }
    );
  }
}
