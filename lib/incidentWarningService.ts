import connectDB from './db';
import Fine from '@/models/Fine';

// ── Direct send.lk SMS helper ─────────────────────────────────────────────────
async function sendDirectSMS(phone: string, message: string): Promise<boolean> {
  const apiToken = process.env.SEND_LK_API_TOKEN;
  const senderId = process.env.SEND_LK_SENDER_ID;
  if (!apiToken || !senderId) {
    console.warn('[incidentWarning] Missing SEND_LK_API_TOKEN or SEND_LK_SENDER_ID');
    return false;
  }

  let recipient = phone.replace(/[\s\-]/g, '');
  if (recipient.startsWith('0'))        recipient = '94' + recipient.slice(1);
  else if (!recipient.startsWith('94')) recipient = '94' + recipient;

  try {
    const res = await fetch('https://sms.send.lk/api/v3/sms/send', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ recipient, sender_id: senderId, message }),
    });
    const data = await res.json().catch(() => ({}));
    const success = data?.status === 'success';
    if (success) console.log('[incidentWarning] Warning SMS sent to', recipient);
    else         console.warn('[incidentWarning] SMS failed:', data);
    return success;
  } catch (e: any) {
    console.warn('[incidentWarning] SMS error:', e.message);
    return false;
  }
}

/**
 * After recording a fine, checks if this NIC has accumulated 3 or more
 * fines in TOTAL (all time). If so, sends a warning SMS to the driver's phone.
 * Only fires exactly on the 3rd fine and every fine after that.
 */
export async function checkAndSendIncidentWarning(
  nic: string,
  phone: string,
  driverName: string,
  violationType: string,
  vehicleNumber: string
): Promise<{ warned: boolean; count: number; message?: string }> {
  try {
    await connectDB();

    // Count ALL fines for this NIC (total, not just this month)
    const totalCount = await Fine.countDocuments({ nic, is_deleted: { $ne: true } });

    if (totalCount >= 3) {
      const dateStr = new Date().toLocaleDateString('en-US', {
        year: 'numeric', month: 'short', day: 'numeric',
      });

      const warningMessage =
        `ATPMS TRAFFIC WARNING\n` +
        `Driver: ${driverName}\n` +
        `NIC: ${nic} | Vehicle: ${vehicleNumber}\n` +
        `Latest Violation: ${violationType}\n` +
        `Date: ${dateStr}\n\n` +
        `WARNING: You now have ${totalCount} traffic fines on record. ` +
        `Accumulating fines may lead to licence suspension, additional penalties, ` +
        `or vehicle impoundment.\n\n` +
        `Visit your nearest traffic police station to settle outstanding fines.\n` +
        `Stay safe on the road.`;

      await sendDirectSMS(phone, warningMessage);

      return { warned: true, count: totalCount, message: warningMessage };
    }

    return { warned: false, count: totalCount };
  } catch (error) {
    console.error('[incidentWarning] Error:', error);
    return { warned: false, count: 0 };
  }
}
