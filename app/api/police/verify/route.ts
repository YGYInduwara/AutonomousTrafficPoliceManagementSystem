import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/mongodb';
import Fine from '@/models/Fine';
import { verifyToken } from '@/lib/auth';

interface ViolationData {
  _id: string;
  violation_name: string;
  violation_code: string;
  fine_amount: number;
  status: string;
  recorded_at: string;
}

interface VerifyResponseData {
  nic: string;
  driver_name: string;
  phone: string;
  totalFines: number;
  finesIssued: number;
  finesPaid: number;
  finesUnpaid: number;
  totalAmount: number;
  penaltyPoints: number;
  status: 'good' | 'moderate' | 'risky' | 'suspended';
  violations: ViolationData[];
}

interface VerifyResponse {
  success: boolean;
  data?: VerifyResponseData;
  error?: string;
  message?: string;
}

/**
 * Penalty point calculation rules based on traffic violation severity
 * Aligns with Sri Lankan traffic law severity levels
 */
const PENALTY_POINTS_MAP: Record<string, number> = {
  // Critical violations (high penalty) - Risk suspension
  'drunk driving': 12,
  'driving without license': 12,
  'driving under influence': 12,
  'reckless driving': 6,
  'accident': 8,
  'hit and run': 10,
  'unregistered vehicle': 6,
  'dangerous': 8,

  // Major violations (moderate penalty)
  'traffic signal': 5,
  'red light': 5,
  'speeding': 4,
  'expired license': 4,
  'improper turn': 3,
  'lane violation': 3,

  // Minor violations (low penalty)
  'no seatbelt': 3,
  'seatbelt': 3,
  'mobile phone': 3,
  'phone': 3,
  'insurance expired': 3,
  'insurance': 3,
  'illegal parking': 2,
  'parking': 2,
  'headlight': 2,
  'taillight': 2,
  'no helmet': 3,
  'helmet': 3,
};

/**
 * Calculate penalty points based on violation code/name
 * Uses fuzzy matching for robustness
 */
function calculatePenaltyPoints(violations: any[]): number {
  return violations.reduce((total, violation) => {
    const violationName = (violation.violation_name || '').toLowerCase().trim();
    const violationCode = (violation.violation_code || '').toLowerCase().trim();

    // Check for matching penalty rules with multiple strategies
    for (const [key, points] of Object.entries(PENALTY_POINTS_MAP)) {
      if (violationName.includes(key) || violationCode.includes(key)) {
        return total + points;
      }
    }

    // Default: 2 points for unmapped violations
    return total + 2;
  }, 0);
}

/**
 * Determine driver status based on violations and payment history
 * Status criteria based on penalty points and unpaid fine count
 */
function determineStatus(
  totalFines: number,
  finesPaid: number,
  penaltyPoints: number
): 'good' | 'moderate' | 'risky' | 'suspended' {
  const unpaidFines = totalFines - finesPaid;

  // SUSPENDED: License should be suspended
  // - At maximum penalty points (12)
  // - 5 or more unpaid fines
  if (penaltyPoints >= 12 || unpaidFines >= 5) {
    return 'suspended';
  }

  // RISKY: Elevated risk, monitor closely
  // - 8+ penalty points
  // - 3+ unpaid fines
  if (penaltyPoints >= 8 || unpaidFines >= 3) {
    return 'risky';
  }

  // MODERATE: Some compliance issues
  // - 4+ penalty points
  // - 1+ unpaid fines
  if (penaltyPoints >= 4 || unpaidFines >= 1) {
    return 'moderate';
  }

  // GOOD: Clean driving record
  return 'good';
}

/**
 * POST /api/police/verify
 * Verify a driver's license and retrieve their violation history
 * 
 * Request body:
 * - searchType: 'nic' | 'license' - Type of search
 * - searchQuery: string - The NIC or license number to search
 * 
 * Returns:
 * - VerifyResponseData with driver info, fines, and status
 */
