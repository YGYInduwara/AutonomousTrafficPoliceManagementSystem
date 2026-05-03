import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import EmergencyAlert from '@/models/EmergencyAlert';
import Notification from '@/models/Notification';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

type Params = Promise<{ id: string }>;

// GET /api/safety/emergency/[id] — get a single alert's status
export async function GET(request: NextRequest, { params }: { params: Params }) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded) return NextResponse.json({ success: false, message: 'Invalid token' }, { status: 401 });

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, message: 'Invalid alert ID' }, { status: 400 });
    }

    const alert = await EmergencyAlert.findById(id).lean();
    if (!alert) return NextResponse.json({ success: false, message: 'Alert not found' }, { status: 404 });

    // Citizens can only view their own alerts
    if (decoded.role === 'user' && (alert as any).citizen_id.toString() !== decoded.userId) {
      return NextResponse.json({ success: false, message: 'Permission denied' }, { status: 403 });
    }

    // Officers can only view alerts assigned to them
    if (decoded.role === 'police' && (alert as any).assigned_officer_id?.toString() !== decoded.userId) {
      return NextResponse.json({ success: false, message: 'Permission denied' }, { status: 403 });
    }

    return NextResponse.json({ success: true, data: alert });
  } catch (error) {
    console.error('GET /api/safety/emergency/[id] error:', error);
    return NextResponse.json({ success: false, message: 'Failed to fetch alert' }, { status: 500 });
  }
}

// PATCH /api/safety/emergency/[id]
// Police/admin can update status to dispatched / resolved / cancelled.
// Citizen can cancel their own pending alert.
export async function PATCH(request: NextRequest, { params }: { params: Params }) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) return NextResponse.json({ success: false, message: 'Unauthorized' }, { status: 401 });

    const decoded = verifyToken(token);
    if (!decoded) return NextResponse.json({ success: false, message: 'Invalid token' }, { status: 401 });

    const { id } = await params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json({ success: false, message: 'Invalid alert ID' }, { status: 400 });
    }

    const alert = await EmergencyAlert.findById(id);
    if (!alert) return NextResponse.json({ success: false, message: 'Alert not found' }, { status: 404 });

    const body = await request.json();
    const { status, resolution_notes, action } = body;

    // Officer claims the alert — "I'm Attending"
    if (action === 'attend') {
      if (decoded.role !== 'police') {
        return NextResponse.json({ success: false, message: 'Only police officers can attend alerts' }, { status: 403 });
      }
      if (!['dispatched', 'pending'].includes(alert.status)) {
        return NextResponse.json({ success: false, message: 'Alert is not active' }, { status: 400 });
      }
      if (alert.attending_officer_id) {
        return NextResponse.json({ success: false, message: 'Another officer is already attending this alert' }, { status: 409 });
      }
      const officer = await (await import('@/models/User')).default.findById(decoded.userId).select('name').lean() as any;
      alert.attending_officer_id = new mongoose.Types.ObjectId(decoded.userId);
      alert.attending_officer_name = officer?.name || 'Officer';
      alert.status = 'attending' as any;
      await alert.save();

      // Notify other officers at the station that this alert is being attended
      const UserModel = (await import('@/models/User')).default;
      const otherOfficers = await UserModel.find({
        role: 'police',
        branch: alert.assigned_station_name,
        _id: { $ne: new mongoose.Types.ObjectId(decoded.userId) },
      }).select('_id').lean() as any[];
      if (otherOfficers.length > 0) {
        await Notification.insertMany(
          otherOfficers.map(o => ({
            user_id: o._id,
            type: 'sos_received',
            title: 'SOS Alert — Officer Attending',
            body: `Officer ${alert.attending_officer_name} is now attending the emergency SOS from ${alert.citizen_name}.`,
            emergency_alert_id: alert._id as mongoose.Types.ObjectId,
          }))
        );
      }
      return NextResponse.json({ success: true, message: `You are now attending this alert`, data: alert });
    }

    // Citizens may only cancel their own pending alert
    if (decoded.role === 'user') {
      if (alert.citizen_id.toString() !== decoded.userId) {
        return NextResponse.json({ success: false, message: 'Permission denied' }, { status: 403 });
      }
      if (status !== 'cancelled') {
        return NextResponse.json({ success: false, message: 'Citizens can only cancel their own alerts' }, { status: 400 });
      }
      if (!['pending', 'dispatched'].includes(alert.status)) {
        return NextResponse.json({ success: false, message: 'Alert is already resolved or cancelled' }, { status: 400 });
      }
      alert.status = 'cancelled';
    } else if (['police', 'admin'].includes(decoded.role)) {
      const validTransitions: Record<string, string[]> = {
        pending:    ['dispatched', 'cancelled'],
        dispatched: ['attending', 'resolved', 'cancelled'],
        attending:  ['resolved', 'cancelled'],
      };
      if (!validTransitions[alert.status]?.includes(status)) {
        return NextResponse.json(
          { success: false, message: `Cannot transition from "${alert.status}" to "${status}"` },
          { status: 400 }
        );
      }
      alert.status = status;
      if (status === 'resolved') {
        alert.resolved_at = new Date();
        alert.resolution_notes = resolution_notes || undefined;

        // Notify citizen that alert is resolved
        await Notification.create({
          user_id: alert.citizen_id,
          type: 'emergency_dispatched',
          title: 'Emergency Alert Resolved',
          body: `Your emergency alert has been marked as resolved by ${decoded.role === 'police' ? 'an officer' : 'admin'}.${resolution_notes ? ' Note: ' + resolution_notes : ''}`,
          emergency_alert_id: alert._id as mongoose.Types.ObjectId,
        });
      }
    } else {
      return NextResponse.json({ success: false, message: 'Permission denied' }, { status: 403 });
    }

    await alert.save();

    return NextResponse.json({ success: true, message: `Alert status updated to "${alert.status}"`, data: alert });
  } catch (error) {
    console.error('PATCH /api/safety/emergency/[id] error:', error);
    return NextResponse.json({ success: false, message: 'Failed to update alert' }, { status: 500 });
  }
}
