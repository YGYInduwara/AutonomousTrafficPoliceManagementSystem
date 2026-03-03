import connectDB from './db';
import Fine, { IFine } from '@/models/Fine';
import mongoose from 'mongoose';

/**
 * Checks if the same incident has been recorded 3 times within the same month
 * and sends a warning SMS to the driver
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

    // Get current date
    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    // Define date range for current month
    const monthStart = new Date(currentYear, currentMonth, 1);
    const monthEnd = new Date(currentYear, currentMonth + 1, 0, 23, 59, 59, 999);

    // Query for fines with the same NIC in the current month
    const incidentCount = await Fine.countDocuments({
      nic: nic,
      recorded_at: {
        $gte: monthStart,
        $lte: monthEnd,
      },
    });

    // Check if this is the 3rd or more incidents
    if (incidentCount >= 3) {
      // Send warning SMS
      const warningMessage = await sendIncidentWarningMessage(
        phone,
        nic,
        driverName,
        violationType,
        vehicleNumber
      );

      return {
        warned: true,
        count: incidentCount,
        message: warningMessage,
      };
    }

    return {
      warned: false,
      count: incidentCount,
    };
  } catch (error) {
    console.error('Error checking incident warning:', error);
    throw error;
  }
}

/**
 * Sends a warning SMS to the driver about repeated incidents
 */
async function sendIncidentWarningMessage(
  phone: string,
  nic: string,
  driverName: string,
  violationType: string,
  vehicleNumber: string
): Promise<string> {
  try {
    const now = new Date();
    const formattedDate = now.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });

    // Construct warning message
    const warningMessage = `⚠️ TRAFFIC WARNING NOTICE

Driver: ${driverName}
NIC: ${nic}
Vehicle: ${vehicleNumber}
Violation Type: ${violationType}
Date: ${formattedDate}

⚠️ IMPORTANT: You have received 3 traffic fines this month. Multiple violations may result in:
- License suspension
- Additional penalties
- Vehicle impoundment

Please exercise caution and follow traffic rules to avoid further action.

For appeals: Visit your nearest traffic police station with your license and fine receipts.

Stay safe on the road!`;

    // Log the warning message (SMS sending would happen here in production)
    // For now, we're just logging it as SMS service may not be configured
    console.log('Incident warning message prepared:', {
      to: phone,
      driver: driverName,
      nic,
      message: warningMessage,
    });

    // Try to send SMS via API if endpoint exists
    try {
      const protocol = process.env.NODE_ENV === 'production' ? 'https' : 'http';
      const host = process.env.NEXT_PUBLIC_BASE_URL || 'localhost:3000';
      const url = `${protocol}://${host}/api/send-sms`;

      const smsResponse = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          to: phone,
          message: warningMessage,
        }),
      });

      if (!smsResponse.ok) {
        const error = await smsResponse.json();
        console.warn('Failed to send warning SMS:', error);
        // Don't throw - warning has been logged, continue processing
      } else {
        const result = await smsResponse.json();
        console.log('Warning SMS sent successfully:', result);
      }
    } catch (smsError) {
      // SMS sending failed, but don't block the fine processing
      console.warn('SMS sending attempt failed (non-blocking):', smsError);
    }

    return warningMessage;
  } catch (error) {
    console.error('Error sending incident warning message:', error);
    throw error;
  }
}

/**
 * Get incident count for a driver in the current month
 */
export async function getIncidentCountForMonth(
  nic: string,
  date?: Date
): Promise<number> {
  try {
    await connectDB();

    const targetDate = date || new Date();
    const year = targetDate.getFullYear();
    const month = targetDate.getMonth();

    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month + 1, 0, 23, 59, 59, 999);

    const count = await Fine.countDocuments({
      nic: nic,
      recorded_at: {
        $gte: monthStart,
        $lte: monthEnd,
      },
    });

    return count;
  } catch (error) {
    console.error('Error getting incident count:', error);
    throw error;
  }
}

/**
 * Get all incidents for a driver in the current month
 */
export async function getIncidentsForMonth(
  nic: string,
  date?: Date
): Promise<IFine[]> {
  try {
    await connectDB();

    const targetDate = date || new Date();
    const year = targetDate.getFullYear();
    const month = targetDate.getMonth();

    const monthStart = new Date(year, month, 1);
    const monthEnd = new Date(year, month + 1, 0, 23, 59, 59, 999);

    const incidents = await Fine.find({
      nic: nic,
      recorded_at: {
        $gte: monthStart,
        $lte: monthEnd,
      },
    })
      .sort({ recorded_at: -1 })
      .lean();

    return incidents as any as IFine[];
  } catch (error) {
    console.error('Error getting incidents for month:', error);
    throw error;
  }
}
