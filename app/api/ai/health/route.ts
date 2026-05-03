import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';

const FLASK_API_URL = process.env.FLASK_API_URL || 'http://localhost:5000';

// GET /api/ai/health — check if the Flask AI service is reachable
export async function GET(request: NextRequest) {
  const token = request.headers.get('authorization')?.replace('Bearer ', '');
  if (!token || !verifyToken(token)) {
    return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });
  }

  try {
    const res = await fetch(`${FLASK_API_URL}/api/health`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) {
      return NextResponse.json(
        { success: false, online: false, message: 'AI service returned an error' },
        { status: 503 }
      );
    }
    const data = await res.json();
    return NextResponse.json({ success: true, online: true, features: data.features }, { status: 200 });
  } catch {
    return NextResponse.json(
      { success: false, online: false, message: 'AI service is offline' },
      { status: 503 }
    );
  }
}
