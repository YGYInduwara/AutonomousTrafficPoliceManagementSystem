import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Vault from '@/models/Vault';
import EvidenceFile from '@/models/EvidenceFile';
import AuditLog from '@/models/AuditLog';
import User from '@/models/User';
import Fine from '@/models/Fine';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';
import { unlink } from 'fs/promises';
import path from 'path';

// Ensure Mongoose models are registered for populate (prevents tree-shaking)
void User;
void Fine;

// Check if user has access to this vault based on role
function hasVaultAccess(
  vault: any,
  userId: string,
  role: string
): boolean {
  const uid = userId.toString();

  switch (role) {
    case 'user':
      // Citizens can only see their own vault
      return vault.citizen_id?.toString() === uid ||
        vault.citizen_id?._id?.toString() === uid;
    case 'police':
      // Police see vaults they created
      return vault.officer_id?.toString() === uid ||
        vault.officer_id?._id?.toString() === uid;
    case 'judge':
    case 'court_staff':
      // Judges/court staff can access escalated vaults or those they're allowed in
      return vault.status === 'escalated_to_court' ||
        vault.allowed_users?.some((u: any) => u.toString() === uid || u._id?.toString() === uid);
    case 'lawyer':
      // Lawyers only access vaults they're explicitly allowed in
      return vault.allowed_users?.some((u: any) => u.toString() === uid || u._id?.toString() === uid);
    case 'admin':
      return true;
    default:
      return false;
  }
}

