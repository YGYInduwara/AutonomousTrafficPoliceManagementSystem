import { NextRequest, NextResponse } from 'next/server';

const SPEECH_ENHANCER_URL = process.env.SPEECH_ENHANCER_URL || 'http://localhost:5000';

export async function POST(request: NextRequest) {
  let originalText = '';
  try {
    const body = await request.json();
    originalText = body.text || '';
    const language = body.language || 'en';

    if (!originalText) {
      return NextResponse.json({ error: 'Text is required' }, { status: 400 });
    }

    const res = await fetch(`${SPEECH_ENHANCER_URL}/speech/correct`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: originalText, language }),
    });

    if (!res.ok) {
      return NextResponse.json({ corrected: originalText, confidence: 1.0 });
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ corrected: originalText, confidence: 1.0 });
  }
}
