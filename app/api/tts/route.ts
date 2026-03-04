import { NextRequest, NextResponse } from 'next/server';

const FLASK_API_URL = process.env.FLASK_API_URL || 'http://localhost:5000';

// POST /api/tts — proxy to AttorneyWise Flask gTTS backend
// Body: { text: string }
// Returns: audio/mpeg stream (MP3 audio)
export async function POST(request: NextRequest) {
  try {
    const { text } = await request.json();

    if (!text || !text.trim()) {
      return NextResponse.json({ error: 'Text is required' }, { status: 400 });
    }

    const flaskRes = await fetch(`${FLASK_API_URL}/api/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: text.trim() }),
      signal: AbortSignal.timeout(10000), // 10s timeout
    });

    if (!flaskRes.ok) {
      return NextResponse.json(
        { error: 'TTS service unavailable' },
        { status: flaskRes.status }
      );
    }

    const audioBuffer = await flaskRes.arrayBuffer();

    return new NextResponse(audioBuffer, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    // Flask not running — caller should fall back to browser TTS
    console.warn('[TTS] Flask backend unavailable:', error instanceof Error ? error.message : error);
    return NextResponse.json({ error: 'TTS service offline' }, { status: 503 });
  }
}
