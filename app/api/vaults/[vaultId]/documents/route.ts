import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import LegalDocument from '@/models/LegalDocument';
import ActivityLog from '@/models/ActivityLog';
import Vault from '@/models/Vault';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

const FLASK_API_URL = process.env.FLASK_API_URL || 'http://localhost:5000';
const ALLOWED_ROLES = ['user', 'lawyer', 'police', 'admin', 'court_staff', 'judge'];

async function resolveVaultAndAuth(
  vaultId: string,
  token: string | null
): Promise<
  | { error: string; status: number }
  | { vault: any; userId: mongoose.Types.ObjectId; decoded: any; user: any }
> {
  if (!token) return { error: 'Unauthorized', status: 401 };
  const decoded = verifyToken(token);
  if (!decoded || !ALLOWED_ROLES.includes(decoded.role))
    return { error: 'Unauthorized', status: 401 };

  const vault = await Vault.findOne({ vault_id: vaultId }).lean();
  if (!vault) return { error: 'Vault not found', status: 404 };

  const userId = new mongoose.Types.ObjectId(decoded.userId);
  const hasAccess = (vault as any).allowed_users.some(
    (u: any) => u.toString() === userId.toString()
  );
  if (!hasAccess && decoded.role !== 'admin')
    return { error: 'Access denied', status: 403 };

  const user = await User.findById(userId).select('name').lean();
  return { vault, userId, decoded, user };
}

// GET /api/vaults/[vaultId]/documents — list documents for this vault
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ vaultId: string }> }
) {
  try {
    await connectDB();
    const { vaultId } = await params;
    const token = request.headers.get('authorization')?.replace('Bearer ', '') ?? null;

    const resolved = await resolveVaultAndAuth(vaultId, token);
    if ('error' in resolved)
      return NextResponse.json({ success: false, message: resolved.error }, { status: resolved.status });

    const { vault } = resolved;
    const docs = await LegalDocument.find({ vault_id: (vault as any)._id })
      .populate('uploaded_by', 'name role')
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({ success: true, data: docs }, { status: 200 });
  } catch (error) {
    console.error('GET /api/vaults/[vaultId]/documents error:', error);
    return NextResponse.json({ success: false, message: 'Failed to fetch documents' }, { status: 500 });
  }
}

// POST /api/vaults/[vaultId]/documents — upload a text document + optionally analyse it
// Body: { title, content, original_name?, auto_analyze? }
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ vaultId: string }> }
) {
  try {
    await connectDB();
    const { vaultId } = await params;
    const token = request.headers.get('authorization')?.replace('Bearer ', '') ?? null;

    const resolved = await resolveVaultAndAuth(vaultId, token);
    if ('error' in resolved)
      return NextResponse.json({ success: false, message: resolved.error }, { status: resolved.status });

    const { vault, userId, decoded, user } = resolved;
    const body = await request.json();
    const { title, content, original_name, auto_analyze } = body;

    if (!title?.trim() || !content?.trim())
      return NextResponse.json(
        { success: false, message: 'title and content are required' },
        { status: 400 }
      );

    if (content.length > 50000)
      return NextResponse.json(
        { success: false, message: 'Document content must not exceed 50,000 characters.' },
        { status: 413 }
      );

    // Build document
    const docData: any = {
      vault_id: (vault as any)._id,
      uploaded_by: userId,
      uploader_role: decoded.role,
      title: title.trim(),
      original_name: original_name?.trim(),
      content: content.trim(),
      doc_type: 'uploaded',
    };

    // Optional immediate analysis via Flask
    if (auto_analyze) {
      try {
        const flaskRes = await fetch(`${FLASK_API_URL}/api/analyze-document`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: content.trim(), title: title.trim() }),
          signal: AbortSignal.timeout(30000),
        });
        if (flaskRes.ok) {
          const flaskData = await flaskRes.json();
          docData.analysis = {
            classification: flaskData.classification,
            confidence: flaskData.confidence,
            insights: flaskData.insights,
            recommendations: flaskData.recommendations,
            word_count: flaskData.word_count,
            char_count: flaskData.char_count,
            analyzed_at: new Date(),
          };
        }
      } catch (aiErr) {
        console.warn('[documents/POST] Flask analysis skipped:', aiErr instanceof Error ? aiErr.message : aiErr);
      }
    }

    const doc = await LegalDocument.create(docData);

    // Activity log
    await ActivityLog.create({
      vault_id: (vault as any)._id,
      actor_id: userId,
      actor_role: decoded.role,
      actor_name: (user as any)?.name ?? decoded.role,
      action: 'uploaded_document',
      target: title.trim(),
      metadata: { doc_id: doc._id, auto_analyze: !!auto_analyze },
    });

    return NextResponse.json({ success: true, data: doc }, { status: 201 });
  } catch (error) {
    console.error('POST /api/vaults/[vaultId]/documents error:', error);
    return NextResponse.json({ success: false, message: 'Failed to save document' }, { status: 500 });
  }
}
