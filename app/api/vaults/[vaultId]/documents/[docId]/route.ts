import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import LegalDocument from '@/models/LegalDocument';
import ActivityLog from '@/models/ActivityLog';
import Vault from '@/models/Vault';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

// GET /api/vaults/[vaultId]/documents/[docId] — fetch a single document
export async function GET(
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

    const doc = await LegalDocument.findById(docId)
      .populate('uploaded_by', 'name role')
      .lean();
    if (!doc) return NextResponse.json({ success: false, message: 'Document not found' }, { status: 404 });

    return NextResponse.json({ success: true, data: doc }, { status: 200 });
  } catch (error) {
    console.error('GET /documents/[docId] error:', error);
    return NextResponse.json({ success: false, message: 'Failed to fetch document' }, { status: 500 });
  }
}

// DELETE /api/vaults/[vaultId]/documents/[docId] — delete a document (uploader or admin only)
export async function DELETE(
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
    const doc = await LegalDocument.findById(docId);
    if (!doc) return NextResponse.json({ success: false, message: 'Document not found' }, { status: 404 });

    const isOwner = doc.uploaded_by.toString() === userId.toString();
    if (!isOwner && decoded.role !== 'admin')
      return NextResponse.json({ success: false, message: 'Only the uploader or admin can delete' }, { status: 403 });

    const title = doc.title;
    await doc.deleteOne();

    const user = await User.findById(userId).select('name').lean();
    await ActivityLog.create({
      vault_id: (vault as any)._id,
      actor_id: userId,
      actor_role: decoded.role,
      actor_name: (user as any)?.name ?? decoded.role,
      action: 'deleted_document',
      target: title,
    });

    return NextResponse.json({ success: true, message: 'Document deleted' }, { status: 200 });
  } catch (error) {
    console.error('DELETE /documents/[docId] error:', error);
    return NextResponse.json({ success: false, message: 'Failed to delete document' }, { status: 500 });
  }
}
