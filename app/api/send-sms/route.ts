import { NextRequest, NextResponse } from 'next/server';
import { verifyToken } from '@/lib/auth';
import { ApiResponse } from '@/types';

const SEND_LK_API_URL = 'https://sms.send.lk/api/v3/sms/send';

export async function POST(request: NextRequest) {
  // ── Auth — internal callers must supply a valid token ───────────────────
  const token = request.headers.get('authorization')?.replace('Bearer ', '');
  const decoded = token ? verifyToken(token) : null;
  if (!decoded) {
    return NextResponse.json<ApiResponse>(
      { success: false, message: 'Unauthorized' },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const { to, message } = body;

    if (!to || !message) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: 'Missing required fields: to, message' },
        { status: 400 }
      );
    }

    if (typeof message !== 'string' || message.trim().length === 0 || message.length > 1600) {
      return NextResponse.json<ApiResponse>(
        { success: false, message: 'Message must be a non-empty string up to 1600 characters.' },
        { status: 400 }
      );
    }

    const apiToken = process.env.SEND_LK_API_TOKEN;
    const senderId = process.env.SEND_LK_SENDER_ID;

    if (!apiToken || !senderId) {
      console.error('[send-sms] Missing SEND_LK_API_TOKEN or SEND_LK_SENDER_ID');
      return NextResponse.json<ApiResponse>(
        { success: false, message: 'SMS service is not configured on the server.' },
        { status: 500 }
      );
    }

    // Normalise to international format: 94XXXXXXXXX
    let recipient = to.replace(/[\s\-()+]/g, '');
    if (recipient.startsWith('0'))        recipient = '94' + recipient.slice(1);
    else if (!recipient.startsWith('94')) recipient = '94' + recipient;

    // ── Attempt JSON POST ───────────────────────────────────────────────────
    const jsonRes = await fetch(SEND_LK_API_URL, {
      method: 'POST',
      headers: {
        Authorization:  `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
        Accept:         'application/json',
      },
      body: JSON.stringify({ recipient, sender_id: senderId, message }),
    });

    const jsonData = await jsonRes.json().catch(() => null);
    const jsonOk =
      jsonData?.status === 1 ||
      jsonData?.status === 'success' ||
      jsonData?.success === true;

    if (jsonOk) {
      return NextResponse.json<ApiResponse>({ success: true, message: 'SMS sent successfully.' });
    }

    // ── Fallback: form-encoded POST ─────────────────────────────────────────
    const form = new URLSearchParams({ recipient, sender_id: senderId, message });
    const formRes  = await fetch(SEND_LK_API_URL, {
      method: 'POST',
      headers: {
        Authorization:  `Bearer ${apiToken}`,
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept:         'application/json',
      },
      body: form.toString(),
    });

    const formData = await formRes.json().catch(() => ({}));
    const formOk =
      formData?.status === 1 ||
      formData?.status === 'success' ||
      formData?.success === true;

    if (formOk) {
      return NextResponse.json<ApiResponse>({ success: true, message: 'SMS sent successfully.' });
    }

    console.error('[send-sms] Provider error:', formData?.message ?? 'unknown');
    return NextResponse.json<ApiResponse>(
      { success: false, message: formData?.message || 'SMS provider rejected the request.' },
      { status: 400 }
    );

  } catch (error) {
    console.error('[send-sms] Unexpected error:', error instanceof Error ? error.message : error);
    return NextResponse.json<ApiResponse>(
      { success: false, message: 'Internal server error.' },
      { status: 500 }
    );
  }
}
