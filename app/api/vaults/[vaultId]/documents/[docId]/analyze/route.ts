import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import LegalDocument from '@/models/LegalDocument';
import ActivityLog from '@/models/ActivityLog';
import Vault from '@/models/Vault';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

const FLASK_API_URL = process.env.FLASK_API_URL || 'http://localhost:5000';

// POST /api/vaults/[vaultId]/documents/[docId]/analyze
// Sends document text to Flask AI server and saves the result back into the document.
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ vaultId: string; docId: string }> }
) {
  try {
    await connectDB();
    const { vaultId, docId } = await params;

    const token = request.headers.get('authorization')?.replace('Bearer ', '') ?? null;
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const vault = await Vault.findOne({ vault_id: vaultId }).lean();
    if (!vault) return NextResponse.json({ success: false, message: 'Vault not found' }, { status: 404 });

    const userId = new mongoose.Types.ObjectId(decoded.userId);
    const hasAccess =
      (vault as any).allowed_users.some((u: any) => u.toString() === userId.toString()) ||
      decoded.role === 'admin';
    if (!hasAccess) return NextResponse.json({ success: false, message: 'Access denied' }, { status: 403 });

    const doc = await LegalDocument.findById(docId);
    if (!doc) return NextResponse.json({ success: false, message: 'Document not found' }, { status: 404 });

    // Call AttorneyWise Flask analysis endpoint
    let flaskData: any;
    try {
      const flaskRes = await fetch(`${FLASK_API_URL}/api/analyze-document`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: doc.content, title: doc.title }),
        signal: AbortSignal.timeout(45000),
      });

      if (!flaskRes.ok) {
        const errBody = await flaskRes.json().catch(() => ({}));
        return NextResponse.json(
          { success: false, message: errBody.error || 'AI analysis service unavailable' },
          { status: 503 }
        );
      }

      flaskData = await flaskRes.json();
    } catch (fetchErr) {
      console.error('[analyze] Flask unreachable:', fetchErr instanceof Error ? fetchErr.message : fetchErr);
      return NextResponse.json(
        { success: false, message: 'AI analysis service offline. Ensure Flask server is running.' },
        { status: 503 }
      );
    }

    // Persist analysis result in the document
    doc.analysis = {
      classification: flaskData.classification,
      confidence: flaskData.confidence,
      insights: flaskData.insights,
      recommendations: flaskData.recommendations,
      word_count: flaskData.word_count,
      char_count: flaskData.char_count,
      analyzed_at: new Date(),
    };
    await doc.save();

    // Activity log
    const user = await User.findById(userId).select('name').lean();
    await ActivityLog.create({
      vault_id: (vault as any)._id,
      actor_id: userId,
      actor_role: decoded.role,
      actor_name: (user as any)?.name ?? decoded.role,
      action: 'analyzed_document',
      target: doc.title,
      metadata: { doc_id: doc._id, classification: flaskData.classification },
    });

    return NextResponse.json(
      { success: true, data: { analysis: doc.analysis, document_id: doc._id } },
      { status: 200 }
    );
  } catch (error) {
    console.error('POST /documents/[docId]/analyze error:', error);
    return NextResponse.json({ success: false, message: 'Analysis failed' }, { status: 500 });
  }
}
