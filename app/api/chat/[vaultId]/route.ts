import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Message from '@/models/Message';
import Vault from '@/models/Vault';
import '@/models/Fine';
import '@/models/User';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

// GET /api/chat/[vaultId] — fetch last 50 messages, mark unread as read
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ vaultId: string }> }
) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded || !['user', 'lawyer'].includes(decoded.role)) {
      return NextResponse.json({ success: false, message: 'Permission denied' }, { status: 403 });
    }

    const userId = new mongoose.Types.ObjectId(decoded.userId);
    const { vaultId } = await params;

    // Verify vault exists and user has access
    const vault = await Vault.findOne({ vault_id: vaultId })
      .populate('fine_id', 'violation_name fine_amount status')
      .populate('citizen_id', 'name nic')
      .populate('allowed_users', 'name role')
      .lean();

    if (!vault) {
      return NextResponse.json({ success: false, message: 'Vault not found' }, { status: 404 });
    }

    const isAllowed = (vault as any).allowed_users.some(
      (u: any) => u._id.toString() === userId.toString()
    );
    if (!isAllowed) {
      return NextResponse.json({ success: false, message: 'Access denied to this vault' }, { status: 403 });
    }

    // Fetch latest 500 messages in chronological order
    const messages = await Message.find({ vault_id: (vault as any)._id })
      .populate('sender_id', 'name role')
      .sort({ createdAt: -1 })
      .limit(500)
      .lean()
      .then((msgs) => msgs.reverse());

    // Mark unread messages as read
    await Message.updateMany(
      { vault_id: (vault as any)._id, read_by: { $ne: userId } },
      { $addToSet: { read_by: userId } }
    );

    // Find the assigned lawyer from allowed_users
    const lawyer = (vault as any).allowed_users.find((u: any) => u.role === 'lawyer') || null;

    return NextResponse.json(
      {
        success: true,
        messages,
        vault: {
          vault_id: (vault as any).vault_id,
          status: (vault as any).status,
          fine: (vault as any).fine_id,
          citizen: (vault as any).citizen_id,
          lawyer,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/chat error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to fetch messages', error: error instanceof Error ? error.message : 'Unknown' },
      { status: 500 }
    );
  }
}

// POST /api/chat/[vaultId] — send a message
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ vaultId: string }> }
) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded || !['user', 'lawyer'].includes(decoded.role)) {
      return NextResponse.json({ success: false, message: 'Permission denied' }, { status: 403 });
    }

    const userId = new mongoose.Types.ObjectId(decoded.userId);
    const { vaultId } = await params;
    const body = await request.json();
    const content: string = typeof body.content === 'string' ? body.content.trim() : '';
    const message_type = body.message_type;

    if (!content) {
      return NextResponse.json({ success: false, message: 'Message content is required.' }, { status: 400 });
    }
    if (content.length > 2000) {
      return NextResponse.json({ success: false, message: 'Message must not exceed 2000 characters.' }, { status: 400 });
    }

    // Verify vault access
    const vault = await Vault.findOne({ vault_id: vaultId }).lean();
    if (!vault) {
      return NextResponse.json({ success: false, message: 'Vault not found' }, { status: 404 });
    }

    const isAllowed = (vault as any).allowed_users.some(
      (u: any) => u.toString() === userId.toString()
    );
    if (!isAllowed) {
      return NextResponse.json({ success: false, message: 'Access denied to this vault' }, { status: 403 });
    }

    const message = new Message({
      vault_id: (vault as any)._id,
      sender_id: userId,
      sender_role: decoded.role as 'user' | 'lawyer',
      content: content.trim(),
      message_type: message_type === 'ai_generated' ? 'ai_generated' : 'text',
      read_by: [userId],
    });

    await message.save();
    await message.populate('sender_id', 'name role');

    return NextResponse.json({ success: true, message }, { status: 201 });
  } catch (error) {
    console.error('POST /api/chat error:', error);
    return NextResponse.json(
      { success: false, message: 'Failed to send message', error: error instanceof Error ? error.message : 'Unknown' },
      { status: 500 }
    );
  }
}