// GET /api/vaults/[vaultId] — get single vault with evidence files and audit logs
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ vaultId: string }> }
) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json(
        { success: false, message: 'Invalid token' },
        { status: 401 }
      );
    }

    const { vaultId } = await params;

    // Look up by vault_id (VLT-...) or by MongoDB _id
    const query = mongoose.Types.ObjectId.isValid(vaultId)
      ? { $or: [{ vault_id: vaultId }, { _id: vaultId }] }
      : { vault_id: vaultId };

    const vault = await Vault.findOne(query)
      .populate('citizen_id', 'name email nic phone')
      .populate('officer_id', 'name email officerId department')
      .populate('fine_id', 'nic driver_name vehicle_number violation_name fine_amount status recorded_at')
      .populate('allowed_users', 'name email role');

    if (!vault) {
      return NextResponse.json(
        { success: false, message: 'Vault not found' },
        { status: 404 }
      );
    }

    // RBAC check
    if (!hasVaultAccess(vault, decoded.userId, decoded.role)) {
      return NextResponse.json(
        { success: false, message: 'Permission denied' },
        { status: 403 }
      );
    }

    // Fetch related evidence files and audit logs in parallel
    const [evidenceFiles, auditLogs] = await Promise.all([
      EvidenceFile.find({ vault_id: vault._id })
        .populate('uploaded_by', 'name email role')
        .sort({ uploaded_at: -1 })
        .lean(),
      AuditLog.find({ resource_type: 'vault', resource_id: vault._id })
        .populate('user_id', 'name email role')
        .sort({ performed_at: -1 })
        .limit(50)
        .lean(),
    ]);

    // Log the read access
    await new AuditLog({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      action: 'read',
      resource_type: 'vault',
      resource_id: vault._id,
      description: `Vault ${vault.vault_id} viewed by ${decoded.role}`,
    }).save();

    return NextResponse.json(
      {
        success: true,
        vault,
        evidence_files: evidenceFiles,
        audit_logs: auditLogs,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/vaults/[vaultId] error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to fetch vault',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// PATCH /api/vaults/[vaultId] — update vault status or citizen decision
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ vaultId: string }> }
) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json(
        { success: false, message: 'Invalid token' },
        { status: 401 }
      );
    }

    const { vaultId } = await params;
    const body = await request.json();

    const query = mongoose.Types.ObjectId.isValid(vaultId)
      ? { $or: [{ vault_id: vaultId }, { _id: vaultId }] }
      : { vault_id: vaultId };

    const vault = await Vault.findOne(query);

    if (!vault) {
      return NextResponse.json(
        { success: false, message: 'Vault not found' },
        { status: 404 }
      );
    }

    // RBAC check
    if (!hasVaultAccess(vault, decoded.userId, decoded.role)) {
      return NextResponse.json(
        { success: false, message: 'Permission denied' },
        { status: 403 }
      );
    }

    const userId = new mongoose.Types.ObjectId(decoded.userId);
    const changes: Record<string, unknown> = {};

    // Citizen decision (only citizens can set their decision)
    if (body.citizen_decision !== undefined) {
      if (decoded.role !== 'user') {
        return NextResponse.json(
          { success: false, message: 'Only citizens can submit a decision' },
          { status: 403 }
        );
      }
      if (!['accept', 'dispute'].includes(body.citizen_decision)) {
        return NextResponse.json(
          { success: false, message: 'citizen_decision must be "accept" or "dispute"' },
          { status: 400 }
        );
      }

      changes.citizen_decision = body.citizen_decision;
      vault.citizen_decision = body.citizen_decision;

      // Auto-escalate to court on dispute
      if (body.citizen_decision === 'dispute') {
        changes.status = 'escalated_to_court';
        vault.status = 'escalated_to_court';
      }

      // Close vault on accept
      if (body.citizen_decision === 'accept') {
        changes.status = 'closed';
        vault.status = 'closed';
        vault.closed_at = new Date();
      }
    }

    // Status update (police, admin, judge, court_staff)
    if (body.status !== undefined && body.citizen_decision === undefined) {
      const allowedStatusUpdaters = ['police', 'admin', 'judge', 'court_staff'];
      if (!allowedStatusUpdaters.includes(decoded.role)) {
        return NextResponse.json(
          { success: false, message: 'You do not have permission to update vault status' },
          { status: 403 }
        );
      }

      const validStatuses = ['open', 'under_review', 'escalated_to_court', 'closed', 'archived'];
      if (!validStatuses.includes(body.status)) {
        return NextResponse.json(
          { success: false, message: `Invalid status. Must be one of: ${validStatuses.join(', ')}` },
          { status: 400 }
        );
      }

      changes.status = body.status;
      vault.status = body.status;

      if (body.status === 'closed' || body.status === 'archived') {
        vault.closed_at = new Date();
      }
    }

    // Update access level (police, admin only)
    if (body.access_level !== undefined) {
      if (!['police', 'admin'].includes(decoded.role)) {
        return NextResponse.json(
          { success: false, message: 'Only police or admin can change access level' },
          { status: 403 }
        );
      }
      const VALID_ACCESS_LEVELS = ['public', 'restricted', 'confidential'];
      if (!VALID_ACCESS_LEVELS.includes(body.access_level)) {
        return NextResponse.json(
          { success: false, message: `access_level must be one of: ${VALID_ACCESS_LEVELS.join(', ')}` },
          { status: 400 }
        );
      }
      changes.access_level = body.access_level;
      vault.access_level = body.access_level;
    }

    // Add users to allowed_users list (police, admin, judge)
    if (body.add_allowed_user !== undefined) {
      if (!['police', 'admin', 'judge'].includes(decoded.role)) {
        return NextResponse.json(
          { success: false, message: 'You do not have permission to grant vault access' },
          { status: 403 }
        );
      }
      if (mongoose.Types.ObjectId.isValid(body.add_allowed_user)) {
        const newUserId = new mongoose.Types.ObjectId(body.add_allowed_user);
        if (!vault.allowed_users.some((u: any) => u.toString() === newUserId.toString())) {
          vault.allowed_users.push(newUserId);
          changes.add_allowed_user = body.add_allowed_user;
        }
      }
    }

    if (Object.keys(changes).length === 0) {
      return NextResponse.json(
        { success: false, message: 'No valid fields to update' },
        { status: 400 }
      );
    }

    await vault.save();

    // Audit log
    await new AuditLog({
      user_id: userId,
      action: 'update',
      resource_type: 'vault',
      resource_id: vault._id,
      description: `Vault ${vault.vault_id} updated by ${decoded.role}`,
      changes,
    }).save();

    return NextResponse.json(
      {
        success: true,
        message: 'Vault updated successfully',
        vault,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('PATCH /api/vaults/[vaultId] error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to update vault',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// DELETE /api/vaults/[vaultId] — court_staff / admin only: delete vault + all evidence
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ vaultId: string }> }
) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded || !['court_staff', 'admin'].includes(decoded.role)) {
      return NextResponse.json({ success: false, message: 'Only court staff or admin can delete vaults' }, { status: 403 });
    }

    const { vaultId } = await params;
    const query = mongoose.Types.ObjectId.isValid(vaultId)
      ? { $or: [{ vault_id: vaultId }, { _id: vaultId }] }
      : { vault_id: vaultId };

    const vault = await Vault.findOne(query);
    if (!vault) return NextResponse.json({ success: false, message: 'Vault not found' }, { status: 404 });

    // Delete all evidence files from disk + DB
    const evidenceFiles = await EvidenceFile.find({ vault_id: vault._id }).lean();
    for (const ef of evidenceFiles) {
      try {
        const diskPath = path.join(process.cwd(), 'public', (ef as any).file_url);
        await unlink(diskPath);
      } catch { /* file may not exist on disk */ }
    }
    await EvidenceFile.deleteMany({ vault_id: vault._id });

    // Audit before deletion
    await new AuditLog({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      action: 'delete',
      resource_type: 'vault',
      resource_id: vault._id,
      description: `Vault ${vault.vault_id} and ${evidenceFiles.length} evidence file(s) permanently deleted by ${decoded.role}`,
    }).save();

    await vault.deleteOne();

    return NextResponse.json({ success: true, message: `Vault ${vault.vault_id} and all evidence deleted.` });
  } catch (error) {
    console.error('DELETE /api/vaults/[vaultId] error:', error);
    return NextResponse.json({ success: false, message: 'Failed to delete vault' }, { status: 500 });
  }
}
