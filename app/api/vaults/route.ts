import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Vault from '@/models/Vault';
import AuditLog from '@/models/AuditLog';
import User from '@/models/User';
import Fine from '@/models/Fine';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

// Ensure Mongoose models are registered for populate (prevents tree-shaking)
void User;
void Fine;

// Generate unique vault ID: VLT-YYYYMMDD-XXXXX
async function generateVaultId(): Promise<string> {
  const now = new Date();
  const dateStr =
    now.getFullYear().toString() +
    (now.getMonth() + 1).toString().padStart(2, '0') +
    now.getDate().toString().padStart(2, '0');

  const prefix = `VLT-${dateStr}-`;

  // Find the latest vault created today to determine the next sequence number
  const latestVault = await Vault.findOne({ vault_id: { $regex: `^${prefix}` } })
    .sort({ vault_id: -1 })
    .select('vault_id')
    .lean();

  let sequence = 1;
  if (latestVault && (latestVault as any).vault_id) {
    const lastSeq = parseInt((latestVault as any).vault_id.split('-')[2], 10);
    if (!isNaN(lastSeq)) {
      sequence = lastSeq + 1;
    }
  }

  return `${prefix}${sequence.toString().padStart(5, '0')}`;
}

// GET /api/vaults — list vaults filtered by role
export async function GET(request: NextRequest) {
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
    if (!decoded || !decoded.userId) {
      return NextResponse.json(
        { success: false, message: 'Invalid token' },
        { status: 401 }
      );
    }

    const userId = new mongoose.Types.ObjectId(decoded.userId);
    const { role } = decoded;

    const searchParams = request.nextUrl.searchParams;
    const status = searchParams.get('status');
    const page = parseInt(searchParams.get('page') || '1', 10);
    const limit = parseInt(searchParams.get('limit') || '20', 10);
    const skip = (page - 1) * limit;

    // Build query based on role
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let query: any = {};

    switch (role) {
      case 'user':
        // Citizens see only their own vaults
        query.citizen_id = userId;
        break;
      case 'police':
        // Police see cases they created
        query.officer_id = userId;
        break;
      case 'judge':
      case 'court_staff':
        // Judges/court staff see cases escalated to court or where they are in allowed_users
        query.$or = [
          { status: 'escalated_to_court' },
          { allowed_users: userId },
        ];
        break;
      case 'lawyer':
        // Lawyers see vaults they are explicitly allowed access to
        query.allowed_users = userId;
        break;
      case 'admin':
        // Admins see everything — no filter
        break;
      default:
        return NextResponse.json(
          { success: false, message: 'Permission denied' },
          { status: 403 }
        );
    }

    // Optional status filter
    if (status) {
      query.status = status;
    }

    const [vaults, total] = await Promise.all([
      Vault.find(query)
        .populate('citizen_id', 'name email nic')
        .populate('officer_id', 'name email officerId')
        .populate('fine_id', 'violation_name fine_amount status')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Vault.countDocuments(query),
    ]);

    return NextResponse.json(
      {
        success: true,
        vaults,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/vaults error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to fetch vaults',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// POST /api/vaults — create a new evidence vault
export async function POST(request: NextRequest) {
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
    if (!decoded || !['police', 'admin'].includes(decoded.role)) {
      return NextResponse.json(
        { success: false, message: 'Only police officers or admins can create vaults' },
        { status: 403 }
      );
    }

    const body = await request.json();

    const {
      fine_id,
      citizen_id,
      title,
      description,
      access_level,
      tags,
    } = body;

    // Validate required fields
    if (!fine_id || !citizen_id || !title) {
      return NextResponse.json(
        {
          success: false,
          message: 'Missing required fields: fine_id, citizen_id, title',
        },
        { status: 400 }
      );
    }

    // Validate ObjectIds
    if (!mongoose.Types.ObjectId.isValid(fine_id) || !mongoose.Types.ObjectId.isValid(citizen_id)) {
      return NextResponse.json(
        { success: false, message: 'Invalid fine_id or citizen_id' },
        { status: 400 }
      );
    }

    const vaultId = await generateVaultId();
    const officerId = new mongoose.Types.ObjectId(decoded.userId);

    const vault = new Vault({
      vault_id: vaultId,
      fine_id: new mongoose.Types.ObjectId(fine_id),
      citizen_id: new mongoose.Types.ObjectId(citizen_id),
      officer_id: officerId,
      title,
      description: description || undefined,
      access_level: access_level || 'restricted',
      tags: tags || [],
      allowed_users: [officerId, new mongoose.Types.ObjectId(citizen_id)],
    });

    await vault.save();

    // Create audit log
    await new AuditLog({
      user_id: officerId,
      action: 'create',
      resource_type: 'vault',
      resource_id: vault._id,
      description: `Vault ${vaultId} created for fine ${fine_id}`,
    }).save();

    return NextResponse.json(
      {
        success: true,
        vault_id: vaultId,
        message: 'Evidence vault created successfully',
        vault,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/vaults error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to create vault',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
