/**
 * Server-side SMS helper.
 * Reuses the same send.lk logic from /api/send-sms but callable directly
 * from other API routes without an HTTP round-trip.
 */

const SEND_LK_API_URL = 'https://sms.send.lk/api/v3/sms/send';

function formatPhone(raw: string): string {
    let num = raw.replace(/[\s\-\+]/g, '');
    if (num.startsWith('0')) num = '94' + num.substring(1);
    if (!num.startsWith('94')) num = '94' + num;
    return num;
}

export async function sendSMS(to: string, message: string): Promise<boolean> {
    const apiToken = process.env.SEND_LK_API_TOKEN;
    const senderId = process.env.SEND_LK_SENDER_ID;

    if (!apiToken || !senderId) {
        console.error('[sendSMS] Missing SEND_LK_API_TOKEN or SEND_LK_SENDER_ID');
        return false;
    }

    const recipient = formatPhone(to);

    try {
        const res = await fetch(SEND_LK_API_URL, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${apiToken}`,
                Accept: 'application/json',
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({ recipient, sender_id: senderId, message }),
        });

        const data = await res.json();
        if (data.status === 'success') {
            console.log(`[sendSMS] ✅ Sent to ${recipient}`);
            return true;
        }

        console.error('[sendSMS] ❌ Provider error:', data.message || data);
        return false;
    } catch (err) {
        console.error('[sendSMS] ❌ Exception:', err);
        return false;
    }
}
