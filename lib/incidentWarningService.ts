import connectDB from './db';
import Fine from '@/models/Fine';

// ── Direct send.lk SMS helper ─────────────────────────────────────────────────
async function sendDirectSMS(phone: string, message: string): Promise<boolean> {
  const apiToken = process.env.SEND_LK_API_TOKEN;
  const senderId = process.env.SEND_LK_SENDER_ID;
  if (!apiToken || !senderId) {
    console.warn('[SMS] Missing SEND_LK_API_TOKEN or SEND_LK_SENDER_ID');
    return false;
  }

  // Normalise to international format: 94XXXXXXXXX
  let recipient = phone.replace(/[\s\-()+]/g, '');
  if (recipient.startsWith('0'))         recipient = '94' + recipient.slice(1);
  else if (!recipient.startsWith('94'))  recipient = '94' + recipient;

  try {
    const res = await fetch('https://sms.send.lk/api/v3/sms/send', {
      method: 'POST',
      headers: {
        Authorization:  `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
        Accept:         'application/json',
      },
      body: JSON.stringify({ recipient, sender_id: senderId, message }),
    });

    const data = await res.json().catch(() => ({}));

    // send.lk returns { status: 1 } on success (numeric, not the string "success")
    const success = data?.status === 1 || data?.status === 'success' || data?.success === true;
    if (success) console.log('[SMS] Sent to', recipient);
    else         console.warn('[SMS] Failed:', JSON.stringify(data));
    return success;
  } catch (e: any) {
    console.warn('[SMS] Network error:', e.message);
    return false;
  }
}

// ── Types ──────────────────────────────────────────────────────────────────────
export interface SMSResult {
  notificationSent: boolean;
  warningSent:      boolean;
  totalFines:       number;
}

/**
 * Called after every fine is saved.
 *
 * Always sends a fine-issued notification SMS to the driver.
 * Additionally sends a warning SMS when the driver's total fine count exceeds 3 (i.e. 4th fine onward).
 */
export async function checkAndSendIncidentWarning(
  nic:           string,
  phone:         string,
  driverName:    string,
  violationType: string,
  vehicleNumber: string,
  fineId:        string,
  fineAmount:    number,
): Promise<SMSResult> {
  const result: SMSResult = { notificationSent: false, warningSent: false, totalFines: 0 };

  try {
    await connectDB();

    const totalFines = await Fine.countDocuments({ nic, is_deleted: { $ne: true } });
    result.totalFines = totalFines;

    const dateStr = new Date().toLocaleDateString('en-US', {
      year: 'numeric', month: 'short', day: 'numeric',
    });

    // ── 1. Fine-issued notification (every fine) ─────────────────────────────
    const notificationMsg =
      `ATPMS TRAFFIC FINE NOTICE\n` +
      `A traffic fine has been issued against you.\n\n` +
      `Driver : ${driverName}\n` +
      `NIC    : ${nic}\n` +
      `Vehicle: ${vehicleNumber}\n` +
      `Offence: ${violationType}\n` +
      `Amount : LKR ${fineAmount.toLocaleString()}\n` +
      `Date   : ${dateStr}\n` +
      `Fine ID: ${fineId}\n\n` +
      `Please pay within 14 days to avoid additional penalties.\n` +
      `Visit your nearest traffic police station or the ATPMS Citizen Portal.\n` +
      `Stay safe on the road.`;

    result.notificationSent = await sendDirectSMS(phone, notificationMsg);

    // ── 2. Repeat-offender warning (more than 3 fines total) ─────────────────
    if (totalFines > 3) {
      const warningMsg =
        `ATPMS TRAFFIC WARNING\n` +
        `Driver : ${driverName}\n` +
        `NIC    : ${nic} | Vehicle: ${vehicleNumber}\n` +
        `Latest : ${violationType} on ${dateStr}\n\n` +
        `WARNING: You now have ${totalFines} traffic fines on record.\n` +
        `Accumulating fines may lead to licence suspension, additional penalties, ` +
        `or vehicle impoundment.\n\n` +
        `Settle all outstanding fines at the nearest traffic police station immediately.`;

      result.warningSent = await sendDirectSMS(phone, warningMsg);
    }
  } catch (error) {
    console.error('[SMS] checkAndSendIncidentWarning error:', error);
  }

  return result;
}
