import { NextRequest, NextResponse } from 'next/server';
import { ApiResponse } from '@/types';
import { generateConciseSMSSummary, generateDetailedSMSSummary, FineSummaryData } from '@/lib/fineSummary';

/**
 * Advanced SMS endpoint for sending fine summaries
 * Supports different summary types and batch sending
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    console.log('=== FINE SUMMARY SMS REQUEST STARTED ===');

    const {
      to,
      fineData,
      summaryType = 'concise', // 'brief', 'concise', 'detailed'
      includeCoordinates = true,
    } = body;

    // Validate required fields
    if (!to || !fineData) {
      return NextResponse.json<ApiResponse>({
        success: false,
        message: 'Missing required fields: to, fineData',
      }, { status: 400 });
    }

    // Validate fineData structure
    const requiredFields = ['driverName', 'vehicleNumber', 'violations', 'totalAmount', 'location'];
    const missingFields = requiredFields.filter(field => !(field in fineData));

    if (missingFields.length > 0) {
      return NextResponse.json<ApiResponse>({
        success: false,
        message: `Missing fine data fields: ${missingFields.join(', ')}`,
      }, { status: 400 });
    }

    // Prepare summary data
    const summaryData: FineSummaryData = {
      driverName: fineData.driverName,
      nicNumber: fineData.nicNumber || '',
      vehicleNumber: fineData.vehicleNumber,
      vehicleType: fineData.vehicleType || 'Unknown',
      violations: fineData.violations,
      totalAmount: fineData.totalAmount,
      totalPoints: fineData.totalPoints || 0,
      location: fineData.location,
      latitude: includeCoordinates ? fineData.latitude : undefined,
      longitude: includeCoordinates ? fineData.longitude : undefined,
      fineId: fineData.fineId,
      issueDate: fineData.issueDate ? new Date(fineData.issueDate) : new Date(),
    };

    // Generate message based on type
    let message: string;
    switch (summaryType) {
      case 'brief':
        message = generateBriefSummaryMessage(summaryData);
        break;
      case 'detailed':
        message = generateDetailedSMSSummary(summaryData);
        break;
      case 'concise':
      default:
        message = generateConciseSMSSummary(summaryData);
    }

    console.log('Summary type:', summaryType);
    console.log('Message length:', message.length);
    console.log('Recipient:', to);

    // Send SMS using existing SMS API
    const smsResponse = await fetch(request.nextUrl.origin + '/api/send-sms', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        to,
        message,
      }),
    });

    if (!smsResponse.ok) {
      const smsError = await smsResponse.json();
      console.error('SMS API error:', smsError);
      return NextResponse.json<ApiResponse>({
        success: false,
        message: 'Failed to send SMS',
        data: smsError,
      }, { status: smsResponse.status });
    }

    const smsResult = await smsResponse.json();
    console.log('✅ Fine summary SMS sent successfully');

    return NextResponse.json<ApiResponse>({
      success: true,
      message: 'Fine summary sent successfully',
      data: {
        messageLength: message.length,
        recipientPhone: to,
        summaryType,
        smsResponse: smsResult.data,
      },
    });

  } catch (error) {
    console.error('❌ Exception in /api/send-fine-summary:', error);
    return NextResponse.json<ApiResponse>({
      success: false,
      message: error instanceof Error ? error.message : 'Internal Server Error',
    }, { status: 500 });
  } finally {
    console.log('=== FINE SUMMARY SMS REQUEST ENDED ===\n');
  }
}

/**
 * Generates a brief one-line SMS summary
 */
function generateBriefSummaryMessage(data: FineSummaryData): string {
  const violations = data.violations.map(v => v.name).slice(0, 2).join(', ');
  const moreCount = data.violations.length > 2 ? ` +${data.violations.length - 2} more` : '';
  
  return `ATPMS: Fine issued to ${data.driverName} for ${violations}${moreCount}. Total: Rs.${data.totalAmount.toLocaleString()}. Report within 7 days. Call 119.`;
}

/**
 * GET endpoint to retrieve available summary types
 */
export async function GET(request: NextRequest) {
  return NextResponse.json({
    success: true,
    data: {
      availableSummaryTypes: [
        {
          type: 'brief',
          description: 'One-line summary, optimal for single SMS',
          maxLength: 160,
        },
        {
          type: 'concise',
          description: 'Multi-line summary with key details',
          maxLength: 320,
        },
        {
          type: 'detailed',
          description: 'Comprehensive summary with full details',
          maxLength: 1600,
        },
      ],
      examples: {
        brief: 'ATPMS: Fine issued to John Doe for Speeding. Total: Rs.5,000. Report within 7 days.',
        concise: `TRAFFIC FINE ISSUED
Vehicle: ABC-1234
Violations: Speeding
Total Fine: Rs.5,000
Location: Main Road

Report within 7 days. Call 119.`,
        detailed: 'See detailed format in fineSummary.ts generateDetailedSMSSummary()',
      },
    },
  });
}
