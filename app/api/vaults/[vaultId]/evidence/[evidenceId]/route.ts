import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Vault from '@/models/Vault';
import EvidenceFile from '@/models/EvidenceFile';
import AuditLog from '@/models/AuditLog';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';
import { unlink } from 'fs/promises';
import path from 'path';

// DELETE /api/vaults/[vaultId]/evidence/[evidenceId]
// Only court_staff and admin can delete evidence files.
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ vaultId: string; evidenceId: string }> }
) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded || !['court_staff', 'admin'].includes(decoded.role)) {
      return NextResponse.json({ success: false, message: 'Only court staff or admin can delete evidence files' }, { status: 403 });
    }

    const { vaultId, evidenceId } = await params;

    // Resolve vault
    const vaultQuery = mongoose.Types.ObjectId.isValid(vaultId)
      ? { $or: [{ vault_id: vaultId }, { _id: vaultId }] }
      : { vault_id: vaultId };
    const vault = await Vault.findOne(vaultQuery);
    if (!vault) return NextResponse.json({ success: false, message: 'Vault not found' }, { status: 404 });

    // Find evidence file
    const evidence = await EvidenceFile.findOne({ _id: evidenceId, vault_id: vault._id });
    if (!evidence) return NextResponse.json({ success: false, message: 'Evidence file not found' }, { status: 404 });

    // Remove from disk
    try {
      const diskPath = path.join(process.cwd(), 'public', evidence.file_url);
      await unlink(diskPath);
    } catch { /* ignore if file already missing */ }

    // Remove DB record
    await evidence.deleteOne();

    // Audit log
    await new AuditLog({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      action: 'delete',
      resource_type: 'evidence',
      resource_id: new mongoose.Types.ObjectId(evidenceId),
      description: `Evidence file "${evidence.original_name}" deleted from vault ${vault.vault_id} by ${decoded.role}`,
    }).save();

    return NextResponse.json({ success: true, message: `Evidence file "${evidence.original_name}" deleted.` });
  } catch (error) {
    console.error('DELETE /api/vaults/[vaultId]/evidence/[evidenceId] error:', error);
    return NextResponse.json({ success: false, message: 'Failed to delete evidence file' }, { status: 500 });
  }
}
