import { NextResponse } from 'next/server';
import { getAlertModel } from '@/models/Alert';
import { getPoliceContactModel } from '@/models/PoliceContact';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { alertId } = body;

    if (!alertId) {
      return NextResponse.json({
        success: false,
        error: 'alertId is required'
      }, { status: 400 });
    }

    const Alert = await getAlertModel();
    const alert = await Alert.findById(alertId);

    if (!alert) {
      return NextResponse.json({
        success: false,
        error: 'Alert not found'
      }, { status: 404 });
    }

    // Find on-duty police contact for this junction
    const PoliceContact = await getPoliceContactModel();
    const policeContact = await PoliceContact.findOne({
      assignedJunctions: alert.junctionId,
      isOnDuty: true
    });

    if (!policeContact) {
      return NextResponse.json({
        success: false,
        error: 'No on-duty police contact found for this junction'
      }, { status: 404 });
    }

    // Here you would send actual email/SMS
    // For now, just log it
    console.log(`🚨 POLICE NOTIFICATION: ${alert.message}`);
    console.log(`Contact: ${policeContact.name} (${policeContact.phone})`);
    console.log(`Junction: ${alert.junctionId}`);

    // Update alert
    await Alert.findByIdAndUpdate(alertId, {
      notifiedPolice: true,
      policeNotificationTime: new Date(),
      policeResponse: 'Notification sent'
    });

    return NextResponse.json({
      success: true,
      data: {
        alertId,
        notifiedPolice: true,
        policeContact: {
          name: policeContact.name,
          phone: policeContact.phone,
          email: policeContact.email
        }
      }
    });

  } catch (error) {
    console.error('POST notify police error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to notify police',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
