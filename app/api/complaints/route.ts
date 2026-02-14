import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import Complaint from '@/models/Complaint';
import Fine from '@/models/Fine';
import User from '@/models/User';
import AuditLog from '@/models/AuditLog';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

// GET /api/complaints — list complaints with filtering and pagination
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json(
        { success: false, message: 'Invalid token' },
        { status: 401 }
      );
    }

    // Parse query parameters
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get('page') || '1');
    const limit = parseInt(searchParams.get('limit') || '20');
    const status = searchParams.get('status') || '';
    const priority = searchParams.get('priority') || '';
    const complaint_type = searchParams.get('complaint_type') || '';
    const against_officer_id = searchParams.get('against_officer_id') || '';
    const complainant_id = searchParams.get('complainant_id') || '';
    const sort_by = searchParams.get('sort_by') || 'submitted_at';
    const sort_order = searchParams.get('sort_order') || 'desc';

    // Validate pagination
    const validPage = Math.max(1, page);
    const validLimit = Math.min(Math.max(1, limit), 100);
    const skip = (validPage - 1) * validLimit;

    // Build query
    const query: any = {};

    // RBAC filtering
    if (decoded.role === 'citizen') {
      // Citizens see only their own complaints
      query.complainant_id = new mongoose.Types.ObjectId(decoded.userId);
    } else if (decoded.role === 'police') {
      // Police see complaints against them
      query.against_officer_id = new mongoose.Types.ObjectId(decoded.userId);
    }
    // Admin and judge see all complaints (no filtering)

    // Apply status filter
    if (status && status.trim()) {
      query.status = status;
    }

    // Apply priority filter
    if (priority && priority.trim()) {
      query.priority = priority;
    }

    // Apply complaint type filter
    if (complaint_type && complaint_type.trim()) {
      query.complaint_type = complaint_type;
    }

    // Filter by officer (admin/judge only)
    if (against_officer_id && (decoded.role === 'admin' || decoded.role === 'judge')) {
      query.against_officer_id = new mongoose.Types.ObjectId(against_officer_id);
    }

    // Filter by complainant (admin/judge only)
    if (complainant_id && (decoded.role === 'admin' || decoded.role === 'judge')) {
      query.complainant_id = new mongoose.Types.ObjectId(complainant_id);
    }

    // Fetch complaints with pagination
    const complaints = await Complaint.find(query)
      .populate('complainant_id', 'name email nic phone')
      .populate('against_officer_id', 'name officerId department')
      .populate('fine_id', 'fine_amount violation_name violation_code')
      .sort({ [sort_by]: sort_order === 'asc' ? 1 : -1 })
      .skip(skip)
      .limit(validLimit)
      .lean();

    // Compute additional fields
    const complaintWithComputedFields = complaints.map((complaint: any) => {
      const submittedDate = new Date(complaint.submitted_at);
      const now = new Date();
      const daysAgo = Math.floor((now.getTime() - submittedDate.getTime()) / (1000 * 60 * 60 * 24));
      const isOverdue = complaint.status === 'under_review' && daysAgo > 30;

      return {
        ...complaint,
        days_since_submitted: daysAgo,
        is_overdue: isOverdue,
      };
    });

    // Get total count for pagination
    const total = await Complaint.countDocuments(query);
    const totalPages = Math.ceil(total / validLimit);

    // Log access
    await new AuditLog({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      action: 'read',
      resource_type: 'complaint',
      resource_id: null,
      description: `Complaints list accessed with filters: status=${status}, priority=${priority}, type=${complaint_type}`,
    }).save();

    return NextResponse.json(
      {
        success: true,
        data: complaintWithComputedFields,
        pagination: {
          page: validPage,
          limit: validLimit,
          total,
          totalPages,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/complaints error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to fetch complaints',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// POST /api/complaints — file new complaint
export async function POST(request: NextRequest) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json(
        { success: false, message: 'Invalid token' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const {
      against_officer_id,
      fine_id,
      vault_id,
      complaint_type,
      subject,
      description,
      priority,
      supporting_evidence,
    } = body;

    // Validation: required fields
    if (!complaint_type || !subject || !description) {
      return NextResponse.json(
        { success: false, message: 'complaint_type, subject, and description are required' },
        { status: 400 }
      );
    }

    // Validate complaint type enum
    const validTypes = ['misconduct', 'wrongful_fine', 'evidence_tampering', 'procedural_violation', 'corruption', 'other'];
    if (!validTypes.includes(complaint_type)) {
      return NextResponse.json(
        { success: false, message: `Invalid complaint_type. Must be one of: ${validTypes.join(', ')}` },
        { status: 400 }
      );
    }

    // Validate description length
    if (description.length < 50) {
      return NextResponse.json(
        { success: false, message: 'Description must be at least 50 characters' },
        { status: 400 }
      );
    }

    // Validation: cannot file against self
    if (against_officer_id) {
      const officerId = new mongoose.Types.ObjectId(against_officer_id);
      if (officerId.toString() === decoded.userId) {
        return NextResponse.json(
          { success: false, message: 'You cannot file a complaint against yourself' },
          { status: 400 }
        );
      }
    }

    // Validation: fine must exist if fine_id provided
    if (fine_id) {
      const fine = await Fine.findById(fine_id);
      if (!fine) {
        return NextResponse.json(
          { success: false, message: 'Fine not found' },
          { status: 404 }
        );
      }
    }

    // Validation: officer must exist if against_officer_id provided
    if (against_officer_id) {
      const officer = await User.findById(against_officer_id);
      if (!officer || officer.role !== 'police') {
        return NextResponse.json(
          { success: false, message: 'Officer not found or invalid' },
          { status: 404 }
        );
      }
    }

    // Validation: cannot file duplicate within 7 days
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const duplicateCount = await Complaint.countDocuments({
      complainant_id: new mongoose.Types.ObjectId(decoded.userId),
      against_officer_id: against_officer_id ? new mongoose.Types.ObjectId(against_officer_id) : null,
      complaint_type,
      submitted_at: { $gte: sevenDaysAgo },
    });

    if (duplicateCount > 0) {
      return NextResponse.json(
        { success: false, message: 'You already filed a similar complaint within the last 7 days' },
        { status: 400 }
      );
    }

    // Create complaint
    const complaint = new Complaint({
      complainant_id: new mongoose.Types.ObjectId(decoded.userId),
      against_officer_id: against_officer_id ? new mongoose.Types.ObjectId(against_officer_id) : null,
      fine_id: fine_id ? new mongoose.Types.ObjectId(fine_id) : null,
      vault_id: vault_id ? new mongoose.Types.ObjectId(vault_id) : null,
      complaint_type,
      subject,
      description,
      priority: priority || 'medium',
      supporting_evidence: supporting_evidence || [],
      status: 'submitted',
      submitted_at: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    // Auto-assign to first admin
    const firstAdmin = await User.findOne({ role: 'admin' });
    if (firstAdmin) {
      (complaint as any).assigned_to = firstAdmin._id;
    }

    await complaint.save();

    // Create 2 AuditLog entries
    await new AuditLog({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      action: 'create',
      resource_type: 'complaint',
      resource_id: new mongoose.Types.ObjectId(complaint._id),
      description: `Complaint filed: ${complaint_type} - ${subject}`,
    }).save();

    if (firstAdmin) {
      await new AuditLog({
        user_id: new mongoose.Types.ObjectId(decoded.userId),
        action: 'create',
        resource_type: 'complaint_assignment',
        resource_id: new mongoose.Types.ObjectId(complaint._id),
        description: `Complaint assigned to admin: ${firstAdmin.name}`,
      }).save();
    }

    // Populate full response
    const populatedComplaint = await Complaint.findById(complaint._id)
      .populate('complainant_id', 'name email nic phone')
      .populate('against_officer_id', 'name officerId department')
      .populate('fine_id', 'fine_amount violation_name violation_code');

    return NextResponse.json(
      {
        success: true,
        data: populatedComplaint,
        message: 'Complaint filed successfully',
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('POST /api/complaints error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to file complaint',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// PATCH /api/complaints/:id — update complaint status
export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json(
        { success: false, message: 'Invalid token' },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { status, priority, resolution, assigned_to } = body;

    // Find complaint
    const complaint = await Complaint.findById(params.id);
    if (!complaint) {
      return NextResponse.json(
        { success: false, message: 'Complaint not found' },
        { status: 404 }
      );
    }

    // RBAC: only admin, assigned staff, or investigating officer can update
    const canUpdate =
      decoded.role === 'admin' ||
      complaint.assigned_to?.toString() === decoded.userId ||
      complaint.against_officer_id?.toString() === decoded.userId;

    if (!canUpdate) {
      return NextResponse.json(
        { success: false, message: 'Permission denied' },
        { status: 403 }
      );
    }

    // Validate status transitions
    const validStatuses = ['submitted', 'under_review', 'investigating', 'resolved', 'dismissed', 'escalated'];
    if (status && !validStatuses.includes(status)) {
      return NextResponse.json(
        { success: false, message: `Invalid status. Must be one of: ${validStatuses.join(', ')}` },
        { status: 400 }
      );
    }

    // Validate resolution required for resolved/dismissed
    if ((status === 'resolved' || status === 'dismissed') && !resolution) {
      return NextResponse.json(
        { success: false, message: 'resolution is required for resolved/dismissed status' },
        { status: 400 }
      );
    }

    // Update complaint
    if (status) complaint.status = status;
    if (priority) complaint.priority = priority;
    if (resolution) complaint.resolution = resolution;
    if (assigned_to) complaint.assigned_to = new mongoose.Types.ObjectId(assigned_to);

    if (status === 'resolved' || status === 'dismissed') {
      complaint.resolved_at = new Date();
    }

    await complaint.save();

    // Create AuditLog entry
    await new AuditLog({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      action: 'update',
      resource_type: 'complaint',
      resource_id: new mongoose.Types.ObjectId(complaint._id),
      description: `Complaint status updated to: ${status}. Details: ${resolution || 'N/A'}`,
    }).save();

    // Populate and return
    const updated = await Complaint.findById(complaint._id)
      .populate('complainant_id', 'name email nic phone')
      .populate('against_officer_id', 'name officerId department')
      .populate('fine_id', 'fine_amount violation_name violation_code');

    return NextResponse.json(
      {
        success: true,
        data: updated,
        message: 'Complaint updated successfully',
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('PATCH /api/complaints/:id error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to update complaint',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}

// DELETE /api/complaints/:id — delete complaint (admin only, submitted status only)
export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    await connectDB();

    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json(
        { success: false, message: 'Unauthorized' },
        { status: 401 }
      );
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json(
        { success: false, message: 'Permission denied. Only admins can delete complaints' },
        { status: 403 }
      );
    }

    // Find complaint
    const complaint = await Complaint.findById(params.id);
    if (!complaint) {
      return NextResponse.json(
        { success: false, message: 'Complaint not found' },
        { status: 404 }
      );
    }

    // Can only delete if status = submitted
    if (complaint.status !== 'submitted') {
      return NextResponse.json(
        { success: false, message: 'Can only delete complaints with status=submitted' },
        { status: 400 }
      );
    }

    // Delete complaint
    await Complaint.findByIdAndDelete(params.id);

    // Create AuditLog entry
    await new AuditLog({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      action: 'delete',
      resource_type: 'complaint',
      resource_id: new mongoose.Types.ObjectId(params.id),
      description: `Complaint deleted: ${complaint.complaint_type} - ${complaint.subject}`,
    }).save();

    return NextResponse.json(
      {
        success: true,
        message: 'Complaint deleted successfully',
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('DELETE /api/complaints/:id error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to delete complaint',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