export async function POST(request: NextRequest): Promise<NextResponse<VerifyResponse>> {
  try {
    // Verify authentication
    const token = request.headers.get('authorization')?.replace('Bearer ', '');
    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Authentication required' },
        { status: 401 }
      );
    }

    // Verify token validity
    const decoded = verifyToken(token);
    if (!decoded) {
      return NextResponse.json(
        { success: false, error: 'Invalid authentication token' },
        { status: 401 }
      );
    }

    // Only police officers and admins can verify licenses
    if (decoded.role !== 'police' && decoded.role !== 'admin') {
      return NextResponse.json(
        { success: false, error: 'Permission denied. Only authorized personnel can verify licenses' },
        { status: 403 }
      );
    }

    await connectDB();

    const body = await request.json();
    const { searchType, searchQuery } = body;

    // Validate input parameters
    if (!searchQuery || !searchType) {
      return NextResponse.json(
        { success: false, error: 'Search query and type are required' },
        { status: 400 }
      );
    }

    // Validate input
    const cleanQuery = searchQuery.trim();
    if (cleanQuery.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Invalid search query' },
        { status: 400 }
      );
    }

    if (!['nic', 'license'].includes(searchType)) {
      return NextResponse.json(
        { success: false, error: 'Invalid search type. Must be "nic" or "license"' },
        { status: 400 }
      );
    }

    // Build search query based on search type
    // NIC format: 12 digits (YYMMDDXXXXX)
    // License format: Letter followed by 7 digits (e.g., B1234567)
    const query: Record<string, any> = {};
    
    // Escape regex special characters
    const escapedQuery = cleanQuery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    
    if (searchType === 'nic') {
      // NIC search - case-insensitive with flexible matching
      query.nic = { $regex: escapedQuery, $options: 'i' };
    } else if (searchType === 'license') {
      // For license search, currently search by NIC (Future: add license field to schema)
      // TODO: Implement license number field in Fine schema
      query.nic = { $regex: escapedQuery, $options: 'i' };
    }
    
    // Add debug logging
    console.log('📍 License Verification Query:', {
      searchType,
      cleanQuery,
      mongoQuery: query,
    });

    // Find all fines for this person, sorted by most recent
    const fines = await Fine.find(query)
      .sort({ recorded_at: -1 })
      .lean()
      .maxTimeMS(30000);

    console.log('📋 Query Results:', {
      queryExecuted: query,
      finesFound: fines.length,
      fines: fines.map(f => ({ nic: f.nic, name: f.driver_name, violations: f.violation_name }))
    });

    if (!fines || fines.length === 0) {
      console.warn('⚠️ No fines found for query:', query);
      return NextResponse.json(
        { success: false, message: `No records found for the provided ${searchType}` },
        { status: 404 }
      );
    }

    // Extract driver info from first record (most recent)
    const firstFine = fines[0];
    const driverName = (firstFine.driver_name || 'Unknown').trim();
    const phone = (firstFine.phone || 'Not provided').trim();
    const nic = firstFine.nic;

    // Calculate statistics
    const finesIssued = fines.length;
    const finesPaid = fines.filter(f => f.status === 'paid').length;
    const finesUnpaid = fines.filter(
      f => f.status !== 'paid' && f.status !== 'cancelled'
    ).length;
    const totalAmount = fines.reduce((sum, f) => sum + (f.fine_amount || 0), 0);

    // Calculate penalty points (cap at 12)
    const penaltyPoints = Math.min(calculatePenaltyPoints(fines), MAX_PENALTY_POINTS);

    // Determine driver status based on calculated metrics
    const status = determineStatus(finesIssued, finesPaid, penaltyPoints);

    // Format violations data for response
    const violations: ViolationData[] = fines.map(fine => ({
      _id: fine._id?.toString() || '',
      violation_name: fine.violation_name || 'Unknown Violation',
      violation_code: fine.violation_code || 'N/A',
      fine_amount: fine.fine_amount || 0,
      status: fine.status || 'issued',
      recorded_at: fine.recorded_at 
        ? new Date(fine.recorded_at).toISOString() 
        : new Date().toISOString(),
    }));

    return NextResponse.json(
      {
        success: true,
        data: {
          nic,
          driver_name: driverName,
          phone,
          totalFines: finesIssued,
          finesIssued,
          finesPaid,
          finesUnpaid,
          totalAmount,
          penaltyPoints,
          status,
          violations,
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('License verification error:', error);
    
    // Return appropriate error message
    const errorMessage = error instanceof Error ? error.message : 'Internal server error';
    
    return NextResponse.json(
      { 
        success: false, 
        error: 'Failed to verify license. Please try again.' 
      },
      { status: 500 }
    );
  }
}

// Define maximum penalty points
const MAX_PENALTY_POINTS = 12;
