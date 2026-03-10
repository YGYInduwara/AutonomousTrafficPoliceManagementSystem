import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Vault from '@/models/Vault';
import CourtSchedule from '@/models/CourtSchedule';
import User from '@/models/User';
import AuditLog from '@/models/AuditLog';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

// RBAC check for lawyer operations
// Citizens ('user') can book a lawyer for their own vault from the marketplace
function canAssignLawyer(role: string): boolean {
  return ['judge', 'court_staff', 'admin', 'user'].includes(role);
}

function hasVaultAccess(vault: any, userId: string, role: string): boolean {
  const uid = userId.toString();

  switch (role) {
    case 'user':
      return vault.citizen_id?.toString() === uid || vault.citizen_id?._id?.toString() === uid;
    case 'police':
      return vault.officer_id?.toString() === uid || vault.officer_id?._id?.toString() === uid;
    case 'judge':
    case 'court_staff':
      return (
        vault.status === 'escalated_to_court' ||
        vault.allowed_users?.some((u: any) => u.toString() === uid || u._id?.toString() === uid)
      );
    case 'lawyer':
      return vault.allowed_users?.some((u: any) => u.toString() === uid || u._id?.toString() === uid);
    case 'admin':
      return true;
    default:
      return false;
  }
}

// GET /api/vaults/[vaultId]/lawyer — get assigned lawyer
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

    // Find vault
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

    // Check access
    if (!hasVaultAccess(vault, decoded.userId, decoded.role)) {
      return NextResponse.json(
        { success: false, message: 'Permission denied' },
        { status: 403 }
      );
    }

    // Get assigned lawyer if exists
    let lawyer = null;
    if (vault.lawyer_id) {
      lawyer = await User.findById(vault.lawyer_id).select(
        'name email phone barCouncilId specialization rating hourlyRate'
      );
    }

    // Log audit
    await new AuditLog({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      action: 'read',
      resource_type: 'vault_lawyer',
      resource_id: vault._id,
      description: `Vault ${vault.vault_id} lawyer details viewed`,
    }).save();

    return NextResponse.json(
      {
        success: true,
        lawyer,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/vaults/[vaultId]/lawyer error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to fetch lawyer',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// POST /api/vaults/[vaultId]/lawyer — assign lawyer to vault
export async function POST(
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
    if (!decoded || !canAssignLawyer(decoded.role)) {
      return NextResponse.json(
        { success: false, message: 'Permission denied' },
        { status: 403 }
      );
    }

    const { vaultId } = await params;
    const body = await request.json();
    const { lawyer_id, notes } = body;

    // Validation
    if (!lawyer_id) {
      return NextResponse.json(
        { success: false, message: 'lawyer_id is required' },
        { status: 400 }
      );
    }

    // Find vault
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

    // Check vault access first
    if (!hasVaultAccess(vault, decoded.userId, decoded.role)) {
      return NextResponse.json(
        { success: false, message: 'Permission denied' },
        { status: 403 }
      );
    }

    // Verify lawyer exists and has lawyer role
    const lawyerObjectId = new mongoose.Types.ObjectId(lawyer_id);
    const lawyer = await User.findById(lawyerObjectId);

    if (!lawyer) {
      return NextResponse.json(
        { success: false, message: 'Lawyer not found' },
        { status: 404 }
      );
    }

    if (lawyer.role !== 'lawyer') {
      return NextResponse.json(
        { success: false, message: 'User is not a lawyer' },
        { status: 400 }
      );
    }

    // Check if lawyer already assigned
    if (vault.lawyer_id) {
      return NextResponse.json(
        {
          success: false,
          message: 'Lawyer already assigned to this case. Remove first to assign a different lawyer.',
        },
        { status: 400 }
      );
    }

    // Update vault: add lawyer_id and add lawyer to allowed_users
    vault.lawyer_id = lawyerObjectId;
    if (!vault.allowed_users) {
      vault.allowed_users = [];
    }
    if (!vault.allowed_users.some((u: any) => u.toString() === lawyer_id)) {
      vault.allowed_users.push(lawyerObjectId);
    }
    await vault.save();

    // Update CourtSchedule if exists
    if (vault.fine_id) {
      const courtSchedule = await CourtSchedule.findOne({
        vault_id: vault._id,
      });

      if (courtSchedule) {
        courtSchedule.lawyer_id = lawyerObjectId;
        if (notes) {
          (courtSchedule as any).lawyer_notes = notes;
        }
        await courtSchedule.save();
      }
    }

    // Create audit log entries
    await Promise.all([
      new AuditLog({
        user_id: new mongoose.Types.ObjectId(decoded.userId),
        action: 'create',
        resource_type: 'vault_lawyer',
        resource_id: vault._id,
        description: `Lawyer ${lawyer.name} assigned to vault ${vault.vault_id}`,
        changes: {
          lawyer_id: lawyer_id,
          lawyer_name: lawyer.name,
          assigned_by: decoded.role,
        },
      }).save(),
      new AuditLog({
        user_id: new mongoose.Types.ObjectId(decoded.userId),
        action: 'update',
        resource_type: 'vault',
        resource_id: vault._id,
        description: `Vault ${vault.vault_id} lawyer assignment: ${lawyer.name}`,
      }).save(),
    ]);

    // Return populated lawyer data
    const populatedLawyer = await User.findById(lawyerObjectId).select(
      'name email phone barCouncilId specialization rating hourlyRate'
    );

    return NextResponse.json(
      {
        success: true,
        message: 'Lawyer assigned successfully',
        lawyer: populatedLawyer,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('POST /api/vaults/[vaultId]/lawyer error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to assign lawyer',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// DELETE /api/vaults/[vaultId]/lawyer — remove lawyer from vault
export async function DELETE(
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
    if (!decoded || !canAssignLawyer(decoded.role)) {
      return NextResponse.json(
        { success: false, message: 'Only judges, court staff, and admins can remove lawyers' },
        { status: 403 }
      );
    }

    const { vaultId } = await params;

    // Find vault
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

    // Check access
    if (!hasVaultAccess(vault, decoded.userId, decoded.role)) {
      return NextResponse.json(
        { success: false, message: 'Permission denied' },
        { status: 403 }
      );
    }

    // Get lawyer name before removing
    const lawyerName = vault.lawyer_id
      ? (await User.findById(vault.lawyer_id))?.name || 'Unknown'
      : 'N/A';

    // Remove lawyer — capture ID before nulling it
    const removedLawyerId = vault.lawyer_id?.toString();
    vault.lawyer_id = null;
    if (vault.allowed_users && removedLawyerId) {
      vault.allowed_users = vault.allowed_users.filter(
        (u: any) => u.toString() !== removedLawyerId
      );
    }
    await vault.save();

    // Update CourtSchedule if exists
    if (vault.fine_id) {
      const courtSchedule = await CourtSchedule.findOne({
        vault_id: vault._id,
      });

      if (courtSchedule) {
        courtSchedule.lawyer_id = null;
        (courtSchedule as any).lawyer_notes = undefined;
        await courtSchedule.save();
      }
    }

    // Create audit log
    await new AuditLog({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      action: 'delete',
      resource_type: 'vault_lawyer',
      resource_id: vault._id,
      description: `Lawyer ${lawyerName} removed from vault ${vault.vault_id}`,
    }).save();

    return NextResponse.json(
      {
        success: true,
        message: 'Lawyer removed successfully',
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('DELETE /api/vaults/[vaultId]/lawyer error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to remove lawyer',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
