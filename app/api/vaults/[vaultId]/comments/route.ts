import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Comment from '@/models/Comment';
import ActivityLog from '@/models/ActivityLog';
import Vault from '@/models/Vault';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

async function resolveAccess(vaultId: string, token: string | null) {
  if (!token) return { error: 'Unauthorized', status: 401 } as const;
  const decoded = verifyToken(token);
  if (!decoded) return { error: 'Unauthorized', status: 401 } as const;

  const vault = await Vault.findOne({ vault_id: vaultId }).lean();
  if (!vault) return { error: 'Vault not found', status: 404 } as const;

  const userId = new mongoose.Types.ObjectId(decoded.userId);
  const hasAccess =
    (vault as any).allowed_users.some((u: any) => u.toString() === userId.toString()) ||
    decoded.role === 'admin';
  if (!hasAccess) return { error: 'Access denied', status: 403 } as const;

  const user = await User.findById(userId).select('name').lean();
  return { vault, userId, decoded, user };
}

// GET /api/vaults/[vaultId]/comments — list all comments (optionally filtered by doc_id)
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ vaultId: string }> }
) {
  try {
    await connectDB();
    const { vaultId } = await params;
    const token = request.headers.get('authorization')?.replace('Bearer ', '') ?? null;

    const resolved = await resolveAccess(vaultId, token);
    if ('error' in resolved)
      return NextResponse.json({ success: false, message: resolved.error }, { status: resolved.status });

    const { vault } = resolved;
    const docId = request.nextUrl.searchParams.get('doc_id');

    const filter: any = { vault_id: (vault as any)._id };
    if (docId) filter.doc_id = new mongoose.Types.ObjectId(docId);

    const comments = await Comment.find(filter)
      .populate('author_id', 'name role')
      .sort({ createdAt: -1 })
      .lean();

    return NextResponse.json({ success: true, data: comments }, { status: 200 });
  } catch (error) {
    console.error('GET /vaults/comments error:', error);
    return NextResponse.json({ success: false, message: 'Failed to fetch comments' }, { status: 500 });
  }
}

// POST /api/vaults/[vaultId]/comments — add a comment
// Body: { content, doc_id? }
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ vaultId: string }> }
) {
  try {
    await connectDB();
    const { vaultId } = await params;
    const token = request.headers.get('authorization')?.replace('Bearer ', '') ?? null;

    const resolved = await resolveAccess(vaultId, token);
    if ('error' in resolved)
      return NextResponse.json({ success: false, message: resolved.error }, { status: resolved.status });

    const { vault, userId, decoded, user } = resolved;
    const body = await request.json();
    const content: string = typeof body.content === 'string' ? body.content.trim() : '';
    const { doc_id } = body;

    if (!content)
      return NextResponse.json({ success: false, message: 'Comment content is required.' }, { status: 400 });
    if (content.length > 2000)
      return NextResponse.json({ success: false, message: 'Comment must not exceed 2000 characters.' }, { status: 400 });

    const commentData: any = {
      vault_id: (vault as any)._id,
      author_id: userId,
      author_role: decoded.role,
      author_name: (user as any)?.name ?? decoded.role,
      content,
    };
    if (doc_id) commentData.doc_id = new mongoose.Types.ObjectId(doc_id);

    const comment = await Comment.create(commentData);

    await ActivityLog.create({
      vault_id: (vault as any)._id,
      actor_id: userId,
      actor_role: decoded.role,
      actor_name: (user as any)?.name ?? decoded.role,
      action: 'added_comment',
      metadata: { comment_id: comment._id, has_doc: !!doc_id },
    });

    return NextResponse.json({ success: true, data: comment }, { status: 201 });
  } catch (error) {
    console.error('POST /vaults/comments error:', error);
    return NextResponse.json({ success: false, message: 'Failed to post comment' }, { status: 500 });
  }
}
