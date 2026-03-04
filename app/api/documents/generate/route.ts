import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import LegalDocument from '@/models/LegalDocument';
import ActivityLog from '@/models/ActivityLog';
import Vault from '@/models/Vault';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

const FLASK_API_URL = process.env.FLASK_API_URL || 'http://localhost:5000';

// POST /api/documents/generate
// Generates a document from a template using GPT-2 and saves it to the vault.
// Body: { vault_id: string, template_type: string, context: string, title?: string }
export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '') ?? null;
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded || !['user', 'lawyer', 'admin'].includes(decoded.role))
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const body = await request.json();
    const { vault_id, template_type, context, title } = body;

    if (!vault_id || !template_type?.trim() || !context?.trim())
      return NextResponse.json(
        { success: false, message: 'vault_id, template_type, and context are required' },
        { status: 400 }
      );

    const vault = await Vault.findOne({ vault_id }).lean();
    if (!vault) return NextResponse.json({ success: false, message: 'Vault not found' }, { status: 404 });

    const userId = new mongoose.Types.ObjectId(decoded.userId);
    const hasAccess =
      (vault as any).allowed_users.some((u: any) => u.toString() === userId.toString()) ||
      decoded.role === 'admin';
    if (!hasAccess) return NextResponse.json({ success: false, message: 'Access denied' }, { status: 403 });

    // Call Flask document generation endpoint
    let flaskData: any;
    try {
      const flaskRes = await fetch(`${FLASK_API_URL}/api/generate-document`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ template_type: template_type.trim(), context: context.trim() }),
        signal: AbortSignal.timeout(45000),
      });

      if (!flaskRes.ok) {
        const errBody = await flaskRes.json().catch(() => ({}));
        return NextResponse.json(
          { success: false, message: errBody.error || 'Document generation service unavailable' },
          { status: 503 }
        );
      }
      flaskData = await flaskRes.json();
    } catch (fetchErr) {
      console.error('[generate] Flask unreachable:', fetchErr instanceof Error ? fetchErr.message : fetchErr);
      return NextResponse.json(
        { success: false, message: 'Document generation service offline. Ensure Flask server is running.' },
        { status: 503 }
      );
    }

    const docTitle =
      title?.trim() ||
      `Generated ${template_type.replace(/_/g, ' ')} — ${new Date().toLocaleDateString()}`;

    // Persist generated document
    const doc = await LegalDocument.create({
      vault_id: (vault as any)._id,
      uploaded_by: userId,
      uploader_role: decoded.role,
      title: docTitle,
      content: flaskData.document,
      doc_type: 'generated',
      template_type: template_type.trim(),
    });

    const user = await User.findById(userId).select('name').lean();
    await ActivityLog.create({
      vault_id: (vault as any)._id,
      actor_id: userId,
      actor_role: decoded.role,
      actor_name: (user as any)?.name ?? decoded.role,
      action: 'generated_document',
      target: docTitle,
      metadata: { template_type, doc_id: doc._id },
    });

    return NextResponse.json(
      {
        success: true,
        data: {
          document_id: doc._id,
          title: doc.title,
          content: flaskData.document,
          template_type,
          available_templates: flaskData.available_templates,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /documents/generate error:', error);
    return NextResponse.json({ success: false, message: 'Document generation failed' }, { status: 500 });
  }
}
