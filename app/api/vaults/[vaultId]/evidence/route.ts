import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Vault from '@/models/Vault';
import EvidenceFile from '@/models/EvidenceFile';
import AuditLog from '@/models/AuditLog';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';
import crypto from 'crypto';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';

// GET /api/vaults/[vaultId]/evidence — list all evidence files for a vault
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ vaultId: string }> }
) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded) return NextResponse.json({ success: false, message: 'Invalid token' }, { status: 401 });

    const { vaultId } = await params;

    const query = mongoose.Types.ObjectId.isValid(vaultId)
      ? { $or: [{ vault_id: vaultId }, { _id: vaultId }] }
      : { vault_id: vaultId };

    const vault = await Vault.findOne(query);
    if (!vault) return NextResponse.json({ success: false, message: 'Vault not found' }, { status: 404 });

    // RBAC: check access
    const uid = decoded.userId.toString();
    const hasAccess =
      decoded.role === 'admin' ||
      decoded.role === 'judge' ||
      decoded.role === 'court_staff' ||
      vault.officer_id?.toString() === uid ||
      vault.citizen_id?.toString() === uid ||
      vault.allowed_users?.some((u: any) => u.toString() === uid);

    if (!hasAccess) return NextResponse.json({ success: false, message: 'Permission denied' }, { status: 403 });

    const evidenceFiles = await EvidenceFile.find({ vault_id: vault._id })
      .populate('uploaded_by', 'name role')
      .sort({ uploaded_at: -1 })
      .lean();

    return NextResponse.json({ success: true, evidence: evidenceFiles }, { status: 200 });
  } catch (error) {
    console.error('GET /api/vaults/[vaultId]/evidence error:', error);
    return NextResponse.json({ success: false, message: 'Failed to fetch evidence' }, { status: 500 });
  }
}

// POST /api/vaults/[vaultId]/evidence — upload evidence file with SHA-256 hash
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
    if (!decoded) {
      return NextResponse.json(
        { success: false, message: 'Invalid token' },
        { status: 401 }
      );
    }

    // Only police, admin, and citizens can upload evidence
    const allowedRoles = ['police', 'admin', 'user'];
    if (!allowedRoles.includes(decoded.role)) {
      return NextResponse.json(
        { success: false, message: 'You do not have permission to upload evidence' },
        { status: 403 }
      );
    }

    const { vaultId } = await params;

    // Find the vault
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

    // Check if vault is still open for evidence
    if (['closed', 'archived'].includes(vault.status)) {
      return NextResponse.json(
        { success: false, message: 'Cannot upload evidence to a closed or archived vault' },
        { status: 400 }
      );
    }

    // RBAC: verify uploader has access to this vault
    const uid = decoded.userId.toString();
    const hasAccess =
      decoded.role === 'admin' ||
      vault.officer_id.toString() === uid ||
      vault.citizen_id.toString() === uid ||
      vault.allowed_users.some((u: any) => u.toString() === uid);

    if (!hasAccess) {
      return NextResponse.json(
        { success: false, message: 'Permission denied' },
        { status: 403 }
      );
    }

    // Parse multipart form data
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const description = formData.get('description') as string | null;

    if (!file) {
      return NextResponse.json(
        { success: false, message: 'No file provided' },
        { status: 400 }
      );
    }

    // Validate file size (max 50MB)
    const MAX_FILE_SIZE = 50 * 1024 * 1024;
    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, message: 'File size exceeds 50MB limit' },
        { status: 400 }
      );
    }

    // Read file buffer
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    // Compute SHA-256 hash for integrity verification
    const sha256Hash = crypto.createHash('sha256').update(buffer).digest('hex');

    // Determine file type from MIME
    const mimeType = file.type || 'application/octet-stream';
    let fileType: 'image' | 'video' | 'document' | 'audio' | 'other' = 'other';
    if (mimeType.startsWith('image/')) fileType = 'image';
    else if (mimeType.startsWith('video/')) fileType = 'video';
    else if (mimeType.startsWith('audio/')) fileType = 'audio';
    else if (
      mimeType.includes('pdf') ||
      mimeType.includes('document') ||
      mimeType.includes('text') ||
      mimeType.includes('msword') ||
      mimeType.includes('spreadsheet')
    ) fileType = 'document';

    // Generate unique file name
    const ext = path.extname(file.name) || '';
    const uniqueName = `${vault.vault_id}_${Date.now()}_${crypto.randomBytes(4).toString('hex')}${ext}`;

    // Store file to local uploads directory
    const uploadsDir = path.join(process.cwd(), 'public', 'uploads', 'evidence', vault.vault_id);
    await mkdir(uploadsDir, { recursive: true });
    const filePath = path.join(uploadsDir, uniqueName);
    await writeFile(filePath, buffer);

    const fileUrl = `/uploads/evidence/${vault.vault_id}/${uniqueName}`;

    // Create evidence record
    const evidence = new EvidenceFile({
      vault_id: vault._id,
      uploaded_by: new mongoose.Types.ObjectId(decoded.userId),
      file_name: uniqueName,
      original_name: file.name,
      file_type: fileType,
      mime_type: mimeType,
      file_size: file.size,
      file_url: fileUrl,
      hash: sha256Hash,
      description: description || undefined,
      metadata: {
        sha256: sha256Hash,
        uploaded_from: request.headers.get('x-forwarded-for') || 'unknown',
      },
    });

    await evidence.save();

    // Audit log
    await new AuditLog({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      action: 'upload',
      resource_type: 'evidence',
      resource_id: evidence._id,
      description: `Evidence file "${file.name}" uploaded to vault ${vault.vault_id}`,
      ip_address: request.headers.get('x-forwarded-for') || undefined,
      user_agent: request.headers.get('user-agent') || undefined,
    }).save();

    return NextResponse.json(
      {
        success: true,
        message: 'Evidence uploaded successfully',
        evidence: {
          _id: evidence._id,
          file_name: uniqueName,
          original_name: file.name,
          file_type: fileType,
          file_size: file.size,
          file_url: fileUrl,
          hash: sha256Hash,
          uploaded_at: evidence.uploaded_at,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/vaults/[vaultId]/evidence error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to upload evidence',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
