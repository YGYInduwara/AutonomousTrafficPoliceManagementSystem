import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Vault from '@/models/Vault';
import User from '@/models/User';
import ActivityLog from '@/models/ActivityLog';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

// POST /api/vaults/[vaultId]/share
// Body: { action: 'add' | 'remove', user_id: string }
// Only lawyers, admin, or the citizen who owns the vault can share it.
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
    if (!decoded) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const vault = await Vault.findOne({ vault_id: vaultId });
    if (!vault) return NextResponse.json({ success: false, message: 'Vault not found' }, { status: 404 });

    const actorId = new mongoose.Types.ObjectId(decoded.userId);
    const isOwner = vault.citizen_id.toString() === actorId.toString();
    const isAdmin = decoded.role === 'admin';
    const isLawyer = decoded.role === 'lawyer';

    if (!isOwner && !isAdmin && !isLawyer)
      return NextResponse.json(
        { success: false, message: 'Only the citizen, lawyer, or admin can share this vault' },
        { status: 403 }
      );

    // Lawyers can only manage their own access
    if (isLawyer) {
      const hasAccess = vault.allowed_users.some((u) => u.toString() === actorId.toString());
      if (!hasAccess)
        return NextResponse.json({ success: false, message: 'Access denied' }, { status: 403 });
    }

    const body = await request.json();
    const { action, user_id } = body;

    if (!action || !user_id)
      return NextResponse.json({ success: false, message: 'action and user_id are required' }, { status: 400 });
    if (!['add', 'remove'].includes(action))
      return NextResponse.json({ success: false, message: "action must be 'add' or 'remove'" }, { status: 400 });

    const targetUserId = new mongoose.Types.ObjectId(user_id);
    const targetUser = await User.findById(targetUserId).select('name role').lean();
    if (!targetUser)
      return NextResponse.json({ success: false, message: 'Target user not found' }, { status: 404 });

    // Prevent removing core users (officer or citizen)
    const isCoreUser =
      vault.citizen_id.toString() === targetUserId.toString() ||
      vault.officer_id.toString() === targetUserId.toString();
    if (isCoreUser && action === 'remove')
      return NextResponse.json(
        { success: false, message: 'Cannot remove the citizen or officer from a vault' },
        { status: 400 }
      );

    const alreadyHas = vault.allowed_users.some((u) => u.toString() === targetUserId.toString());

    if (action === 'add') {
      if (!alreadyHas) vault.allowed_users.push(targetUserId);
    } else {
      vault.allowed_users = vault.allowed_users.filter(
        (u) => u.toString() !== targetUserId.toString()
      ) as any;
    }

    await vault.save();

    const actor = await User.findById(actorId).select('name').lean();
    await ActivityLog.create({
      vault_id: vault._id,
      actor_id: actorId,
      actor_role: decoded.role,
      actor_name: (actor as any)?.name ?? decoded.role,
      action: action === 'add' ? 'shared_vault' : 'removed_access',
      target: (targetUser as any).name ?? user_id,
      metadata: { target_user_id: user_id, target_role: (targetUser as any).role },
    });

    return NextResponse.json(
      {
        success: true,
        message: action === 'add' ? 'User added to vault' : 'User removed from vault',
        allowed_users: vault.allowed_users,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('POST /vaults/share error:', error);
    return NextResponse.json({ success: false, message: 'Failed to update vault access' }, { status: 500 });
  }
}
