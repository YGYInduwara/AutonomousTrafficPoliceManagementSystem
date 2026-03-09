import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Vault from '@/models/Vault';
import EvidenceFile from '@/models/EvidenceFile';
import CustodyLog from '@/models/CustodyLog';
import AuditLog from '@/models/AuditLog';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

type Params = Promise<{ vaultId: string; evidenceId: string }>;

// GET /api/vaults/[vaultId]/evidence/[evidenceId]/custody
// Returns the full chain-of-custody log for a specific evidence file.
export async function GET(request: NextRequest, { params }: { params: Params }) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded) return NextResponse.json({ success: false, message: 'Invalid token' }, { status: 401 });

    const { vaultId, evidenceId } = await params;

    // Resolve vault
    const vaultQuery = mongoose.Types.ObjectId.isValid(vaultId)
      ? { $or: [{ vault_id: vaultId }, { _id: vaultId }] }
      : { vault_id: vaultId };
    const vault = await Vault.findOne(vaultQuery);
    if (!vault) return NextResponse.json({ success: false, message: 'Vault not found' }, { status: 404 });

    // RBAC — admins, judges, court_staff, and vault participants can view
    const uid = decoded.userId.toString();
    const hasAccess =
      ['admin', 'judge', 'court_staff'].includes(decoded.role) ||
      vault.officer_id?.toString() === uid ||
      vault.citizen_id?.toString() === uid ||
      vault.allowed_users?.some((u: any) => u.toString() === uid);

    if (!hasAccess) return NextResponse.json({ success: false, message: 'Permission denied' }, { status: 403 });

    // Confirm evidence belongs to this vault
    const evidence = await EvidenceFile.findOne({ _id: evidenceId, vault_id: vault._id });
    if (!evidence) return NextResponse.json({ success: false, message: 'Evidence not found' }, { status: 404 });

    const logs = await CustodyLog.find({ evidence_id: evidence._id })
      .sort({ performed_at: 1 })
      .lean();

    return NextResponse.json({ success: true, data: logs });
  } catch (error) {
    console.error('GET custody error:', error);
    return NextResponse.json({ success: false, message: 'Failed to fetch custody log' }, { status: 500 });
  }
}

// POST /api/vaults/[vaultId]/evidence/[evidenceId]/custody
// Adds a new custody entry. Only police, admin, court_staff, and judge can log custody events.
export async function POST(request: NextRequest, { params }: { params: Params }) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded) return NextResponse.json({ success: false, message: 'Invalid token' }, { status: 401 });

    const allowedRoles = ['police', 'admin', 'court_staff', 'judge'];
    if (!allowedRoles.includes(decoded.role)) {
      return NextResponse.json({ success: false, message: 'Only authorised officers can log custody events' }, { status: 403 });
    }

    const { vaultId, evidenceId } = await params;

    const vaultQuery = mongoose.Types.ObjectId.isValid(vaultId)
      ? { $or: [{ vault_id: vaultId }, { _id: vaultId }] }
      : { vault_id: vaultId };
    const vault = await Vault.findOne(vaultQuery);
    if (!vault) return NextResponse.json({ success: false, message: 'Vault not found' }, { status: 404 });

    const evidence = await EvidenceFile.findOne({ _id: evidenceId, vault_id: vault._id });
    if (!evidence) return NextResponse.json({ success: false, message: 'Evidence not found' }, { status: 404 });

    const body = await request.json();
    const { action, received_from, transferred_to, location, notes } = body;

    const VALID_ACTIONS = ['collected', 'transferred', 'examined', 'sealed', 'submitted_court', 'returned', 'destroyed'];
    if (!action || !VALID_ACTIONS.includes(action)) {
      return NextResponse.json({ success: false, message: `action must be one of: ${VALID_ACTIONS.join(', ')}` }, { status: 400 });
    }

    // Look up actor's name
    const actor = await User.findById(decoded.userId).lean() as any;
    const custodianName = actor?.name ?? 'Unknown';

    const entry = await CustodyLog.create({
      evidence_id: evidence._id,
      vault_id: vault._id,
      action,
      custodian_id: new mongoose.Types.ObjectId(decoded.userId),
      custodian_name: custodianName,
      custodian_role: decoded.role,
      received_from: received_from || undefined,
      transferred_to: transferred_to || undefined,
      location: location || undefined,
      notes: notes || undefined,
    });

    // Audit log
    await new AuditLog({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      action: 'update',
      resource_type: 'evidence',
      resource_id: evidence._id,
      description: `Custody event "${action}" logged for evidence "${evidence.original_name}" in vault ${vault.vault_id}`,
      ip_address: request.headers.get('x-forwarded-for') || undefined,
    }).save();

    return NextResponse.json({ success: true, message: 'Custody entry recorded', data: entry }, { status: 201 });
  } catch (error) {
    console.error('POST custody error:', error);
    return NextResponse.json({ success: false, message: 'Failed to record custody event' }, { status: 500 });
  }
}
