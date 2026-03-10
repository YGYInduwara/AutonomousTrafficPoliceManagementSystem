import { NextResponse } from 'next/server';
import { getAlertModel } from '@/models/Alert';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const severity = searchParams.get('severity');
    const junctionId = searchParams.get('junctionId');
    const limit = parseInt(searchParams.get('limit') || '50');

    console.log('Getting Alert model...');
    const Alert = await getAlertModel();
    console.log('Alert model retrieved successfully');
    
    let query: any = {};

    if (status) query.status = status;
    if (severity) query.severity = severity;
    if (junctionId) query.junctionId = junctionId;

    console.log('Query:', query);
    const alerts = await Alert.find(query)
      .sort({ createdAt: -1 })
      .limit(Math.min(limit, 100));

    console.log('Alerts found:', alerts.length);
    return NextResponse.json({
      success: true,
      data: alerts
    });

  } catch (error) {
    console.error('GET alerts error:', error);
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    const errorStack = error instanceof Error ? error.stack : '';
    console.error('Error stack:', errorStack);
    return NextResponse.json({
      success: false,
      error: 'Failed to fetch alerts',
      message: errorMessage,
      stack: errorStack
    }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { junctionId, type, severity, message, details } = body;

    if (!junctionId || !type || !severity || !message) {
      return NextResponse.json({
        success: false,
        error: 'Missing required fields: junctionId, type, severity, message'
      }, { status: 400 });
    }

    const Alert = await getAlertModel();
    const alert = await Alert.create({
      junctionId,
      type,
      severity,
      message,
      details: details || {},
      status: 'ACTIVE',
      notifiedPolice: false
    });

    return NextResponse.json({
      success: true,
      data: alert
    }, { status: 201 });

  } catch (error) {
    console.error('POST alert error:', error);
    return NextResponse.json({
      success: false,
      error: 'Failed to create alert',
      message: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}
