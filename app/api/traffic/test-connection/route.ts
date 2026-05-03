import { NextResponse } from 'next/server';
import { getTrafficDB } from '@/lib/traffic-db';

export async function GET(request: Request) {
  try {
    console.log('Testing traffic DB connection...');
    const conn = await getTrafficDB();
    
    console.log('Connection state:', conn.readyState);
    console.log('Connection db:', conn.db?.databaseName);
    
    return NextResponse.json({
      success: true,
      message: 'Traffic DB connected successfully',
      connectionState: conn.readyState,
      dbName: conn.db?.databaseName
    });
  } catch (error) {
    console.error('Traffic DB test error:', error);
    return NextResponse.json({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      stack: error instanceof Error ? error.stack : ''
    }, { status: 500 });
  }
}
