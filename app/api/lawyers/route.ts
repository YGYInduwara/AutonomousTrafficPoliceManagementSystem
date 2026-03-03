import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import CourtSchedule from '@/models/CourtSchedule';
import AuditLog from '@/models/AuditLog';
import { verifyToken } from '@/lib/auth';
import mongoose from 'mongoose';

// GET /api/lawyers — list lawyers with filtering and pagination
export async function GET(request: NextRequest) {
  try {
    await connectDB();

    // Verify authentication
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
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.min(100, parseInt(searchParams.get('limit') || '20', 10));
    const skip = (page - 1) * limit;

    // Filter parameters
    const specialization = searchParams.get('specialization');
    const minRating = searchParams.get('minRating');
    const maxHourlyRate = searchParams.get('maxHourlyRate');
    const search = searchParams.get('search'); // Search by name or bar council ID
    const sortBy = searchParams.get('sortBy') || 'experience'; // experience, rating
    const sortOrder = searchParams.get('sortOrder') || 'desc';

    // Build query for lawyers only
    const query: any = { role: 'lawyer' };

    // Specialization filter (case-insensitive)
    if (specialization && specialization.trim()) {
      query.specialization = { $regex: specialization.trim(), $options: 'i' };
    }

    // Rating filter
    if (minRating) {
      const rating = parseFloat(minRating);
      if (isNaN(rating) || rating < 0 || rating > 5) {
        return NextResponse.json(
          { success: false, message: 'Invalid minRating. Must be between 0 and 5.' },
          { status: 400 }
        );
      }
      query.rating = { $gte: rating, $lte: 5 };
    }

    // Hourly rate filter
    if (maxHourlyRate) {
      const rate = parseInt(maxHourlyRate);
      if (isNaN(rate) || rate < 0) {
        return NextResponse.json(
          { success: false, message: 'Invalid maxHourlyRate. Must be a positive number.' },
          { status: 400 }
        );
      }
      query.hourlyRate = { $lte: rate };
    }

    // Search by name or bar council ID
    if (search && search.trim()) {
      query.$or = [
        { name: { $regex: search.trim(), $options: 'i' } },
        { barCouncilId: { $regex: search.trim(), $options: 'i' } },
      ];
    }

    // Determine sort field and order
    const sortObj: any = {};
    const sortNum = sortOrder === 'desc' ? -1 : 1;

    if (sortBy === 'rating') {
      sortObj.rating = sortNum;
      sortObj.createdAt = -1; // Secondary sort by experience (newest first)
    } else {
      // Default: sort by experience (createdAt, newest first for recent lawyers, oldest first for experienced)
      sortObj.createdAt = sortOrder === 'desc' ? -1 : 1;
    }

    // Fetch lawyers
    const lawyers = await User.find(query)
      .select('_id name email phone barCouncilId specialization rating hourlyRate createdAt')
      .sort(sortObj)
      .skip(skip)
      .limit(limit)
      .lean();

    // Get total count for pagination
    const total = await User.countDocuments(query);

    // Enhance lawyer data with computed fields (case count)
    const lawyersWithStats = await Promise.all(
      lawyers.map(async (lawyer: any) => {
        const caseCount = await CourtSchedule.countDocuments({
          lawyer_id: new mongoose.Types.ObjectId(lawyer._id),
        });

        const createdDate = new Date(lawyer.createdAt);
        const now = new Date();
        const daysExperience = Math.floor((now.getTime() - createdDate.getTime()) / (1000 * 60 * 60 * 24));

        let experienceLevel = 'New';
        if (daysExperience >= 365) {
          experienceLevel = `${Math.floor(daysExperience / 365)}+ years`;
        } else if (daysExperience >= 30) {
          experienceLevel = `${Math.floor(daysExperience / 30)} months`;
        }

        return {
          _id: lawyer._id,
          name: lawyer.name,
          email: lawyer.email,
          phone: lawyer.phone,
          barCouncilId: lawyer.barCouncilId || 'N/A',
          specialization: lawyer.specialization || 'General',
          rating: lawyer.rating || 0,
          hourlyRate: lawyer.hourlyRate || 0,
          casesHandled: caseCount,
          experienceLevel,
          daysExperience,
        };
      })
    );

    // Log audit access
    await new AuditLog({
      user_id: new mongoose.Types.ObjectId(decoded.userId),
      action: 'read',
      resource_type: 'user',
      resource_id: new mongoose.Types.ObjectId(decoded.userId),
      description: `Lawyer marketplace accessed by ${decoded.role}`,
    }).save();

    return NextResponse.json(
      {
        success: true,
        data: lawyersWithStats,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.ceil(total / limit),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('GET /api/lawyers error:', error);
    return NextResponse.json(
      {
        success: false,
        message: 'Failed to fetch lawyers',
        error: error instanceof Error ? error.message : 'Unknown error',
      },
      { status: 500 }
    );
  }
}
